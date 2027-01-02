import type { RouteLocationNormalized, Router } from 'vue-router';

// What is loading, for the bar on top (AppPageLoading) and the menu (AppNavigation): the next page, which the layer's
// middleware and plugin report, and longer work an app reports itself with start() or track(). State is shared

export type PageLoadingColor = 'primary' | 'secondary' | 'confirm' | 'warning' | 'error';

// What an app can set in its app.config (foobar.pageLoading); times in milliseconds
export type PageLoadingSettings = {
    enabled:   boolean;          // show the bar and the note (the menu marks the page either way)
    delay:     number;           // faster loading shows nothing
    noteDelay: number;           // the note joins the bar
    minTime:   number;           // a shown bar stays at least this long
    slowAfter: number;           // the note says it takes long, and offers to retry or cancel
    color:     PageLoadingColor;
    text:      string;           // the note, as text or a translation key; empty = the page's name
};

// Work an app reports; progress from 0 to 100, null = not known
export type PageLoadingOptions = { title?: string; progress?: number | null };
export type PageLoadingTask = { progress: (value: number | null) => void; finish: () => void };

type Entry = { id: number; title: string; progress: number | null; startedAt: number; failed: boolean };

const TICK_MS = 100;
const COMPLETE_MS = 300; // the full bar shows this long before it goes

// #region STATE

    const page = shallowRef<Entry | null>(null);
    const tasks = shallowRef<Entry[]>([]);
    const target = ref<string | null>(null);
    const visible = ref(false);
    const now = ref(0);

    // the page before the tasks, and the latest task
    const active = computed(() => page.value ?? tasks.value.at(-1) ?? null);
    const elapsed = computed(() => active.value ? now.value - active.value.startedAt : 0);

    let router: Router | null = null;
    let settings: PageLoadingSettings | null = null;
    let pending: { to: RouteLocationNormalized; from: RouteLocationNormalized } | null = null; // the change of page under way
    let retriedPath = '';  // the page the user tried again last
    let lastId = 0;
    let shownAt = 0;
    let ticking: ReturnType<typeof setInterval> | undefined;
    let hiding: ReturnType<typeof setTimeout> | undefined;

    // what the note says
    const stage = computed<'none' | 'loading' | 'slow' | 'failed'>(() => {
        if (!visible.value || !active.value || !settings) return 'none';
        if (active.value.failed) return 'failed';
        if (page.value && elapsed.value >= settings.slowAfter) return 'slow';
        return elapsed.value >= settings.noteDelay ? 'loading' : 'none';
    });

    // percent of the bar; without a known progress it starts fast and never quite gets there until the end
    const progress = computed(() => {
        if (!active.value || active.value.failed) return 100;
        return active.value.progress ?? 95 * (1 - Math.exp(-elapsed.value / 2500));
    });

// #endregion

// #region TIMING

    // Moves the clock, and shows the bar once it takes a while
    const tick = (): void => {
        now.value = Date.now();
        if (visible.value || !active.value || !settings) return;
        if (!active.value.failed && elapsed.value < settings.delay) return;
        visible.value = true;
        shownAt = now.value;
    };

    // Starts or stops the clock after something began or ended
    const refresh = (): void => {
        clearTimeout(hiding);
        if (active.value) {
            tick();
            ticking ??= setInterval(tick, TICK_MS);
            return;
        }
        clearInterval(ticking);
        ticking = undefined;
        if (!visible.value) return;
        const rest = shownAt + (settings?.minTime ?? 0) - Date.now();
        hiding = setTimeout(() => { visible.value = false; }, Math.max(rest, COMPLETE_MS));
    };

    // A new entry that starts now
    const createEntry = (title: string, known: number | null = null): Entry =>
        ({ id: ++lastId, title, progress: known, startedAt: Date.now(), failed: false });

// #endregion

// #region PAGES (called by the layer's middleware and plugin)

    // Gives the state the router and the app's settings
    export const setupPageLoading = (appRouter: Router, appSettings: PageLoadingSettings): void => {
        router = appRouter;
        settings = appSettings;
    };

    // A change of page begins; it takes the place of an unfinished one
    export const beginPageLoading = (to: RouteLocationNormalized, from: RouteLocationNormalized, title: string): void => {
        pending = { to, from };
        target.value = to.path;
        page.value = createEntry(title);
        refresh();
    };

    // The change of page is over. With a route: only when it is the one under way, since a change that was replaced by
    // a newer one ends too
    export const endPageLoading = (to?: RouteLocationNormalized): void => {
        if (!pending || (to && to !== pending.to)) return;
        if (to && page.value?.failed) return; // the note stays until the user answers
        pending = null;
        target.value = null;
        page.value = null;
        refresh();
    };

    // The page could not be loaded: the note offers to try again
    export const failPageLoading = (to: RouteLocationNormalized): void => {
        if (!page.value || pending?.to !== to) return;
        target.value = null;
        page.value = { ...page.value, failed: true };
        refresh();
    };

    // Whether this change of page is still the one under way
    export const isPageLoading = (to: RouteLocationNormalized): boolean => pending?.to === to;

    // Whether the router already shows the page that is loading (its code is there, its data may not be)
    export const isPageLoadingCurrent = (): boolean => !!pending && router?.currentRoute.value.fullPath === pending.to.fullPath;

// #endregion

export function usePageLoading() {
    // Shows the bar for other work until finish() is called
    const start = (options: PageLoadingOptions = {}): PageLoadingTask => {
        const entry = createEntry(options.title ?? '', options.progress ?? null);
        tasks.value = [...tasks.value, entry];
        refresh();
        return {
            progress: (value) => {
                tasks.value = tasks.value.map((task) => task.id === entry.id
                    ? { ...task, progress: value === null ? null : Math.min(100, Math.max(0, value)) } : task);
            },
            finish: () => {
                tasks.value = tasks.value.filter((task) => task.id !== entry.id);
                refresh();
            },
        };
    };

    // Shows the bar while a promise, or a function that gets the task, is running; passes on its result or error
    const track = async <T>(work: Promise<T> | ((task: PageLoadingTask) => Promise<T>), options: PageLoadingOptions = {}): Promise<T> => {
        const task = start(options);
        try {
            return await (typeof work === 'function' ? work(task) : work);
        } finally {
            task.finish();
        }
    };

    // Tries the page again: after a failure in the app, a stuck one with a full load (its request can't be repeated). So is
    // one that failed twice, as some browsers do not fetch a file again that they could not get
    const retry = (): void => {
        if (!router || !pending) return;
        const path = pending.to.fullPath;
        if (page.value?.failed && retriedPath !== path) {
            retriedPath = path;
            void router.push(path);
        } else {
            window.location.assign(router.resolve(path).href);
        }
    };

    // Gives up the change of page and stays on the one before
    const cancel = (): void => {
        if (!router || !pending) return;
        const { from } = pending;
        const rendering = isPageLoadingCurrent();
        const failed = page.value?.failed;
        endPageLoading();
        if (failed) return;
        if (rendering) {
            void router.replace(from.fullPath);
            return;
        }
        // going to the open page cancels the change; after the browser's back button the address has to go back as well
        const moved = window.location.href !== new URL(router.resolve(from.fullPath).href, window.location.href).href;
        void (moved ? router.replace({ path: from.path, query: from.query, hash: from.hash, force: true }) : router.push(from.fullPath));
    };

    return {
        visible:  readonly(visible),
        target:   readonly(target),
        title:    computed(() => active.value?.title ?? ''),
        progress, stage, start, track, retry, cancel,
    };
}
