// @version 1.0.0 (useAppUpdate, see utils/componentVersions.ts)
import type { RouteLocationNormalized, Router } from 'vue-router';

// New versions of the app in an open tab. After a deploy the files of the old version are gone, so a page or a part that
// was not loaded yet can't open. The layer's plugin (chunkReload.client.ts) checks for a new version and opens it at the
// next change of page; what could be lost is asked about first. Set in the app's app.config (foobar.chunkReload).
//
//     const { available, check, reload } = useAppUpdate();
//     keepOnReload('course-form', form);   // in a page's setup: the form is filled in again after such a reload

// What an app can set in its app.config (foobar.chunkReload); times in milliseconds
export type ChunkReloadSettings = {
    enabled: boolean;                   // false: nothing is checked or reloaded; a page that does not load offers to try again
    mode: 'auto' | 'ask' | 'always';    // auto: by itself on a change of page, asks when something would be lost; ask: always asks; always: never does
    notice: boolean;                    // a popup when there is a new version
    checkEvery: number;                 // how often a new version is looked for; 0 = only when a file is missing
    checkOnReturn: boolean;             // also when the user comes back to the tab, or the connection does
    restoreScroll: boolean;             // the same page opens where it was scrolled to
    whatsNew: boolean;                  // a popup after the reload, with a button to the release notes
};

// new: the server has another version; same: it has this one; unknown: it could not say (no connection, development)
export type AppUpdateStatus = 'new' | 'same' | 'unknown';

// reloading: the page is about to go; declined: the user stays; failed: a reload would not help
export type PageRecovery = 'reloading' | 'declined' | 'failed';

// What a reload leaves for the page after it
type ReloadMark = {
    build: string;                      // the version that reloaded
    remote: string;                     // the one it wanted
    path: string;                       // the page that opens
    version: string;                    // the app's version number before it
    at: number;                         // ms
    scroll: number | null;              // null: another page, which starts at the top
    data: Record<string, unknown>;      // what keepOnReload keeps, by its keys
};

const MARK_KEY = 'app-update';  // in sessionStorage
const MARK_TTL = 60_000;        // ms: older scroll and data belong to something else
const CHECK_TIMEOUT = 5000;     // ms
const RETURN_GAP = 60_000;      // ms: coming back again and again does not check each time
const SCROLL_WAIT = 3000;       // ms: how long the page may take to get long enough to scroll

// what browsers say when a file of the app can't be fetched (Chrome, Safari, Firefox, and Vite for its styles)
const CHUNK_MESSAGES = /dynamically imported module|Importing a module script failed|Unable to preload CSS/i;

// the user's own moves, which end the restoring of the scroll
const SCROLL_STOPPERS = ['wheel', 'touchstart', 'pointerdown', 'keydown'] as const;

// #region STATE

    const available = ref(false);                               // the server has a newer version

    // given by setupAppUpdate
    let router: Router | null = null;
    let settings: ChunkReloadSettings | null = null;
    let latestUrl = '';                                         // where the server says which version it has
    let build = '';                                             // this version of the app
    let mark: ReloadMark | null = null;                         // of the reload before this page

    let remote = '';                                            // the version on the server ('' = not known)
    let checking: Promise<AppUpdateStatus> | null = null;       // the check that is running
    let checkedAt = 0;                                          // ms, the last answer
    let noticeId = 0;                                           // the popup about the new version
    let isAsking = false;                                       // recoverPart is at work

    const chunkErrors = new WeakSet<object>();                  // the ones Vite reported
    const pageErrors = new WeakSet<object>();                   // the ones recoverPage takes care of
    const keepers = new Map<string, () => unknown>();           // what reads the values of keepOnReload

// #endregion

// #region RELOAD MARK

    // The mark of the reload before this page, if there is one
    const readMark = (): ReloadMark | null => {
        try {
            return JSON.parse(sessionStorage.getItem(MARK_KEY) ?? 'null') as ReloadMark | null;
        } catch {
            return null;
        }
    };

    // Saves the mark; without room for the kept data, at least that there was a reload. False: nothing was saved
    const writeMark = (next: ReloadMark): boolean => {
        for (const value of [next, { ...next, data: {} }]) {
            try {
                sessionStorage.setItem(MARK_KEY, JSON.stringify(value));
                return true;
            } catch {
                // full, or not allowed
            }
        }
        return false;
    };

    // Whether the version on the server was already tried, and the reload still gave this old one (e.g. from a cache)
    const isTried = (): boolean => !!mark && mark.build === build && mark.remote === remote;

// #endregion

// #region ERRORS (called by the layer's plugins)

    // Remembers an error Vite reported as a missing file, however the browser words it
    export const noteChunkError = (error: unknown): void => {
        if (error && typeof error === 'object') chunkErrors.add(error);
    };

    // Whether an error means that a file of the app could not be fetched
    export const isChunkError = (error: unknown): boolean => {
        if (!error || typeof error !== 'object') return false;
        return chunkErrors.has(error) || (error instanceof Error && CHUNK_MESSAGES.test(error.message));
    };

    // Whether it was a part of the open page. The error of a page comes here too, when nobody waits for its router.push
    export const isPartError = (error: unknown): boolean => isChunkError(error) && !pageErrors.has(error as object);

// #endregion

// #region UPDATE

    // Asks the server which version it has
    const askServer = async (): Promise<AppUpdateStatus> => {
        if (import.meta.dev || !latestUrl || !navigator.onLine) return 'unknown';
        try {
            const response = await fetch(`${latestUrl}?${Date.now()}`, {
                cache: 'no-store',
                signal: AbortSignal.timeout(CHECK_TIMEOUT),
            });
            const id = response.ok ? (await response.json() as { id?: unknown }).id : null;
            if (typeof id !== 'string' || !id) return 'unknown';
            checkedAt = Date.now();
            remote = id;
            available.value = id !== build;
            return available.value ? 'new' : 'same';
        } catch {
            return 'unknown';
        }
    };

    // Looks for a new version; a second call while it runs gets the same answer
    const checkUpdate = (): Promise<AppUpdateStatus> => {
        checking ??= askServer().finally(() => { checking = null; });
        return checking;
    };

    // Loads the whole app again, at a path or where it is. False: not by itself, as nothing would stop it from repeating
    const reloadAt = (path?: string, isByUser = false): boolean => {
        if (!router) return false;
        const current = router.currentRoute.value.fullPath;
        const target = path ?? current;
        const isSame = target === current;

        // what the page after it needs: the scroll and the kept values only when it is the same one
        const data: Record<string, unknown> = {};
        if (isSame) keepers.forEach((read, key) => { data[key] = read(); });
        const next: ReloadMark = {
            build, remote,
            path: target,
            version: appVersion(),
            at: Date.now(),
            scroll: isSame ? document.getElementById('app-root')?.scrollTop ?? null : null,
            data,
        };
        if (!writeMark(next) && !isByUser) return false;
        mark = next;

        allowUnload(); // it was asked already
        const url = new URL(router.resolve(target).href, window.location.href);
        if (url.href.split('#')[0] === window.location.href.split('#')[0]) {
            // going to the address that is open would only move to its #part
            window.history.replaceState(window.history.state, '', url.href);
            window.location.reload();
        } else {
            window.location.assign(url.href);
        }
        return true;
    };

    // Asks before a reload that would lose unsaved changes
    const confirmLoss = async (): Promise<boolean> => {
        if (!hasUnsavedChanges()) return true;
        return await confirmDialog({
            title: translate('ui.appUpdate.unsavedTitle'),
            message: translate('ui.appUpdate.unsavedMessage'),
            confirmText: translate('ui.appUpdate.reload'),
            cancelText: translate('ui.appUpdate.stay'),
            color: 'error',
        });
    };

    // Reloads when the user wants it: asks only about unsaved changes. Offline it stays, as the browser would show its error page
    const reloadByUser = async (): Promise<void> => {
        if (!navigator.onLine) {
            pushPopup({ type: 'warning', message: translate('ui.pageLoading.offline') });
            return;
        }
        if (await confirmLoss()) reloadAt(undefined, true);
    };

    // A new version is there: says so once
    const showNotice = (): void => {
        if (!settings?.notice || !available.value || noticeId || isTried()) return;
        noticeId = pushPopup({ type: 'info', message: translate('ui.appUpdate.available') }, {
            duration: 0,
            action: {
                label: translate('ui.appUpdate.reload'),
                run: () => {
                    noticeId = 0;
                    void reloadByUser();
                },
            },
        });
    };

// #endregion

// #region RECOVERY (called by the layer's plugins)

    // The code of a page could not be fetched: opens it in the new version of the app, if there is one
    export const recoverPage = async (error: object, to: RouteLocationNormalized, from: RouteLocationNormalized): Promise<PageRecovery> => {
        pageErrors.add(error);
        if (!settings?.enabled || !navigator.onLine) return 'failed';

        const isFirst = !from.matched.length; // the app is only starting: nothing to lose, and no dialog yet
        const status = await checkUpdate();
        if (!isFirst && !isPageLoading(to)) return 'declined'; // the user went elsewhere meanwhile

        // without a new version, or an answer, a reload would only lose the page that is open
        if (status !== 'new' || isTried()) return 'failed';

        if (settings.mode === 'ask' && !isFirst) {
            const agreed = await confirmDialog({
                title: translate('ui.appUpdate.title'),
                message: translate('ui.appUpdate.askPage'),
                confirmText: translate('ui.appUpdate.reload'),
                cancelText: translate('ui.appUpdate.stay'),
            });
            if (!agreed || !isPageLoading(to)) return 'declined';
        }

        // unsaved changes: the page was already left, so its leave guard has asked
        return reloadAt(to.fullPath) ? 'reloading' : 'failed';
    };

    // A part of the open page could not be fetched. The user is in the middle of something, so it is always their choice
    export const recoverPart = async (): Promise<void> => {
        if (isAsking) return; // several parts can fail together
        isAsking = true;
        try {
            const status = settings?.enabled ? await checkUpdate() : 'unknown';
            if (status === 'new' && !isTried()) {
                if (settings?.mode === 'always' && reloadAt()) return;
                const isUnsaved = hasUnsavedChanges();
                const agreed = await confirmDialog({
                    title: translate('ui.appUpdate.title'),
                    message: translate(isUnsaved ? 'ui.appUpdate.askPartUnsaved' : 'ui.appUpdate.askPart'),
                    confirmText: translate('ui.appUpdate.reload'),
                    cancelText: translate('ui.appUpdate.stay'),
                    color: isUnsaved ? 'error' : 'primary',
                });
                if (agreed) reloadAt(undefined, true);
                return;
            }

            // a reload may still help, e.g. after a bad connection
            const message = translate(navigator.onLine ? 'ui.appUpdate.partFailed' : 'ui.appUpdate.partOffline');
            pushPopup({ type: 'error', message }, {
                action: { label: translate('ui.pageLoading.retry'), run: () => void reloadByUser() },
            });
        } finally {
            isAsking = false;
        }
    };

    // Before a change of page: the new version opens it instead. Never comes back when it does, so the old page stays until then
    const openInNewVersion = async (to: RouteLocationNormalized, from: RouteLocationNormalized): Promise<void> => {
        if (!available.value || settings?.mode === 'ask' || to.path === from.path || isTried()) return;

        // the server may be away just now: this version still works
        if (await checkUpdate() !== 'new' || !isPageLoading(to)) return;
        if (reloadAt(to.fullPath)) await new Promise<never>(() => {});
    };

// #endregion

// #region START

    // Scrolls to where the page was, once it is long enough; the user's own move ends the wait
    const restoreScroll = (top: number): void => {
        const root = document.getElementById('app-root');
        if (!root) return;
        const until = Date.now() + SCROLL_WAIT;
        let isStopped = false;

        // The user has moved
        const stop = (): void => { isStopped = true; };
        SCROLL_STOPPERS.forEach((name) => window.addEventListener(name, stop, { once: true, passive: true }));

        // Scrolls in every frame until it gets there
        const step = (): void => {
            if (!isStopped) root.scrollTo({ top, behavior: 'instant' });
            if (!isStopped && Math.abs(root.scrollTop - top) > 1 && Date.now() < until) requestAnimationFrame(step);
            else SCROLL_STOPPERS.forEach((name) => window.removeEventListener(name, stop));
        };
        step();
    };

    // Gives the state the router and the settings, and reads what the reload before left (before any page is set up)
    export const setupAppUpdate = (appRouter: Router, appSettings: ChunkReloadSettings, buildId: string, url: string): void => {
        router = appRouter;
        settings = appSettings;
        build = buildId;
        latestUrl = url;

        mark = readMark();
        if (mark && Date.now() - mark.at > MARK_TTL) mark = { ...mark, scroll: null, data: {} };
        // the kept data is only in memory from here on, and only for this page
        if (mark) writeMark({ ...mark, scroll: null, data: {} });

        if (appSettings.enabled) appRouter.beforeResolve(openInNewVersion);
    };

    // Says that the app was updated, with a button to the release notes when it has a version number
    const showWhatsNew = (before: string): void => {
        const version = appVersion();
        const isNumbered = !!version && version !== before;
        const message = isNumbered ? translate('ui.appUpdate.updated', { version }) : translate('ui.appUpdate.updatedOnly');
        const action = { label: translate('ui.appUpdate.whatsNew'), run: () => useVersionHistory().open() };
        pushPopup({ type: 'success', message }, version ? { action } : {});
    };

    // The app is on the screen: back to the same place, and what is new
    export const finishAppUpdate = (): void => {
        if (!mark) return;
        const isSamePage = router?.currentRoute.value.fullPath === mark.path;
        if (settings?.restoreScroll && mark.scroll && isSamePage) restoreScroll(mark.scroll);
        if (mark.build === build) return; // still the old version: the mark stays and stops another reload

        sessionStorage.removeItem(MARK_KEY);
        if (settings?.whatsNew && Date.now() - mark.at < MARK_TTL) showWhatsNew(mark.version);
        mark = null;
    };

    // Looks for a new version from time to time, and when the user or the connection comes back
    export const watchAppUpdate = (): void => {
        if (!settings?.enabled || import.meta.dev) return;

        // Looks now, and says when there is one
        const look = async (): Promise<void> => {
            if (await checkUpdate() === 'new') showNotice();
        };

        if (settings.checkEvery > 0) {
            checkedAt = Date.now();
            // a hidden tab waits: it looks when it is shown again
            setInterval(() => { if (!document.hidden) void look(); }, settings.checkEvery);
        }
        if (!settings.checkOnReturn) return;

        // Looks when the last answer is not fresh any more
        const onReturn = (): void => {
            if (!document.hidden && Date.now() - checkedAt > RETURN_GAP) void look();
        };
        document.addEventListener('visibilitychange', onReturn);
        window.addEventListener('online', onReturn);
    };

// #endregion

// Keeps a value over a reload of this page for a new version (or reload() below), e.g. a form that is not finished. Called
// in setup; the kept value is put back at once. It waits in sessionStorage for a moment: not for passwords
export function keepOnReload<T>(key: string, source: Ref<T>): void {
    const isSamePage = router?.currentRoute.value.fullPath === mark?.path;
    if (mark && isSamePage && key in mark.data) {
        source.value = mark.data[key] as T;
        delete mark.data[key];
    }

    const read = (): unknown => toRaw(source.value);
    keepers.set(key, read);
    onScopeDispose(() => { if (keepers.get(key) === read) keepers.delete(key); });
}

// The new version of the app, for a page or a component
export function useAppUpdate() {
    return {
        available: readonly(available),     // the server has a newer version than this tab
        check: checkUpdate,                 // looks now
        reload: reloadByUser,               // loads the app again at the same place; asks when there are unsaved changes
    };
}
