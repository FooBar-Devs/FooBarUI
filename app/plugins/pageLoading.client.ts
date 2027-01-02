// Tells usePageLoading when a change of page is over (it begins in middleware/00.pageLoading.global.ts)
export default defineNuxtPlugin((nuxtApp) => {
    const router = useRouter();
    const chunkErrors = new WeakSet<object>();
    setupPageLoading(router, useAppConfig().foobar.pageLoading);

    // Nuxt also calls this for a change that a newer one replaced: only the page that is shown counts
    nuxtApp.hook('page:loading:end', () => { if (isPageLoadingCurrent()) endPageLoading(); });

    // cancelled, or not allowed by a guard
    router.afterEach((to, _from, failure) => { if (failure) endPageLoading(to); });

    // an error on the way; when the page's code could not be fetched, the user can try again
    nuxtApp.hook('app:chunkError', ({ error }) => { if (error && typeof error === 'object') chunkErrors.add(error); });
    router.onError((error, to) => {
        if (chunkErrors.has(error)) failPageLoading(to);
        else endPageLoading(to);
    });

    // the new page itself failed: it will never say that it is ready
    nuxtApp.hook('vue:error', () => { if (isPageLoadingCurrent()) endPageLoading(); });
    nuxtApp.hook('app:error', () => endPageLoading());
});
