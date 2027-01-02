<!-- @version 1.0.0 (AppPagePanels, see utils/componentVersions.ts) -->
<script setup lang="ts">
    // The blocks of a page with its padding. Round buttons in the corner let them fill the whole space (direct children
    // then lose their rounding and shadow, with a hairline between them) or cover the whole app. In a narrow area the blocks stand
    // below each other. With resize, handles between the blocks change their sizes

    const props = defineProps({
        // layout
        paddedClass: { type: String,  default: 'p-4 gap-4 @3xl/page:px-10 @3xl/page:py-8 @5xl/page:px-20 @5xl/page:py-12', required: false }, // the spacing while not expanded (@container/page is the area)
        stackBelow:  { type: Number,  default: 768,   required: false }, // an area narrower than this (px) puts the blocks below each other; 0 = never

        // behaviour
        noFullscreen: { type: Boolean, default: false,       required: false }, // without covering the whole app
        shortcut:     { type: String,  default: 'Alt+Enter', required: false }, // expands and shrinks, with Shift covers the app; empty = no keys, also no Escape
        storageKey:   { type: String,  default: '',          required: false }, // remembers expanded in localStorage under this key

        // sizes of the blocks (useResizeSizes options: initial, min, collapsible, snap, storageKey…); the slot then gets part and handle
        resize:      { type: Object as PropType<Omit<ResizeSizesOptions, 'orientation'>>, default: undefined, required: false },
    });
    const expanded = defineModel<boolean>('expanded', { default: false });     // fills the area, without padding
    const fullscreen = defineModel<boolean>('fullscreen', { default: false }); // covers the app's menu and header too

    const { t } = useI18n();

    const place = useTemplateRef<HTMLElement>('place');     // stays where the page is, also in full screen
    const area = useTemplateRef<HTMLElement>('area');
    const content = useTemplateRef<HTMLElement>('content');
    const { width } = useElementSize(area);

    const NEAR_CORNER = 112; // px from the corner at which the hidden buttons show

    const filled = computed(() => expanded.value || fullscreen.value);
    const stacked = computed(() => width.value > 0 && width.value < props.stackBelow);

    // #region SIZES

        const sizes = useResizeSizes(content, {
            initial:      () => toValue(props.resize?.initial) ?? [1],
            orientation:  () => stacked.value ? 'horizontal' : 'vertical',
            min:          () => toValue(props.resize?.min) ?? 0.1,
            collapsible:  () => toValue(props.resize?.collapsible) ?? false,
            snap:         () => toValue(props.resize?.snap) ?? [],
            storageKey:   () => toValue(props.resize?.storageKey) ?? '',
            snapDistance: props.resize?.snapDistance,
            step:         props.resize?.step,
            onCommit:     (next) => props.resize?.onCommit?.(next),
        });

        // The handle after a block: a grip in the gap, or the line between expanded blocks
        const handle = (index: number) => ({
            ...sizes.handle(index),
            label: t('ui.panels.resize'),
            variant: filled.value ? 'line' as const : 'grip' as const,
        });

    // #endregion

    // #region STATE

        // Adds the shortcut to a button's name
        const withShortcut = (text: string, shift = false): string => {
            if (!props.shortcut) return text;
            return `${text} (${shift ? 'Shift+' : ''}${props.shortcut})`;
        };

        // the buttons name what they will do
        const expandLabel = computed(() => withShortcut(expanded.value ? t('ui.pagePanels.shrink') : t('ui.pagePanels.expand')));
        const fullscreenLabel = computed(() => withShortcut(fullscreen.value ? t('ui.pagePanels.exitFullscreen') : t('ui.pagePanels.fullscreen'), true));

        // Shows the buttons while the pointer is near their corner (nothing lies over the blocks there to catch it)
        const nearCorner = ref(false);
        const onPointerMove = (event: PointerEvent): void => {
            const box = area.value?.getBoundingClientRect();
            nearCorner.value = !!box && box.right - event.clientX < NEAR_CORNER && event.clientY - box.top < NEAR_CORNER;
        };

        // One step back from full screen, else expands or shrinks
        const toggle = (): void => {
            if (fullscreen.value) fullscreen.value = false;
            else expanded.value = !expanded.value;
        };

        // Restores the remembered state of a key
        const readStored = (): void => {
            if (!props.storageKey) return;
            const stored = localStorage.getItem(props.storageKey);
            if (stored !== null) expanded.value = stored === 'true';
        };
        readStored();
        watch(() => props.storageKey, readStored);
        watch(expanded, (value) => {
            if (!props.storageKey) return;
            try { localStorage.setItem(props.storageKey, String(value)); } catch { /* storage is full or blocked */ }
        });

    // #endregion

    // #region KEYBOARD

        const BUSY = 'input, textarea, select, [contenteditable=true], [aria-expanded=true]';
        const OVERLAYS = '[role=dialog], [role=alertdialog], [role=menu], [role=listbox]';

        // Whether Escape belongs to something else: a field, an open list, or a dialog above the page (the DOM knows them all)
        const isEscapeTaken = (event: KeyboardEvent): boolean => {
            if (event.defaultPrevented || (event.target instanceof Element && event.target.closest(BUSY))) return true;
            return [...document.querySelectorAll(OVERLAYS)].some((overlay) =>
                !overlay.contains(place.value) && !area.value?.contains(overlay)
                && overlay.checkVisibility({ opacityProperty: true, visibilityProperty: true }));
        };

        // The shortcut, with Shift for full screen; Escape goes one step back
        const onKeydown = (event: KeyboardEvent): void => {
            if (!props.shortcut || event.repeat || event.defaultPrevented) return;
            if (shortcutMatches(event, props.shortcut)) toggle();
            else if (!props.noFullscreen && shortcutMatches(event, `Shift+${props.shortcut}`)) fullscreen.value = !fullscreen.value;
            else if (event.key === 'Escape' && filled.value && !isEscapeTaken(event)) toggle();
            else return;
            event.preventDefault();
        };
        useEventListener(window, 'keydown', onKeydown);

        // the same in the runner (Ctrl+K)
        onBeforeUnmount(registerAppCommands([
            {
                id: 'page.expand', icon: 'tabler:arrows-maximize', group: () => t('commands.groups.page'), shortcut: props.shortcut || undefined,
                title: () => expanded.value ? t('ui.pagePanels.shrink') : t('ui.pagePanels.expand'), when: () => !fullscreen.value,
                run: toggle,
            },
            {
                id: 'page.fullscreen', icon: 'tabler:maximize', group: () => t('commands.groups.page'),
                shortcut: props.shortcut ? `Shift+${props.shortcut}` : undefined, when: () => !props.noFullscreen,
                title: () => fullscreen.value ? t('ui.pagePanels.exitFullscreen') : t('ui.pagePanels.fullscreen'),
                run: () => { fullscreen.value = !fullscreen.value; },
            },
        ]));

    // #endregion

    // #region FULL SCREEN

        let covered: HTMLElement | null = null; // the part of the app under the full screen

        // Nothing under the full screen can be reached with Tab
        const setCovered = (value: boolean): void => {
            if (covered) covered.inert = false;
            covered = value ? place.value?.closest<HTMLElement>('#app-root > *') ?? null : null;
            if (covered) covered.inert = true;
        };

        // The area moves to the app root and back; moving it would lose the focus and every scroll position
        watch(fullscreen, async (value) => {
            const focused = area.value?.contains(document.activeElement) ? document.activeElement as HTMLElement : null;
            const scrolled = [...area.value?.querySelectorAll('*') ?? []]
                .filter((element) => element.scrollTop || element.scrollLeft)
                .map((element) => ({ element, top: element.scrollTop, left: element.scrollLeft }));
            await nextTick();
            setTooltip(); // the button is no longer under the pointer
            setCovered(value);
            scrolled.forEach(({ element, top, left }) => element.scrollTo({ top, left, behavior: 'instant' }));
            focused?.focus({ preventScroll: true });
        });
        onMounted(() => { if (fullscreen.value) setCovered(true); });
        onBeforeUnmount(() => setCovered(false));

    // #endregion
</script>

<template>
    <div ref="place" class="wh-full min-w-0 min-h-0">
        <Teleport defer to="#app-root" :disabled="!fullscreen">
            <div ref="area" class="@container/page flex flex-col min-w-0 min-h-0"
                :class="[
                    // above the app's menu and header, below its dialogs and quick actions
                    fullscreen ? 'fixed inset-0 z-900 bg-light-radial dark:bg-dark-radial' : 'relative wh-full',
                ]" @pointermove="onPointerMove" @pointerleave="nearCorner = false">
                <!-- BUTTONS: in the corner, outside the part that scrolls; over expanded blocks only near the pointer or with
                     the focus, and always for fingers -->
                <div class="absolute top-2 right-2 z-20 flex gap-1 transition-300 focus-within:opacity-100 focus-within:pointer-events-auto
                    pointer-coarse:opacity-100 pointer-coarse:pointer-events-auto"
                    :class="filled && !nearCorner ? 'opacity-0 pointer-events-none' : 'opacity-60 hover:opacity-100'">
                    <ButtonsToggleButton v-if="!fullscreen" :model-value="expanded" stateless slim alt-animation
                        on-icon="tabler:arrows-minimize" off-icon="tabler:arrows-maximize" class="pointer-coarse:size-8!"
                        :label="expandLabel" v-tip="expandLabel" @toggle="toggle"/>
                    <ButtonsToggleButton v-if="!noFullscreen || fullscreen" :model-value="fullscreen" stateless slim alt-animation
                        on-icon="tabler:minimize" off-icon="tabler:maximize" class="pointer-coarse:size-8!"
                        :label="fullscreenLabel" v-tip="fullscreenLabel" @toggle="fullscreen = !fullscreen"/>
                </div>

                <!-- BLOCKS -->
                <div ref="content" class="flex grow w-full min-h-0 overflow-y-auto transition-500 motion-reduce:transition-none"
                    :class="[
                        // spacing (handles bring their own gap)
                        filled ? 'p-0 gap-0' : paddedClass,
                        { 'gap-0!' : resize },

                        // next to or below each other; sizes come from the handles, else from the blocks
                        stacked ? 'flex-col *:w-full!' : 'flex-row',
                        { '*:shrink-0' : stacked && !resize },
                        { '*:transition-none!' : sizes.dragging.value },

                        // expanded: one surface with hairlines (a handle is a line itself)
                        filled ? [
                            '*:rounded-none! *:shadow-none!',
                            '[&>:not([role=separator])+:not([role=separator])]:border-UI-text-dark/10 dark:[&>:not([role=separator])+:not([role=separator])]:border-UI-text-light/10',
                            stacked ? '[&>:not([role=separator])+:not([role=separator])]:border-t' : '[&>:not([role=separator])+:not([role=separator])]:border-l',
                        ] : '',
                    ]">
                    <slot :expanded="filled" :fullscreen="fullscreen" :stacked="stacked" :part="sizes.part" :handle="handle"/>
                </div>
            </div>
        </Teleport>
    </div>
</template>
