// Tells usePageLoading when a change of page is over (it begins in middleware/00.pageLoading.global.ts)
export default defineNuxtPlugin((nuxtApp) => {
    const router = useRouter();
    setupPageLoading(router, useAppConfig().foobar.pageLoading);

    // Nuxt also calls this for a change that a newer one replaced: only the page that is shown counts
    nuxtApp.hook('page:loading:end', () => { if (isPageLoadingCurrent()) endPageLoading(); });

    // cancelled, or not allowed by a guard
    router.afterEach((to, _from, failure) => { if (failure) endPageLoading(to); });

    // an error on the way; a page whose code could not be fetched opens in the new version of the app (useAppUpdate), and
    // when there is none, the user can try again
    router.onError(async (error, to, from) => {
        if (!isChunkError(error)) return endPageLoading(to);
        const result = await recoverPage(error, to, from);
        if (result === 'failed') failPageLoading(to);
        else if (result === 'declined') endPageLoading(to);
    });

    // the new page itself failed: it will never say that it is ready
    nuxtApp.hook('vue:error', () => { if (isPageLoadingCurrent()) endPageLoading(); });
    nuxtApp.hook('app:error', () => endPageLoading());
});
