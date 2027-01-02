<!-- @version 1.0.4 (DataLoading, see utils/componentVersions.ts) -->
<script setup lang="ts">
    import type { PropType } from 'vue';

    // Content that is fetched: a spinner, an overlay, a skeleton or a line of text while it loads, then the content, an error
    // with a retry button, or a note that there is nothing. For a button that saves something use the loading of ButtonsButton
    const props = defineProps({
        // state
        loading:   { type: Boolean, default: false, required: false }, // it is being fetched
        error:     { type: [String, Boolean] as PropType<string | boolean>, default: false, required: false }, // it failed: true, or a text to show
        empty:     { type: Boolean, default: false, required: false }, // fetched, but there is nothing
        progress:  { type: Number as PropType<number | null>, default: null, required: false }, // 0 to 100, when it is known

        // look
        variant:   { type: String as PropType<'spinner' | 'overlay' | 'skeleton' | 'inline'>, default: 'spinner', required: false }, // what shows while it loads
        skeleton:  { type: String as PropType<LoadingSkeleton>, default: 'text', required: false }, // shape of the skeleton (your own: the skeleton slot)
        rows:      { type: Number,  default: 3,     required: false }, // lines, rows, cards, fields or messages of the skeleton
        slim:      { type: Boolean, default: false, required: false }, // compact size

        // texts
        text:      { type: String,  default: '',    required: false }, // while it loads (default: "Loading…", translated)
        hideText:  { type: Boolean, default: false, required: false }, // only the spinner; screen readers still get the text
        emptyText: { type: String,  default: '',    required: false }, // when there is nothing (default translated)
        emptyIcon: { type: String,  default: 'tabler:inbox', required: false }, // above that text
        noRetry:   { type: Boolean, default: false, required: false }, // an error without the retry button

        // timing (milliseconds)
        delay:     { type: Number,  default: 200,   required: false }, // a faster fetch shows no spinner at all
        minTime:   { type: Number,  default: 400,   required: false }, // a shown spinner stays at least this long
    });

    const emit = defineEmits<{ (e: 'retry'): void }>();

    const { t } = useI18n();

    const SPINNER = 'shrink-0 animate-spin motion-reduce:animate-none text-UI-primary-light dark:text-UI-primary-dark';

    // #region STATE

        type Result = 'content' | 'error' | 'empty';

        const root = ref<HTMLElement | null>(null);
        const content = ref<HTMLElement | null>(null);

        const isShown = ref(false); // the spinner, after the delay and until minTime
        let shownAt = 0;
        let timer: ReturnType<typeof setTimeout> | undefined;

        const result = computed<Result>(() => props.error ? 'error' : props.empty ? 'empty' : 'content');
        // what was there before this fetch; it stays during the delay
        const last = ref<Result | null>(null);
        const lastError = ref('');

        const view = computed(() => isShown.value ? 'loading' : props.loading ? last.value : result.value);
        const loadingText = computed(() => props.text || t('ui.loading.text'));
        const errorText = computed(() => {
            if (props.loading) return lastError.value;
            return typeof props.error === 'string' && props.error ? props.error : t('ui.loading.error');
        });
        const percent = computed(() => props.progress === null ? null : Math.round(Math.min(Math.max(props.progress, 0), 100)));

        // an overlay and its error leave the content in sight; the others take its place
        const isContentGone = computed(() => {
            if (view.value === 'loading') return props.variant === 'inline' || (last.value !== null && last.value !== 'content' && props.variant !== 'overlay');
            return view.value === 'empty' || (view.value === 'error' && props.variant !== 'overlay');
        });
        const isContentLocked = computed(() => view.value === 'loading' || view.value === null);

        const show = () => {
            shownAt = performance.now();
            isShown.value = true;
        };
        const hide = () => { isShown.value = false; };

        watch(() => props.loading, (loading) => {
            clearTimeout(timer);
            if (loading) {
                if (isShown.value) return;
                if (props.delay > 0) timer = setTimeout(show, props.delay);
                else show();
            }
            else if (isShown.value) {
                const left = props.minTime - (performance.now() - shownAt);
                if (left > 0) timer = setTimeout(hide, left);
                else hide();
            }
        }, { immediate: true });

        watch([() => props.loading, result, () => props.error], () => {
            if (props.loading) return;
            last.value = result.value;
            lastError.value = errorText.value;
        }, { immediate: true });

        onBeforeUnmount(() => clearTimeout(timer));

    // #endregion

    // #region HEIGHT

        // what is below does not jump when one view takes the place of another
        let sizing: Animation | null = null;
        watch(view, async () => {
            const from = root.value?.offsetHeight; // before the page changes, also in the middle of a move
            if (from === undefined) return;
            await nextTick();
            sizing?.cancel();
            sizing = root.value ? animateHeight(root.value, from) : null;
        });
        onBeforeUnmount(() => sizing?.cancel());

    // #endregion

    // #region FOCUS

        // locked content loses the focus; it gets it back when nothing else has taken it
        let focused: HTMLElement | null = null;
        watch(isContentLocked, async (locked) => {
            if (locked) {
                const active = document.activeElement;
                focused = active instanceof HTMLElement && content.value?.contains(active) ? active : null;
                return;
            }
            await nextTick(); // unlocked in the page too
            if (focused?.isConnected && document.activeElement === document.body) focused.focus({ preventScroll: true });
            focused = null;
        });

        // The retry button goes away with the error, so the focus moves to the whole
        const retry = () => {
            root.value?.focus({ preventScroll: true });
            emit('retry');
        };

    // #endregion
</script>

<template>
    <!-- everything lies in one grid cell: it is as high as the higher of the content and the spinner -->
    <div ref="root" tabindex="-1" class="grid grid-cols-1 min-w-0 outline-none">
        <!-- for screen readers; here from the start, so its changes are read -->
        <span class="sr-only" role="status">{{ view === 'loading' ? loadingText : '' }}</span>

        <!-- ERROR (overlay: over the old content, which can still be used) -->
        <div v-if="view === 'error'" role="alert" class="loading-in flex items-center min-w-0 text-UI-error-light dark:text-UI-error-dark"
            :class="[
                slim ? 'text-xs' : 'text-sm',
                variant === 'overlay'
                    ? ['col-start-1 row-start-1 z-1 sticky inset-y-4 m-auto w-fit max-w-full flex-wrap justify-center gap-2 rounded-lg bg-UI-bg-light dark:bg-UI-bg-dark shadow-dark dark:shadow-light',
                        slim ? 'px-3 py-1' : 'px-4 py-2']
                    : variant === 'inline' ? 'flex-wrap gap-2 py-1' : ['flex-col justify-center text-center', slim ? 'gap-2 p-3' : 'gap-3 p-6'],
            ]">
            <slot name="error" :text="errorText" :retry="retry">
                <Icon name="tabler:alert-triangle" aria-hidden="true" class="shrink-0"
                    :class="variant === 'inline' || variant === 'overlay' ? 'text-base' : slim ? 'text-2xl' : 'text-3xl'"/>
                <span class="min-w-0 wrap-break-word">{{ errorText }}</span>
                <ButtonsButton v-if="!noRetry" slim outline color="neutral" text-class="gap-1.5" :disabled="loading" @click="retry">
                    <Icon name="tabler:refresh" class="text-base" aria-hidden="true"/>{{ $t('ui.loading.retry') }}
                </ButtonsButton>
            </slot>
        </div>

        <!-- NOTHING -->
        <div v-else-if="view === 'empty'" class="loading-in flex items-center min-w-0 opacity-60"
            :class="[
                slim ? 'text-xs' : 'text-sm',
                variant === 'inline' ? 'gap-2 py-1' : ['flex-col justify-center text-center', slim ? 'gap-1 p-3' : 'gap-2 p-6'],
            ]">
            <slot name="empty">
                <Icon v-if="emptyIcon" :name="emptyIcon" aria-hidden="true" class="shrink-0" :class="variant === 'inline' ? 'text-base' : slim ? 'text-2xl' : 'text-3xl'"/>
                <span class="min-w-0 wrap-break-word">{{ emptyText || $t('ui.loading.empty') }}</span>
            </slot>
        </div>

        <!-- CONTENT -->
        <div v-show="!isContentGone" ref="content" class="min-w-0 transition-opacity duration-300 motion-reduce:transition-none" :inert="isContentLocked" :aria-busy="loading || undefined"
            :class="[
                'col-start-1 row-start-1',
                variant === 'overlay' && (view === 'loading' || view === 'error') ? 'opacity-30' : isContentLocked ? 'opacity-0' : '',
            ]">
            <slot/>
        </div>

        <!-- LOADING -->
        <div v-if="view === 'loading'" class="col-start-1 row-start-1 flex flex-col min-w-0 loading-in"
            :class="{ 'pointer-events-none': variant === 'overlay' }">
            <slot name="loading" :progress="percent" :text="loadingText">
                <!-- SKELETON -->
                <template v-if="variant === 'skeleton'">
                    <DataProgressBar v-if="percent !== null" :value="percent" slim hide-label :label="loadingText" class="mb-3"/>
                    <div class="animate-pulse motion-reduce:animate-none" aria-hidden="true">
                        <slot name="skeleton" :rows="rows" :slim="slim"> <DataLoadingSkeleton :shape="skeleton" :rows="rows" :slim="slim"/> </slot>
                    </div>
                </template>

                <!-- SPINNER IN PLACE OF THE CONTENT (sticky: in sight in a long one) -->
                <div v-else-if="variant === 'spinner'" class="sticky inset-y-4 my-auto flex flex-col items-center justify-center text-center"
                    :class="slim ? 'gap-1 p-3 text-xs' : 'gap-2 p-6 text-sm'">
                    <DataProgressCircle v-if="percent !== null" :value="percent" :size="slim ? '3.5rem' : '5rem'" hide-label :label="loadingText"/>
                    <Icon v-else name="tabler:loader-2" aria-hidden="true" :class="[SPINNER, slim ? 'text-2xl' : 'text-4xl']"/>
                    <span v-if="!hideText" aria-hidden="true" class="opacity-70">{{ loadingText }}</span>
                </div>

                <!-- OVERLAY AND INLINE: one line -->
                <div v-else class="flex items-center min-w-0 max-w-full" :class="[
                    slim ? 'gap-1.5 text-xs' : 'gap-2 text-sm',
                    variant === 'overlay'
                        ? ['sticky inset-y-4 m-auto w-fit rounded-full bg-UI-bg-light dark:bg-UI-bg-dark shadow-dark dark:shadow-light', hideText && percent === null ? 'p-2' : slim ? 'px-3 py-1' : 'px-4 py-2']
                        : 'py-1',
                ]">
                    <Icon name="tabler:loader-2" aria-hidden="true" :class="[SPINNER, slim ? 'text-base' : 'text-xl']"/>
                    <span v-if="!hideText" aria-hidden="true" class="min-w-0 truncate opacity-70">{{ loadingText }}</span>
                    <template v-if="percent !== null">
                        <div class="w-24 shrink-0"><DataProgressBar :value="percent" slim hide-label :label="loadingText"/></div>
                        <span aria-hidden="true" class="shrink-0 tabular-nums opacity-70">{{ percent }} %</span>
                    </template>
                </div>
            </slot>
        </div>
    </div>
</template>

<style scoped>
    /* the spinner, the error and the note fade in; leaving, they make room for the next at once */
    .loading-in { animation: loading-in 300ms ease-out; }
    @keyframes loading-in { from { opacity: 0; } }
    @media (prefers-reduced-motion: reduce) { .loading-in { animation: none; } }
</style>
