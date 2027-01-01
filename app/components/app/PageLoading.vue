<!-- @version 0.1.0 (AppPageLoading, work in progress, see utils/componentVersions.ts) -->
<script setup lang="ts">
    // Shown while a page's code is still loading after a click in the menu (Nuxt waits for it before it shows the page):
    // after a short wait, so a quick change does not flash it; a bar at the top and a note that says why it waits

    const nuxtApp = useNuxtApp();
    const router = useRouter();
    const { visible, target } = usePageLoading();

    // a change faster than this shows nothing
    const SHOW_AFTER_MS = 250;

    let timer: ReturnType<typeof setTimeout> | undefined;

    // a page started loading: show the note if it takes a while
    function onStart() {
        clearTimeout(timer);
        timer = setTimeout(() => { visible.value = true; }, SHOW_AFTER_MS);
    }

    // the page is there (or the change was cancelled)
    function onEnd() {
        clearTimeout(timer);
        visible.value = false;
        target.value = null;
    }

    // where the change goes: the menu marks that link while it loads
    const removeGuard = router.beforeEach((to) => { target.value = to.path; });

    const removeStart = nuxtApp.hook('page:loading:start', onStart);
    const removeEnd = nuxtApp.hook('page:loading:end', onEnd);
    const removeError = nuxtApp.hook('app:error', onEnd);

    onBeforeUnmount(() => {
        clearTimeout(timer);
        removeStart();
        removeEnd();
        removeError();
        removeGuard();
    });
</script>

<template>
    <Transition name="page-loading">
        <div v-if="visible" class="fixed inset-x-0 top-0 z-9000 flex flex-col items-center pointer-events-none" role="status" aria-live="polite">
            <!-- BAR -->
            <div class="relative w-full h-1 overflow-hidden bg-UI-primary-light/20 dark:bg-UI-primary-dark/20">
                <div class="page-loading-bar absolute inset-y-0 w-1/3 bg-UI-primary-light dark:bg-UI-primary-dark"/>
            </div>

            <!-- NOTE: what is happening and why -->
            <div class="flex items-center gap-2 mt-3 px-4 py-2 rounded-full text-xs shadow-dark dark:shadow-light
                bg-UI-bg-light text-UI-text-dark dark:bg-UI-bg-dark dark:text-UI-text-light">
                <Icon name="tabler:loader-2" class="text-base animate-spin text-UI-primary-light dark:text-UI-primary-dark"/>
                <span class="font-medium">{{ $t('ui.pageLoading.title') }}</span>
                <span class="opacity-70">{{ $t('ui.pageLoading.why') }}</span>
            </div>
        </div>
    </Transition>
</template>

<style scoped>
    .page-loading-enter-active, .page-loading-leave-active { transition: opacity 300ms ease; }
    .page-loading-enter-from, .page-loading-leave-to { opacity: 0; }

    .page-loading-bar { animation: page-loading-slide 1.2s ease-in-out infinite; }
    @keyframes page-loading-slide {
        from { transform: translateX(-100%); }
        to   { transform: translateX(300%); }
    }
    @media (prefers-reduced-motion: reduce) {
        .page-loading-bar { animation: none; width: 100%; opacity: 0.6; }
    }
</style>
