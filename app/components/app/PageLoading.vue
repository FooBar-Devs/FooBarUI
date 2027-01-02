<!-- @version 1.0.0 (AppPageLoading, see utils/componentVersions.ts) -->
<script setup lang="ts">
    // Shown while the next page is loading, or other work an app reports (usePageLoading): a bar at the top, after a short wait
    // so a quick change does not flash it, and a note once it takes longer. When it takes too long or fails, the note offers to
    // try again or to give up. Set in the app's app.config (foobar.pageLoading)

    const { visible, title, progress, stage, retry, cancel } = usePageLoading();
    const settings = useAppConfig().foobar.pageLoading as PageLoadingSettings;
    const { t, te } = useI18n();
    const online = useOnline();

    const COLORS: Record<PageLoadingColor, { track: string; bar: string; icon: string }> = {
        primary:   { track: 'bg-UI-primary-light/20 dark:bg-UI-primary-dark/20',     bar: 'bg-UI-primary-light dark:bg-UI-primary-dark',     icon: 'text-UI-primary-light dark:text-UI-primary-dark' },
        secondary: { track: 'bg-UI-secondary-light/20 dark:bg-UI-secondary-dark/20', bar: 'bg-UI-secondary-light dark:bg-UI-secondary-dark', icon: 'text-UI-secondary-light dark:text-UI-secondary-dark' },
        confirm:   { track: 'bg-UI-confirm-light/20 dark:bg-UI-confirm-dark/20',     bar: 'bg-UI-confirm-light dark:bg-UI-confirm-dark',     icon: 'text-UI-confirm-light dark:text-UI-confirm-dark' },
        warning:   { track: 'bg-UI-warning-light/20 dark:bg-UI-warning-dark/20',     bar: 'bg-UI-warning-light dark:bg-UI-warning-dark',     icon: 'text-UI-warning-light dark:text-UI-warning-dark' },
        error:     { track: 'bg-UI-error-light/20 dark:bg-UI-error-dark/20',         bar: 'bg-UI-error-light dark:bg-UI-error-dark',         icon: 'text-UI-error-light dark:text-UI-error-dark' },
    };

    const failed = computed(() => stage.value === 'failed');
    const color = computed(() => COLORS[failed.value ? 'error' : settings.color]);
    const offline = computed(() => failed.value && !online.value);
    const icon = computed(() => {
        if (offline.value) return 'tabler:wifi-off';
        return failed.value ? 'tabler:alert-triangle' : 'tabler:loader-2';
    });

    // the app's own text, else what is loading
    const text = computed(() => {
        if (failed.value) return title.value ? t('ui.pageLoading.failedNamed', { page: title.value }) : t('ui.pageLoading.failed');
        if (settings.text) return te(settings.text) ? t(settings.text as 'ui.pageLoading.title') : settings.text;
        return title.value ? t('ui.pageLoading.named', { page: title.value }) : t('ui.pageLoading.title');
    });

    // why it takes long or failed
    const detail = computed(() => {
        if (offline.value) return t('ui.pageLoading.offline');
        return stage.value === 'slow' ? t('ui.pageLoading.slow') : '';
    });
</script>

<template>
    <!-- always in the page, so screen readers hear the note when it appears -->
    <div v-if="settings.enabled" class="fixed inset-x-0 top-0 z-9000 flex flex-col items-center pointer-events-none" role="status">
        <!-- BAR -->
        <Transition name="page-loading">
            <div v-if="visible" class="w-full h-1 overflow-hidden" :class="color.track" aria-hidden="true">
                <div class="page-loading-bar wh-full origin-left" :class="color.bar" :style="{ transform: `scaleX(${progress / 100})` }"/>
            </div>
        </Transition>

        <!-- NOTE -->
        <Transition name="page-loading">
            <div v-if="stage !== 'none'" class="absolute top-4 flex flex-wrap items-center justify-center gap-2 max-w-[calc(100vw-2rem)] px-4 py-2 rounded-2xl
                text-xs text-UI-text-dark dark:text-UI-text-light bg-UI-bg-light dark:bg-UI-bg-dark shadow-dark dark:shadow-light">
                <Icon :name="icon" class="shrink-0 text-base" :class="[color.icon, { 'animate-spin': !failed }]" aria-hidden="true"/>
                <span class="font-medium">{{ text }}</span>
                <span v-if="detail" class="opacity-70">{{ detail }}</span>

                <!-- ACTIONS -->
                <div v-if="stage !== 'loading'" class="flex gap-2 pointer-events-auto">
                    <ButtonsButton slim :disabled="!online" @click="retry">{{ $t('ui.pageLoading.retry') }}</ButtonsButton>
                    <ButtonsButton slim outline @click="cancel">{{ $t('ui.pageLoading.cancel') }}</ButtonsButton>
                </div>
            </div>
        </Transition>
    </div>
</template>

<style scoped>
    .page-loading-enter-active, .page-loading-leave-active { transition: opacity 300ms ease-out; }
    .page-loading-enter-from, .page-loading-leave-to { opacity: 0; }

    .page-loading-bar { transition: transform 200ms ease-out; }
    @media (prefers-reduced-motion: reduce) {
        .page-loading-bar { transition: none; }
    }
</style>
