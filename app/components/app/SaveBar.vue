<!-- @version 1.0.0 (AppSaveBar, see utils/componentVersions.ts) -->
<script setup lang="ts">
    import type { PropType } from 'vue';

    // A bar at the bottom while something of useLeaveGuard is unsaved, with Save and Discard. With the guard's nudge it shakes
    // when the user tries to leave, instead of a dialog.
    const props = defineProps({
        // what it is about
        guard:     { type: Object as PropType<LeaveGuard>, required: true }, // what useLeaveGuard returned

        // look
        text:      { type: String,  default: '',    required: false }, // what it says (default: "Unsaved changes", translated)
        contained: { type: Boolean, default: false, required: false }, // stays at the bottom of its place instead of the window

        // behaviour
        shortcut:  { type: Boolean, default: false, required: false }, // Ctrl+S saves
        confirm:   { type: Boolean, default: false, required: false }, // asks before Discard
    });

    const { t } = useI18n();
    const themeStore = useThemeStore();
    const { isDirty, isBusy, hasFailed, changes, entry } = props.guard;

    const NUDGE_MS = 1200;  // how long the bar stays red after a nudge
    const SHAKE_MS = 400;
    const SHAKE_OFFSETS = ['0', '-0.5rem', '0.5rem', '-0.25rem', '0.25rem', '0']; // left and right, weaker and weaker

    const bar = useTemplateRef<HTMLElement>('bar');

    const isShown = computed(() => isDirty.value || isBusy.value);
    const canSave = computed(() => !!entry.options.save);

    // what the bar says: a running save first, then a failed one
    const label = computed(() => {
        if (isBusy.value) return t('ui.leaveGuard.saving');
        if (hasFailed.value) return t('ui.leaveGuard.failed');
        return props.text || t('ui.leaveGuard.unsaved');
    });

    // #region SAVE & DISCARD
        // Saves, when there is something to save
        const save = (): void => {
            if (canSave.value && isDirty.value && !isBusy.value) void props.guard.save();
        };

        // Takes the changes back, with a question if the prop asks for one
        const discard = async (): Promise<void> => {
            if (props.confirm && !await confirmDialog({
                title: t('ui.leaveGuard.discardTitle'),
                message: t('ui.leaveGuard.discardMessage'),
                confirmText: t('ui.leaveGuard.discard'),
                color: 'error',
            })) return;
            props.guard.discard();
        };

        // Ctrl+S saves; also with nothing to save the browser must not save the page
        const onKeydown = (event: KeyboardEvent): void => {
            if (!props.shortcut || !shortcutMatches(event, 'Ctrl+S')) return;
            event.preventDefault();
            save();
        };

        useEventListener(window, 'keydown', onKeydown);
    // #endregion

    // #region NUDGE
        const isNudged = ref(false); // the user has just tried to leave

        const { start: startCalming } = useTimeoutFn(() => { isNudged.value = false; }, NUDGE_MS, { immediate: false });

        // Turns the bar red for a moment and shakes it
        const nudge = (): void => {
            isNudged.value = true;
            startCalming();
            if (motionReduced()) return;
            bar.value?.animate(
                SHAKE_OFFSETS.map((x) => ({ transform: `translateX(${x})` })),
                { duration: SHAKE_MS, easing: 'ease-out' },
            );
        };

        watch(entry.nudges, nudge);

        // the guard nudges only when it has a bar, otherwise it opens the dialog
        onMounted(() => { entry.bars.value++; });
        onBeforeUnmount(() => { entry.bars.value--; });
    // #endregion
</script>

<template>
    <Teleport to="body" :disabled="contained">
        <Transition
            enter-active-class="transition duration-300 ease-out motion-reduce:transition-none"
            leave-active-class="transition duration-200 ease-out motion-reduce:transition-none"
            enter-from-class="opacity-0 translate-y-4" leave-to-class="opacity-0 translate-y-4">

            <!-- PLACE -->
            <div v-if="isShown" class="z-150 flex justify-center pointer-events-none"
                :class="[
                    // at the bottom of its place or of the window
                    contained ? 'sticky bottom-2 w-full' : 'fixed inset-x-4 bottom-[calc(1rem+var(--navigation-bottom,0px))]',
                    // in body it is outside the app root, which has the mode
                    { 'dark': themeStore.isDarkMode },
                ]">

                <!-- BAR -->
                <div ref="bar" role="region" :aria-label="$t('ui.leaveGuard.unsaved')"
                    class="relative isolate flex flex-wrap items-center gap-x-4 gap-y-2 w-full max-w-xl px-4 py-2
                        overflow-hidden rounded-lg border pointer-events-auto
                        text-UI-text-dark dark:text-UI-text-light bg-UI-bg-light/80 dark:bg-UI-bg-dark/80
                        shadow-dark dark:shadow-light transition-colors duration-300"
                    :class="[
                        // border: red after a nudge or a failed save
                        isNudged || hasFailed
                            ? 'border-UI-error-light dark:border-UI-error-dark'
                            : 'border-UI-bg-dark/10 dark:border-UI-bg-light/10',
                    ]">
                    <div class="absolute inset-0 -z-10"><ContainersBGEffect/></div>

                    <!-- TEXT -->
                    <p role="status" class="flex items-center gap-2 grow min-w-0 text-sm"
                        :class="[
                            // after a nudge or a failed save
                            { 'font-semibold text-UI-error-light dark:text-UI-error-dark': isNudged || (hasFailed && !isBusy) },
                        ]">
                        <Icon :name="isBusy ? 'tabler:loader-2' : 'tabler:alert-circle'" class="shrink-0 text-lg"
                            :class="{ 'animate-spin': isBusy }" aria-hidden="true"/>
                        <span class="truncate">{{ label }}</span>
                        <span v-if="changes.length && !isBusy" v-tip="changes.join(', ')" class="shrink-0 text-xs opacity-60">
                            ({{ changes.length }})
                        </span>
                    </p>

                    <!-- ACTIONS -->
                    <div class="flex items-center gap-2">
                        <slot :guard="guard"/>
                        <ButtonsButton slim outline color="neutral" :disabled="isBusy" @click="discard">
                            {{ $t('ui.leaveGuard.discard') }}
                        </ButtonsButton>
                        <ButtonsButton v-if="canSave" v-tip="shortcut ? 'Ctrl+S' : ''" slim :disabled="isBusy" @click="save">
                            {{ $t('ui.leaveGuard.save') }}
                        </ButtonsButton>
                    </div>
                </div>
            </div>
        </Transition>
    </Teleport>
</template>
