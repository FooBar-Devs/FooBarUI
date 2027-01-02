<!-- @version 1.0.0 (ButtonsHistory, see utils/componentVersions.ts) -->
<script setup lang="ts">
    // Undo and redo of useDraftHistory: two buttons that name the step they go back to, and a list of all steps to jump to
    const props = defineProps({
        history:  { type: Object as PropType<DraftHistoryControls>, required: true },                                               // from useDraftHistory (or a store with the same names)
        steps:    { type: Boolean, default: false, required: false },                                                               // a third button opens the list of steps
        slim:     { type: Boolean, default: false, required: false },                                                               // compact size
        disabled: { type: Boolean, default: false, required: false },                                                               // e.g. while saving
        describe: { type: Function as PropType<((step: DraftHistoryStep) => string) | null>, default: null, required: false },      // names a step that has no label, e.g. from its paths
    });

    const { t } = useI18n();
    const themeStore = useThemeStore();

    const GAP = 6;       // px between the button and the list
    const MARGIN = 8;    // px kept from the window edges
    const WIDTH = 256;   // px (w-64)

    // a store hands over plain values, the composable refs
    const list = computed<DraftHistoryStep[]>(() => unref(props.history.steps) ?? []);
    const position = computed(() => unref(props.history.position) ?? 0);
    const canUndo = computed(() => !props.disabled && unref(props.history.canUndo));
    const canRedo = computed(() => !props.disabled && unref(props.history.canRedo));

    // What a step is called
    const nameOf = (step: DraftHistoryStep): string => step.label || props.describe?.(step) || t('ui.history.change');

    // while something is typed, the last step is not what undo takes back
    const undoStep = computed(() => canUndo.value && unref(props.history.isPending) !== true ? list.value[position.value - 1] : undefined);
    const redoStep = computed(() => canRedo.value ? list.value[position.value] : undefined);
    const undoLabel = computed(() => undoStep.value ? `${t('ui.history.undo')}: ${nameOf(undoStep.value)}` : t('ui.history.undo'));
    const redoLabel = computed(() => redoStep.value ? `${t('ui.history.redo')}: ${nameOf(redoStep.value)}` : t('ui.history.redo'));

    const timeOf = (step: DraftHistoryStep): string => new Date(step.time).toLocaleTimeString(appLocale());

    // #region LIST OF STEPS

        const open = ref(false);
        const button = useTemplateRef<HTMLElement>('button');
        const panel = useTemplateRef<HTMLElement>('panel');
        const place = ref<Record<string, string>>({});

        // Puts it under its button, or above it when there is more room there
        const update = () => {
            if (!open.value || !button.value) return;
            const rect = button.value.getBoundingClientRect();
            const below = window.innerHeight - rect.bottom - GAP - MARGIN;
            const above = rect.top - GAP - MARGIN;
            const isUp = below < 200 && above > below;
            place.value = {
                left: `${Math.max(MARGIN, Math.min(rect.left, document.documentElement.clientWidth - WIDTH - MARGIN))}px`,
                maxHeight: `${Math.min(320, isUp ? above : below)}px`,
                ...(isUp ? { bottom: `${window.innerHeight - rect.top + GAP}px` } : { top: `${rect.bottom + GAP}px` }),
            };
        };

        // Closes it; from the keyboard the focus goes back to the button
        const close = (isFocusBack = false) => {
            open.value = false;
            if (isFocusBack) button.value?.querySelector('button')?.focus();
        };

        const currentRow = () => panel.value?.querySelector<HTMLElement>('[aria-current="step"]');
        watch(open, async (isOpen) => {
            if (!isOpen) return;
            update();
            await nextTick();
            currentRow()?.focus({ preventScroll: true });
        });
        watch([open, position], async ([isOpen]) => {
            if (!isOpen) return;
            await nextTick();
            currentRow()?.scrollIntoView({ block: 'nearest' });
        });

        // The arrows, Home and End go through the steps, Escape closes the list
        const onKeydown = (event: KeyboardEvent) => {
            if (event.key === 'Escape' || event.key === 'Tab') {
                event.preventDefault();
                event.stopPropagation();
                return close(true);
            }
            const rows = [...panel.value?.querySelectorAll<HTMLElement>('button') ?? []];
            const at = rows.indexOf(document.activeElement as HTMLElement);
            const to = { ArrowDown: at + 1, ArrowUp: at - 1, Home: 0, End: rows.length - 1 }[event.key];
            if (to === undefined) return;
            event.preventDefault();
            rows[Math.min(rows.length - 1, Math.max(0, to))]?.focus();
        };

        onClickOutside(panel, () => close(), { ignore: [button] });
        useEventListener(window, 'resize', update);
        useEventListener(window, 'scroll', update, { capture: true, passive: true });

    // #endregion
</script>

<template>
    <div role="group" :aria-label="$t('ui.history.label')" class="flex items-center gap-1 w-fit">

        <!-- UNDO AND REDO -->
        <ButtonsButton icon outline color="neutral" :slim="slim" :disabled="!canUndo" :aria-label="undoLabel" v-tip="`${undoLabel} (Ctrl+Z)`" @click="history.undo()">
            <Icon name="tabler:arrow-back-up" aria-hidden="true" :class="slim ? 'text-base' : 'text-xl'"/>
        </ButtonsButton>
        <ButtonsButton icon outline color="neutral" :slim="slim" :disabled="!canRedo" :aria-label="redoLabel" v-tip="`${redoLabel} (Ctrl+Shift+Z)`" @click="history.redo()">
            <Icon name="tabler:arrow-forward-up" aria-hidden="true" :class="slim ? 'text-base' : 'text-xl'"/>
        </ButtonsButton>

        <!-- STEPS -->
        <span v-if="steps" ref="button" class="flex">
            <ButtonsButton icon outline color="neutral" :slim="slim" :disabled="disabled || !list.length" :aria-label="$t('ui.history.steps')" aria-haspopup="dialog" :aria-expanded="open"
                v-tip="$t('ui.history.steps')" @click="open = !open">
                <Icon name="tabler:history" aria-hidden="true" :class="slim ? 'text-base' : 'text-xl'"/>
            </ButtonsButton>
        </span>
        <Teleport to="body">
            <Transition enter-active-class="transition-150" leave-active-class="transition-150" enter-from-class="opacity-0 -translate-y-1" leave-to-class="opacity-0">
                <div v-if="open" ref="panel" role="dialog" :aria-label="$t('ui.history.steps')" class="fixed z-9000 flex w-64" :class="{ 'dark': themeStore.isDarkMode }" :style="place" @keydown="onKeydown">
                    <ContainersBlock no-padding class="flex flex-col w-full min-h-0 bg-UI-bg-light/95 dark:bg-UI-bg-dark/95 text-UI-text-dark dark:text-UI-text-light">
                        <ol class="flex flex-col gap-0.5 p-1.5 overflow-y-auto" :style="{ maxHeight: place.maxHeight }">
                            <li v-for="index in list.length + 1" :key="list[index - 2]?.id ?? 0">
                                <!-- the undone ones are paler -->
                                <button type="button" :disabled="disabled" :aria-current="position === index - 1 ? 'step' : undefined"
                                    class="flex items-center gap-2 w-full px-2 py-1 rounded-md text-xs text-left cursor-pointer outline-none transition-150 disabled:cursor-not-allowed
                                        focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-UI-primary-light dark:focus-visible:ring-UI-primary-dark"
                                    :class="position === index - 1
                                        ? 'bg-UI-primary-light/15 dark:bg-UI-primary-dark/20 font-semibold'
                                        : ['hover:bg-UI-bg-dark/10 dark:hover:bg-UI-bg-light/10', { 'opacity-50': index - 1 > position }]"
                                    @click="history.goTo?.(index - 1)">
                                    <span class="grow min-w-0 truncate">{{ index === 1 ? $t('ui.history.start') : nameOf(list[index - 2]!) }}</span>
                                    <span v-if="index > 1" class="shrink-0 text-2xs tabular-nums font-normal opacity-60">{{ timeOf(list[index - 2]!) }}</span>
                                </button>
                            </li>
                        </ol>
                    </ContainersBlock>
                </div>
            </Transition>
        </Teleport>
    </div>
</template>
