// @version 1.1.0 (useDraftHistory, see utils/componentVersions.ts)
// Undo / redo of a draft that is edited in place (an editor, a long form): a change becomes one step once typing pauses.
//     const history = useDraftHistory(draft, { storage: () => `exam-${id}` });
//     useDraftHistoryKeys(history);          // Ctrl+Z, Ctrl+Shift+Z / Ctrl+Y
//     useLeaveGuard(history, { save });
// A step keeps only what changed (utils/history/draftPatch.ts), and only that is put back: the rest of the draft stays the
// same objects, so its fields keep the focus. Another draft (none before, or with another id) starts a fresh history by itself

export type DraftHistoryStep = {
    id: number;
    label: string;      // as given to record or group, else empty
    time: number;       // ms
    paths: string[];    // where it changed the draft, e.g. questions.3.title
};

// What undo, redo, goTo and discard have just changed
export type DraftHistoryChange = { kind: 'undo' | 'redo' | 'discard'; label: string; paths: string[] };

export type DraftHistoryOptions = {
    limit?: number;                                         // steps kept (100)
    debounce?: number;                                      // ms that typing waits before it becomes one step (400)
    storage?: MaybeRefOrGetter<string | null | undefined>;  // a name that tells this draft from others: unsaved work survives a reload of the tab
    onRestore?: (change: DraftHistoryChange) => void;       // after an undo, a redo or a discard, e.g. to scroll to the change
};

// What buttons need of a history (ButtonsHistory): refs, or the plain values of a store
export type DraftHistoryControls = {
    canUndo: MaybeRef<boolean>;
    canRedo: MaybeRef<boolean>;
    undo: () => unknown;
    redo: () => unknown;
    goTo?: (position: number) => unknown;
    steps?: MaybeRef<DraftHistoryStep[]>;
    position?: MaybeRef<number>;
    isPending?: MaybeRef<boolean>;
};

type StoredStep = DraftHistoryStep & { patch: DraftPatch };
type StoredDraft = { saved: unknown; draft: unknown; steps: StoredStep[]; position: number };

const DRAFT_STORAGE_PREFIX = 'foobar-draft:';

export function useDraftHistory<T>(draft: Ref<T>, options: DraftHistoryOptions = {}) {
    const limit = Math.max(1, options.limit ?? 100);

    // all steps, done up to position and undone after it
    const stored = shallowRef<StoredStep[]>([]);
    const position = ref(0);
    // a change that is not a step yet
    const isPending = ref(false);
    const isDirty = ref(false);
    const isRestored = ref(false);

    // the draft as last recorded, and as last saved
    let last: unknown;
    let saved: unknown;
    let isOpen = false;
    let nextId = 1;

    const steps = computed<DraftHistoryStep[]>(() => stored.value.map(({ id, label, time, paths }) => ({ id, label, time, paths })));
    const canUndo = computed(() => position.value > 0 || isPending.value);
    const canRedo = computed(() => position.value < stored.value.length && !isPending.value);

    const isEmpty = (): boolean => draft.value === null || draft.value === undefined;
    const idOf = (value: unknown): unknown => (value as { id?: unknown } | null | undefined)?.id;

    // #region STORAGE: the unsaved work of this tab

        let storageKey = '';

        // Forgets what is kept (it is saved, or was left on purpose)
        const drop = (): void => {
            if (!storageKey) return;
            try { sessionStorage.removeItem(storageKey); }
            catch { /* the browser does not allow it */ }
        };

        const write = (): void => {
            if (!storageKey) return;
            if (!isDirty.value) return drop();
            const kept: StoredDraft = { saved, draft: last, steps: stored.value, position: position.value };
            try { sessionStorage.setItem(storageKey, packDraft(kept)); }
            catch {
                // too large with its steps: the work matters more
                try { sessionStorage.setItem(storageKey, packDraft({ ...kept, steps: [], position: 0 })); }
                catch { drop(); }
            }
        };

        // The unsaved work from before a reload, if the saved draft is still the same
        const read = (): StoredDraft | null => {
            try {
                const text = sessionStorage.getItem(storageKey);
                const kept = text ? unpackDraft(text) as StoredDraft : null;
                return kept && isSameDraft(kept.saved, draft.value) ? kept : null;
            }
            catch { return null; }
        };

    // #endregion

    // #region RECORD

        let timer: ReturnType<typeof setTimeout> | undefined;
        let groupDepth = 0;
        let isJustRestored = false;

        // Puts a patch into the draft: into its own objects, or as a new value when nobody would notice that
        const applyToDraft = (patch: DraftPatch, back = false): void => {
            const isInPlace = isReactive(draft.value);
            const next = applyDraftPatch(isInPlace ? draft.value : cloneDraft(draft.value), patch, back);
            if (next !== draft.value) draft.value = next;
        };

        // Adds a step; the undone ones are gone
        const push = (patch: DraftPatch, label: string): void => {
            const step: StoredStep = { id: nextId++, label, time: Date.now(), paths: draftPatchPaths(last, patch), patch };
            stored.value = [...stored.value.slice(0, position.value), step].slice(-limit);
            position.value = stored.value.length;
        };

        // Makes a step of what changed since the last one
        const commit = (label = ''): boolean => {
            clearTimeout(timer);
            if (!isOpen || isEmpty()) return false;
            const patch = diffDraft(last, draft.value);
            isPending.value = false;
            if (!patch.length) return false;
            last = applyDraftPatch(last, patch);
            push(patch, label);
            isDirty.value = !isSameDraft(saved, last);
            write();
            return true;
        };

        // Starts a fresh history from the current draft: another one was opened, or it was loaded again. Not needed after a
        // save (markSaved), nor for a draft with another id
        const reset = (): void => {
            if (isJustRestored) return; // a page that calls it right after it put the draft in
            clearTimeout(timer);
            stored.value = [];
            position.value = 0;
            isPending.value = isDirty.value = isRestored.value = false;
            isOpen = !isEmpty();
            last = cloneDraft(draft.value);
            saved = cloneDraft(draft.value);

            const name = isOpen ? toValue(options.storage) : '';
            const key = name ? DRAFT_STORAGE_PREFIX + name : '';
            if (key === storageKey) return drop();
            drop();
            storageKey = key;
            const kept = key ? read() : null;
            if (!kept) return drop();
            applyToDraft(diffDraft(draft.value, kept.draft));
            last = cloneDraft(draft.value);
            stored.value = kept.steps;
            position.value = kept.position;
            nextId = Math.max(0, ...kept.steps.map((step) => step.id)) + 1;
            isDirty.value = isRestored.value = isJustRestored = true;
            void nextTick(() => { isJustRestored = false; });
        };

        // Follows the draft: a change is seen at once, and becomes a step once typing pauses
        const check = (): void => {
            if (isEmpty() ? isOpen : !isOpen) return reset();
            if (!isOpen) return;
            const [before, now] = [idOf(last), idOf(draft.value)];
            if (before !== undefined && now !== undefined && before !== now) return reset();
            isPending.value = !isSameDraft(last, draft.value);
            isDirty.value = !isSameDraft(saved, draft.value);
            clearTimeout(timer);
            if (isPending.value) timer = setTimeout(commit, options.debounce ?? 400);
        };

        // Makes a step now, with a name; false when nothing changed. In a group it waits for the group
        const record = (label = ''): boolean => groupDepth ? false : commit(label);

        // Makes one step of everything run changes (not after an await); what was typed before it stays its own step
        const group = <R>(run: () => R, label = ''): R => {
            if (!groupDepth) commit();
            groupDepth++;
            try { return run(); }
            finally { if (!--groupDepth) commit(label); }
        };

        // Changes the draft as if it had always been so (not after an await), e.g. a field refreshed from the server: no step,
        // and nothing to save
        const ignore = <R>(run: () => R): R => {
            commit();
            try { return run(); }
            finally {
                const patch = diffDraft(last, draft.value);
                last = applyDraftPatch(last, patch);
                saved = applyDraftPatch(saved, patch);
                isDirty.value = !isSameDraft(saved, last);
                write();
            }
        };

    // #endregion

    // #region UNDO AND REDO

        // Goes to the state after that many steps (0: before all of them); null when it is already there
        const goTo = (target: number): DraftHistoryChange | null => {
            if (groupDepth || isEmpty()) return null;
            commit(); // a change still being typed counts as a step
            const from = position.value;
            const to = Math.min(stored.value.length, Math.max(0, Math.trunc(target)));
            if (from === to) return null;
            const isBack = to < from;
            const passed = isBack ? stored.value.slice(to, from).reverse() : stored.value.slice(from, to);
            for (const step of passed) {
                applyToDraft(step.patch, isBack);
                last = applyDraftPatch(last, step.patch, isBack);
            }
            position.value = to;
            return finish(isBack ? 'undo' : 'redo', passed.at(-1)!.label, passed.flatMap((step) => draftPatchPaths(last, step.patch, isBack)));
        };

        // What every way back ends with
        const finish = (kind: DraftHistoryChange['kind'], label: string, paths: string[]): DraftHistoryChange => {
            isPending.value = false;
            isDirty.value = !isSameDraft(saved, last);
            write();
            const change = { kind, label, paths: [...new Set(paths)] };
            options.onRestore?.(change);
            return change;
        };

        // One step back or forward
        const move = (way: 1 | -1): DraftHistoryChange | null => {
            if (groupDepth) return null;
            commit();
            return goTo(position.value + way);
        };
        const undo = (): DraftHistoryChange | null => move(-1);
        const redo = (): DraftHistoryChange | null => move(1);

    // #endregion

    // #region SAVED

        // The draft is saved: nothing is unsaved until the next change, and the steps stay. A save that takes a while gives what
        // it sent, so what was typed meanwhile still counts as unsaved
        const markSaved = (sent: T = draft.value): void => {
            saved = cloneDraft(sent);
            commit();
            isDirty.value = !isSameDraft(saved, draft.value);
            isRestored.value = false;
            write();
        };

        // Goes back to the saved draft, as a step that can be undone
        const discard = (label = translate('ui.history.discarded')): DraftHistoryChange | null => {
            if (groupDepth || isEmpty()) return null;
            commit();
            const patch = diffDraft(last, saved);
            if (!patch.length) return null;
            applyToDraft(patch);
            last = applyDraftPatch(last, patch);
            push(patch, label);
            isRestored.value = false;
            return finish('discard', label, draftPatchPaths(last, patch));
        };

        // Where the draft differs from the saved one, e.g. for a list of what is unsaved
        const changedPaths = (): string[] => isEmpty() ? [] : draftPatchPaths(draft.value, diffDraft(saved, draft.value));

    // #endregion

    reset();
    watch(draft, check, { deep: true });
    // what was typed just before a reload
    if (options.storage) useEventListener(window, 'pagehide', () => { commit(); });
    onScopeDispose(() => {
        clearTimeout(timer);
        drop(); // the page was left, not reloaded
    }, true);

    return {
        canUndo, canRedo, undo, redo, goTo,
        steps, position: readonly(position), isPending: readonly(isPending),
        record, group, ignore, reset,
        isDirty: readonly(isDirty), isRestored: readonly(isRestored), markSaved, discard, changedPaths,
    };
}

// #region KEYBOARD

    // those that listen, the latest last: with several histories on a page the keys belong to one
    const draftHistoryKeys: { isActive: () => boolean }[] = [];

    const NO_TEXT_INPUTS = ['checkbox', 'radio', 'button', 'submit', 'reset', 'range', 'color', 'file', 'image'];

    // Whether an element is a text field, or an editor with an undo of its own
    const textTargetOf = (target: Element | null): 'field' | 'editor' | null => {
        if (target?.closest('.monaco-editor, [contenteditable]:not([contenteditable="false"])')) return 'editor';
        const field = target?.closest('input, textarea');
        return field && !(field instanceof HTMLInputElement && NO_TEXT_INPUTS.includes(field.type)) ? 'field' : null;
    };

    // Undo / redo with the keyboard (Ctrl+Z, Ctrl+Shift+Z / Ctrl+Y). Text fields keep their own undo unless inFields, editors
    // always; under an open dialog the keys rest, unless the history belongs to what is in it (within)
    export function useDraftHistoryKeys(
        history: { undo: () => unknown; redo: () => unknown },
        enabled: () => boolean = () => true,
        options: {
            inFields?: MaybeRefOrGetter<boolean>;                           // also while a text field has the focus
            within?: MaybeRefOrGetter<HTMLElement | null | undefined>;      // what the history belongs to, when it stands in a dialog
        } = {},
    ): void {
        const instance = getCurrentInstance();

        // Whether an open dialog lies over what the history belongs to
        const isCovered = (): boolean => {
            const dialog = [...document.querySelectorAll('[aria-modal="true"]')].at(-1);
            const own = toValue(options.within) ?? (instance?.proxy?.$el as Node | undefined);
            return !!dialog && !(own && (dialog.contains(own) || own.contains(dialog)));
        };

        const entry = { isActive: () => enabled() && !isCovered() };
        draftHistoryKeys.push(entry);
        onScopeDispose(() => { draftHistoryKeys.splice(draftHistoryKeys.indexOf(entry), 1); });

        useEventListener(window, 'keydown', (event: KeyboardEvent) => {
            if (event.defaultPrevented || !(event.ctrlKey || event.metaKey) || event.altKey) return;
            const key = (event.key ?? '').toLowerCase();
            const isRedo = (key === 'z' && event.shiftKey) || (key === 'y' && !event.shiftKey);
            if (!isRedo && key !== 'z') return;
            const text = textTargetOf(event.target instanceof Element ? event.target : null);
            if (text === 'editor' || (text === 'field' && !toValue(options.inFields))) return;
            if (draftHistoryKeys.findLast((other) => other.isActive()) !== entry) return;
            event.preventDefault();
            if (isRedo) history.redo();
            else history.undo();
        });
    }

// #endregion
