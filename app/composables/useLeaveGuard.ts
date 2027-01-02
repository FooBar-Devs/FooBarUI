// @version 1.0.0 (useLeaveGuard, see utils/componentVersions.ts)
import type { RouteLocationNormalized, RouteRecordNormalized } from 'vue-router';
import { matchedRouteKey } from 'vue-router';

// Asks before unsaved changes are lost: on a change of route (AppLeaveDialog), on closing or reloading the tab (the browser's
// own question), and before closing anything else with ask(). Works in any component:
//     const guard = useLeaveGuard(hasChanges, { save, busy: saving });
//     useLeaveGuard(history, { save });                     // what useDraftHistory returned
//     useLeaveGuard(useForm(), { save });                   // a VeeValidate form
//     if (await guard.ask()) open.value = false;            // a dialog or a panel with a form
//     <AppSaveBar :guard="guard"/>                          // Save and Discard while something is unsaved
// The options are read when they are needed, so a reactive() object can change them later.

const SHOW_AFTER_MS = 300;      // a save shorter than this shows no dialog
const ALLOW_UNLOAD_MS = 10_000; // how long the browser does not ask after allowUnload()
const TITLE_MARK = '● ';        // in front of the tab's title

// #region TYPES

    // useDraftHistory: knows what is unsaved and can take it back
    type HistorySource = { isDirty: Readonly<Ref<boolean>>; discard: () => unknown; changedPaths?: () => string[] };

    // useForm of VeeValidate
    type FormSource = {
        meta: Readonly<Ref<{ dirty: boolean }>>;
        values: Record<string, unknown>;
        resetForm: (state?: { values: never }) => void;
    };

    // What says whether something is unsaved
    export type LeaveGuardSource = MaybeRefOrGetter<boolean> | HistorySource | FormSource;

    type LeaveRule = string | RegExp;

    export type LeaveGuardOptions = {
        busy?: MaybeRefOrGetter<boolean>;                   // a save of the page's own is running: leaving waits for it
        save?: () => unknown;                               // saves; it failed when it throws or gives false
        discard?: () => void;                               // takes the changes back (a history and a form do it themselves)
        onLeave?: () => void;                               // the user left without saving, e.g. to delete temporary files
        autoSave?: boolean;                                 // saves by itself on leaving and when the tab is hidden, and asks only if that fails

        changes?: MaybeRefOrGetter<string[]>;               // what is unsaved, listed in the dialog
        describe?: (path: string) => string;                // names a changed path of a history for that list ('': left out)

        // routes it does not ask for; a text counts for all pages under it
        allow?: LeaveRule | LeaveRule[] | ((to: RouteLocationNormalized) => boolean);
        query?: boolean | string[];                         // a change of ?query (or only of these names) asks too
        hash?: boolean;                                     // a change of #hash asks too

        title?: MaybeRefOrGetter<string>;                   // the dialog's texts (default: translated general ones)
        message?: MaybeRefOrGetter<string>;
        confirmText?: MaybeRefOrGetter<string>;
        cancelText?: MaybeRefOrGetter<string>;
        remember?: string;                                  // id: adds "Don't ask again", after which changes are dropped without asking (forgetDialog)

        nudge?: boolean;                                    // instead of the dialog, its AppSaveBar shakes
        titleMark?: boolean;                                // a dot in front of the tab's title while something is unsaved
    };

    // One guard, as its parts see it
    export type LeaveGuardEntry = {
        options: LeaveGuardOptions;
        record?: RouteRecordNormalized;                     // the page it stands in, none outside of pages
        isActive: () => boolean;                            // false while its page is kept alive but not shown
        isDirty: () => boolean;
        isBusy: () => boolean;
        changes: () => string[];
        save: () => Promise<boolean>;
        drop: () => void;                                   // the user left without saving
        bars: Ref<number>;                                  // AppSaveBars that are shown
        nudges: Ref<number>;                                // grows when they should shake
    };

    // waiting: a save is running; saving: one asked for here; ask: the question
    export type LeaveStage = 'waiting' | 'saving' | 'ask';
    type LeaveAnswer = 'save' | 'leave' | 'stay';

    // A question to the user, for AppLeaveDialog
    export type LeaveRequest = {
        id: number;
        guards: LeaveGuardEntry[];
        stage: Ref<LeaveStage>;
        isShown: Ref<boolean>;                              // a short save shows nothing
        hasFailed: Ref<boolean>;
        answer: (answer: LeaveAnswer, remember?: boolean) => void;
    };

    // How a question ended, and whose changes are given up
    type Outcome = { isLeaving: boolean; dropped: LeaveGuardEntry[] };

    // What useLeaveGuard returns
    export type LeaveGuard = ReturnType<typeof useLeaveGuard>;

// #endregion

// #region ALL GUARDS

    const leaveGuards = shallowReactive(new Set<LeaveGuardEntry>());
    let isUnloadAllowed = false;

    // Whether the user ticked "Don't ask again"
    const isLeaveRemembered = ({ options }: LeaveGuardEntry): boolean =>
        !!options.remember && rememberedDialogs().includes(options.remember);

    // Whether a guard has something to ask about
    const isUnsaved = (guard: LeaveGuardEntry): boolean =>
        guard.isActive() && (guard.isBusy() || (guard.isDirty() && !isLeaveRemembered(guard)));

    // Whether anything open has unsaved changes, or is saving them
    export const hasUnsavedChanges = (): boolean => [...leaveGuards].some(isUnsaved);

    // The app reloads itself and has asked already: the browser does not ask again for a moment
    export const allowUnload = (): void => {
        isUnloadAllowed = true;
        setTimeout(() => { isUnloadAllowed = false; }, ALLOW_UNLOAD_MS);
    };

// #endregion

// #region TITLE

    let isTitleWatched = false;

    const isTitleMarked = computed(() => [...leaveGuards]
        .some((guard) => guard.options.titleMark && guard.isActive() && guard.isDirty()));

    // Puts the dot in front of the title, or takes it away
    const markTitle = (): void => {
        const plain = document.title.startsWith(TITLE_MARK) ? document.title.slice(TITLE_MARK.length) : document.title;
        const title = isTitleMarked.value ? TITLE_MARK + plain : plain;
        if (document.title !== title) document.title = title;
    };

    // Keeps the dot there when the page changes its title. Starts once, for as long as the app runs
    const watchTitle = (): void => {
        if (isTitleWatched) return;
        isTitleWatched = true;
        effectScope(true).run(() => watch(isTitleMarked, markTitle, { immediate: true }));
        new MutationObserver(markTitle).observe(document.head, { childList: true, subtree: true, characterData: true });
    };

// #endregion

// #region ASKING

    const request = shallowRef<LeaveRequest | null>(null);
    let running: Promise<Outcome> | null = null;    // the question that is being settled
    let nextRequestId = 1;

    // the question that is open, for AppLeaveDialog
    export const activeLeaveRequest = computed(() => request.value);

    // how many AppLeaveDialogs are in the page; an app without one gets the plain confirm dialog
    export const leaveDialogs = ref(0);

    // Settles what the guards would lose: waits for a running save, saves or asks
    const settle = (guards: LeaveGuardEntry[]): Promise<Outcome> => {
        const hasWork = guards.some((guard) => guard.isActive() && (guard.isBusy() || guard.isDirty()));
        if (!hasWork) return Promise.resolve({ isLeaving: true, dropped: [] });

        // another attempt to leave while the question is open gets the same answer
        const open = request.value;
        if (running && open && guards.every((guard) => open.guards.includes(guard) || !isUnsaved(guard))) return running;
        if (running) return running.then(() => settle(guards));

        running = runRequest(guards).finally(() => {
            running = null;
            request.value = null;
        });
        return running;
    };

    // Goes through one question, from a running save to the answer
    const runRequest = async (guards: LeaveGuardEntry[]): Promise<Outcome> => {
        const stay: Outcome = { isLeaving: false, dropped: [] };
        const stage = ref<LeaveStage>('waiting');
        const isShown = ref(false);
        const hasFailed = ref(false);
        const saved = new Set<LeaveGuardEntry>();

        // What is still unsaved; a save that went well counts, whether or not the page has noticed it yet
        const left = (): LeaveGuardEntry[] => guards.filter((guard) => guard.isActive() && guard.isDirty() && !saved.has(guard));

        // Waits for the next answer of the dialog
        type Answer = { kind: LeaveAnswer; remember: boolean };
        let give: (answer: Answer) => void = () => {};
        const nextAnswer = (): Promise<Answer> => new Promise((resolve) => { give = resolve; });

        request.value = {
            id: nextRequestId++,
            guards, stage, isShown, hasFailed,
            answer: (kind, remember = false) => give({ kind, remember }),
        };

        // Waits for something; true when it ended, false when the user stays meanwhile
        const waitFor = async (stageNow: LeaveStage, work: Promise<unknown>): Promise<boolean> => {
            stage.value = stageNow;
            const timer = setTimeout(() => { isShown.value = true; }, SHOW_AFTER_MS);
            const stays = async (): Promise<boolean> => {
                while ((await nextAnswer()).kind !== 'stay');
                return false;
            };
            const hasEnded = await Promise.race([work.then(() => true), stays()]);
            clearTimeout(timer);
            return hasEnded;
        };

        // Saves these guards at the same time, and remembers which went well
        const saveAll = async (entries: LeaveGuardEntry[]): Promise<void> => {
            hasFailed.value = false;
            await Promise.all(entries.map(async (guard) => {
                if (await guard.save()) saved.add(guard);
                else hasFailed.value = true;
            }));
        };

        // 1. a save that is running already
        const isBusy = (): boolean => guards.some((guard) => guard.isActive() && guard.isBusy());
        if (isBusy()) {
            if (!await waitFor('waiting', until(isBusy).toBe(false))) return stay;
            await nextTick();
        }

        // 2. those that save by themselves
        const automatic = left().filter((guard) => guard.options.autoSave && guard.options.save);
        if (automatic.length && !await waitFor('saving', saveAll(automatic))) return stay;

        // 3. the question, until it is answered
        while (true) {
            const unsaved = left();
            const asked = unsaved.filter((guard) => !isLeaveRemembered(guard));
            if (!asked.length) return { isLeaving: true, dropped: unsaved };

            // their bars shake instead
            if (!hasFailed.value && asked.every(({ options, bars }) => options.nudge && bars.value)) {
                asked.forEach((guard) => { guard.nudges.value++; });
                return stay;
            }

            // an app without AppLeaveDialog
            if (!leaveDialogs.value) {
                const isLeaving = await confirmDialog({ ...leaveTexts(asked), color: 'error' });
                return { isLeaving, dropped: isLeaving ? left() : [] };
            }

            stage.value = 'ask';
            isShown.value = true;
            const { kind, remember } = await nextAnswer();
            if (kind === 'stay') return stay;
            if (kind === 'leave') {
                if (remember) asked.forEach(({ options }) => { if (options.remember) rememberDialog(options.remember); });
                return { isLeaving: true, dropped: left() };
            }
            if (!await waitFor('saving', saveAll(asked))) return stay;
        }
    };

    // The dialog's texts: those of the only guard, or general ones when several ask at once
    export const leaveTexts = (guards: LeaveGuardEntry[]) => {
        const options = guards.length === 1 ? guards[0]!.options : {};
        return {
            title: toValue(options.title) ?? translate('ui.leaveGuard.title'),
            message: toValue(options.message) ?? translate('ui.leaveGuard.message'),
            confirmText: toValue(options.confirmText) ?? translate('ui.leaveGuard.leave'),
            cancelText: toValue(options.cancelText) ?? translate('ui.leaveGuard.stay'),
        };
    };

// #endregion

// #region ROUTES

    // the change of route that was agreed to, until it is done: it is not asked about again meanwhile
    let leaving: { to: RouteLocationNormalized; outcome: Outcome; guards: LeaveGuardEntry[] } | null = null;
    let isRouterWatched = false;

    // Whether a guard does not ask for this route
    const isAllowed = (allow: LeaveGuardOptions['allow'], to: RouteLocationNormalized): boolean => {
        if (typeof allow === 'function') return allow(to);
        return [allow ?? []].flat().some((rule) => {
            if (typeof rule !== 'string') return to.path.search(rule) !== -1;
            return to.path === rule || to.path.startsWith(`${rule.replace(/\/$/, '')}/`);
        });
    };

    // Whether one of these values differs between two routes
    const isChanged = (names: string[], to: Record<string, unknown>, from: Record<string, unknown>): boolean =>
        names.some((name) => String(to[name] ?? '') !== String(from[name] ?? ''));

    // Whether a guard's work would be lost on the way to a route
    const concerns = (guard: LeaveGuardEntry, to: RouteLocationNormalized, from: RouteLocationNormalized): boolean => {
        if (!guard.isActive()) return false;
        const { allow, query, hash } = guard.options;
        if (isAllowed(allow, to)) return false;

        // the same page with another #hash or ?query
        if (hash && to.hash !== from.hash) return true;
        const allNames = query ? Object.keys({ ...to.query, ...from.query }) : [];
        if (isChanged(Array.isArray(query) ? query : allNames, to.query, from.query)) return true;

        const { record } = guard;
        if (!record) return to.path !== from.path;

        // a page that stays (only another page inside it opens) loses nothing; with other parameters it shows something else
        const stays = to.matched.some((other) =>
            other === record || (!!record.aliasOf && other === record.aliasOf) || other.aliasOf === record);
        if (!stays) return true;
        const parameters = [...record.path.matchAll(/:(\w+)/g)].map((match) => match[1]!);
        return isChanged(parameters, to.params, from.params);
    };

    // Whether the route may change (the middleware 00.leaveGuard)
    export const allowLeave = async (to: RouteLocationNormalized, from: RouteLocationNormalized): Promise<boolean> => {
        const agreed = leaving;
        const guards = [...leaveGuards].filter((guard) => !agreed?.guards.includes(guard) && concerns(guard, to, from));
        const outcome = await settle(guards);
        if (!outcome.isLeaving) return false;

        // a redirect on the way adds to what was agreed to
        if (guards.length || agreed) {
            leaving = {
                to,
                guards: [...agreed?.guards ?? [], ...guards],
                outcome: { isLeaving: true, dropped: [...agreed?.outcome.dropped ?? [], ...outcome.dropped] },
            };
        }
        return true;
    };

    // Once for the app: the changes are dropped only when the new page really opens
    const watchRouter = (): void => {
        if (isRouterWatched) return;
        isRouterWatched = true;
        const router = useRouter();
        router.afterEach((to, _from, failure) => {
            if (leaving?.to !== to) return;
            const { dropped } = leaving.outcome;
            leaving = null;
            if (!failure) dropped.forEach((guard) => guard.drop());
        });
        router.onError((_error, to) => { if (leaving?.to === to) leaving = null; });
    };

// #endregion

export function useLeaveGuard(source: LeaveGuardSource, options: LeaveGuardOptions = {}) {
    const history = typeof source === 'object' && 'isDirty' in source ? source : null;
    const form = typeof source === 'object' && 'resetForm' in source ? source : null;

    const isSaving = ref(false);
    const hasFailed = ref(false);   // the last save did not work out
    const isShown = ref(true);      // false while the page is kept alive but not shown

    const isDirty = computed<boolean>(() => {
        if (history) return history.isDirty.value;
        if (form) return form.meta.value.dirty;
        return !!toValue(source as MaybeRefOrGetter<boolean>);
    });
    const isBusy = computed(() => isSaving.value || !!toValue(options.busy));

    // what is unsaved: as given, or the changed paths of a history by their names
    const changes = computed<string[]>(() => {
        if (options.changes) return toValue(options.changes);
        if (!history?.changedPaths || !options.describe || !isDirty.value) return [];
        return [...new Set(history.changedPaths().map(options.describe).filter(Boolean))];
    });

    // #region SAVE AND DISCARD

        let saving: Promise<boolean> | null = null; // the save that is running

        // Saves; false when it did not work out. A second call while it runs gets the same result
        const save = (): Promise<boolean> => saving ??= (async () => {
            if (!options.save) return false;
            isSaving.value = true;
            hasFailed.value = false;
            const sent = form ? cloneDraft(form.values) : null;
            try {
                if (await options.save() === false) throw new Error('save gave false');
                // what was typed meanwhile stays unsaved
                if (form && isSameDraft(sent, form.values)) form.resetForm({ values: sent as never });
                return true;
            }
            catch (error) {
                hasFailed.value = true;
                console.warn('useLeaveGuard: the changes were not saved', error);
                return false;
            }
            finally {
                isSaving.value = false;
                saving = null;
            }
        })();

        // Takes the changes back to what is saved
        const discard = (): void => {
            hasFailed.value = false;
            if (options.discard) options.discard();
            else if (history) history.discard();
            else form?.resetForm();
        };

    // #endregion

    // #region GUARD

        const entry: LeaveGuardEntry = {
            options,
            record: inject(matchedRouteKey, undefined)?.value,
            isActive: () => isShown.value,
            isDirty: () => isDirty.value,
            isBusy: () => isBusy.value,
            changes: () => changes.value,
            save,
            drop: () => {
                discard();
                options.onLeave?.();
            },
            bars: ref(0),
            nudges: ref(0),
        };
        leaveGuards.add(entry);
        watchRouter();

        // Before closing a dialog or a panel: true when nothing is lost, it was saved, or the user does not mind
        const ask = async (): Promise<boolean> => {
            const outcome = await settle([entry]);
            if (outcome.dropped.includes(entry)) entry.drop();
            return outcome.isLeaving;
        };

    // #endregion

    // #region TAB

        let stopBeforeUnload: (() => void) | null = null;

        // The browser asks its own question, unless the user has agreed already: an address the app has no page for is loaded
        // from the server
        const onBeforeUnload = (event: BeforeUnloadEvent): void => {
            if (!isUnloadAllowed && !leaving?.guards.includes(entry)) event.preventDefault();
        };

        // Saves when the tab is hidden: the last moment that is sure to come, also on a phone
        const onVisibilityChange = (): void => {
            if (!options.autoSave || document.visibilityState !== 'hidden') return;
            if (isShown.value && isDirty.value && !isBusy.value) void save();
        };

        // only while there is something to lose: a page with this listener is not kept in the browser's back / forward cache
        watch(() => isUnsaved(entry), (isGuarded) => {
            stopBeforeUnload?.();
            stopBeforeUnload = isGuarded ? useEventListener(window, 'beforeunload', onBeforeUnload) : null;
        }, { immediate: true, flush: 'sync' });

        useEventListener(document, 'visibilitychange', onVisibilityChange);
        watch(() => options.titleMark, (isMarked) => { if (isMarked) watchTitle(); }, { immediate: true });

    // #endregion

    onActivated(() => { isShown.value = true; });
    onDeactivated(() => { isShown.value = false; });
    onScopeDispose(() => {
        leaveGuards.delete(entry);
        stopBeforeUnload?.();
    });

    return {
        ask, save, discard,
        isDirty, isSaving: readonly(isSaving), isBusy, hasFailed: readonly(hasFailed),
        changes, entry,
    };
}
