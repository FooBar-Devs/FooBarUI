// Reports every change of page to usePageLoading. A middleware of the layer with 00 in front runs before the app's own, so
// the menu knows where a change goes also while, say, a slow check of the sign-in runs
export default defineNuxtRouteMiddleware(async (to, from) => {
    if (import.meta.server || useNuxtApp().isHydrating || to.path === from.path) return;

    const title = typeof to.meta.title === 'string' ? to.meta.title : runnerPages().find((page) => page.path === to.path)?.title;
    beginPageLoading(to, from, title ?? '');

    // offline: a page whose code is not here yet can't open. Without this Nuxt would reload the whole app, and the browser
    // would show its own error page instead
    if (navigator.onLine) return;
    const lazy = to.matched.map((record) => record.components?.default).filter((component) => typeof component === 'function');
    try {
        await Promise.all(lazy.map((load) => (load as () => Promise<unknown>)()));
    } catch {
        failPageLoading(to);
        return false;
    }
});
