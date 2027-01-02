<!-- @version 1.0.0 (ContainersTextSearch, see utils/componentVersions.ts) -->
<script setup lang="ts">
    import type { PropType } from 'vue';

    // An area whose text can be searched: Ctrl+F in it opens a bar that marks the matches and goes from one to the next, and
    // lines at the scrollbar show where they are. With page it is for the content of a whole page (useTextSearch does the work).
    const props = defineProps({
        // area
        label:       { type: String,  default: '',       required: false }, // what the area holds, for screen readers
        page:        { type: Boolean, default: false,    required: false }, // for a whole page: the area does not scroll itself, Ctrl+F works anywhere, the bar is at the top of the window

        // search
        options:     { type: Object as PropType<FindTextOptions>, default: () => ({}), required: false }, // matchCase, wholeWord and regex (where the switches begin), accents, words, limit
        wrap:        { type: Boolean, default: false,    required: false }, // only for content Vue does not change (v-html): older browsers get <mark> elements

        // look
        placeholder: { type: String,  default: '',       required: false }, // of the field (default: "Search in the text", translated)
        button:      { type: Boolean, default: false,    required: false }, // a button that opens the bar while it is closed
        hideOptions: { type: Boolean, default: false,    required: false }, // no switches for case, whole words and expressions
        hideLines:   { type: Boolean, default: false,    required: false }, // no lines at the scrollbar

        // behaviour
        shortcut:    { type: String,  default: 'Ctrl+F', required: false }, // opens the bar; pressed again in the field it is left to the browser ('' = none)
    });

    const open = defineModel<boolean>('open', { default: false });
    const query = defineModel<string>('query', { default: '' });

    const { t } = useI18n();
    const fieldId = useId();

    const SELECTION_MAX = 100;  // longer selected text is not taken over as the query
    const LINE_GAP = 4;         // px: matches closer than this share a line

    type Line = { top: number; index: number };

    const root = ref<HTMLElement | null>(null); // the area with the bar and the lines over it
    const area = ref<HTMLElement | null>(null); // what is searched
    const bar = ref<HTMLElement | null>(null);

    // #region SEARCH
        // the switches: they begin as options say, then the user changes them
        const matchCase = ref(!!props.options.matchCase);
        const wholeWord = ref(!!props.options.wholeWord);
        const regex = ref(!!props.options.regex);

        const { count, current, limited, invalid, ranges, next, previous, show, refresh } = useTextSearch(area, () => ({
            ...props.options,
            matchCase: matchCase.value,
            wholeWord: wholeWord.value,
            regex: regex.value,
            wrap: props.wrap,
            active: open.value,
        }), query);

        // the switches as buttons
        const switches = computed(() => [
            { id: 'matchCase', icon: 'tabler:letter-case', label: t('ui.textSearch.matchCase'), value: matchCase },
            { id: 'wholeWord', icon: 'tabler:abc',         label: t('ui.textSearch.wholeWord'), value: wholeWord },
            { id: 'regex',     icon: 'tabler:regex',       label: t('ui.textSearch.regex'),     value: regex },
        ]);

        // what screen readers hear
        const status = computed(() => {
            if (!open.value || !query.value.trim()) return '';
            if (invalid.value) return t('ui.textSearch.invalid');
            if (!count.value) return t('ui.textSearch.none');
            return t('ui.textSearch.position', { current: current.value + 1, count: count.value });
        });
    // #endregion

    // #region BAR
        let returnFocus: HTMLElement | null = null; // gets the focus when the bar closes

        // The text that is selected in the area, when it fits into the field
        const selectedText = (): string => {
            const selection = window.getSelection();
            if (!selection?.anchorNode || !area.value?.contains(selection.anchorNode)) return '';
            const text = selection.toString().trim();
            return text.length <= SELECTION_MAX && !text.includes('\n') ? text : '';
        };

        // Opens the bar, with the selected text in it, or goes back to its field
        const openBar = async (): Promise<void> => {
            const selected = selectedText();
            if (selected && !regex.value) query.value = selected;
            if (!open.value) returnFocus = document.activeElement as HTMLElement | null;
            open.value = true;
            await nextTick();
            bar.value?.querySelector('input')?.select();
        };

        // Closes the bar; the focus goes back to where it was
        const close = (): void => {
            if (!open.value) return;
            const hadFocus = bar.value?.contains(document.activeElement);
            const target = returnFocus?.isConnected && returnFocus !== document.body ? returnFocus : area.value;
            open.value = false;
            if (hadFocus) target?.focus({ preventScroll: true });
            returnFocus = null;
        };

        // The shortcut opens the bar; in the field of the open one it is left to the browser, which opens its own search
        const onShortcut = (event: KeyboardEvent): void => {
            if (!props.shortcut || event.defaultPrevented || !shortcutMatches(event, props.shortcut)) return;
            const target = event.target as Element | null;
            if (bar.value?.contains(target)) return;

            // on a page: not from a dialog over it
            if (props.page && target?.closest('[role="dialog"], [role="alertdialog"]') && !area.value?.contains(target)) return;

            event.preventDefault();
            void openBar();
        };

        // Enter and the arrows go through the matches (Escape is on the whole bar)
        const onKeydown = (event: KeyboardEvent): void => {
            if (event.key === 'Enter') (event.shiftKey ? previous : next)();
            else if (event.key === 'ArrowDown') next();
            else if (event.key === 'ArrowUp') previous();
            else return;
            event.preventDefault();
        };

        useEventListener(() => props.page ? window : root.value, 'keydown', (event) => onShortcut(event as KeyboardEvent));
    // #endregion

    // #region LINES AT THE SCROLLBAR
        const lines = shallowRef<Line[]>([]);                   // one for each match, or for several that are close
        const currentLine = ref(0);                             // the current match, px from the top of the strip
        const scroller = shallowRef<HTMLElement | null>(null);  // what scrolls the matches
        const strip = ref({ top: 0, left: 0, height: 0 });      // where the lines stand: along the right edge of the scroller

        let frame = 0; // the planned measuring

        // Finds what scrolls the matches up and down: the outermost one in the area, on a page the nearest around it
        const findScroller = (range: Range): HTMLElement | null => {
            const all = scrollersOf(range.startContainer).filter((element) => element.scrollHeight > element.clientHeight);
            const inside = all.filter((element) => area.value?.contains(element));
            return inside.at(-1) ?? (props.page ? all[0] : undefined) ?? null;
        };

        // Measures where the matches are along the whole height
        const measureLines = (): void => {
            const found = ranges.value;
            scroller.value = !props.hideLines && found.length ? findScroller(found[0]!) : null;
            if (!scroller.value || !root.value) {
                lines.value = [];
                return;
            }

            // the strip: in the window on a page, otherwise in the root
            const element = scroller.value;
            const box = scrollerBox(element);
            const origin = props.page ? { top: 0, left: 0 } : root.value.getBoundingClientRect();
            strip.value = {
                top: box.top - origin.top,
                left: box.left - origin.left + element.clientWidth,
                height: element.clientHeight,
            };

            // the lines: the height of the content scaled to the height of the strip
            const scale = element.clientHeight / element.scrollHeight;
            const measured: Line[] = [];
            found.forEach((range, index) => {
                const top = (range.getBoundingClientRect().top - box.top + element.scrollTop) * scale;
                if (index === current.value) currentLine.value = top;
                if (!measured.length || Math.abs(top - measured.at(-1)!.top) >= LINE_GAP) measured.push({ top, index });
            });
            lines.value = measured;
        };

        // Measures in the next frame, once for several changes
        const scheduleLines = (): void => {
            cancelAnimationFrame(frame);
            frame = requestAnimationFrame(measureLines);
        };

        watch([ranges, current, () => props.hideLines], scheduleLines);
        useResizeObserver([area, scroller], scheduleLines);
        useEventListener('resize', scheduleLines);
        onBeforeUnmount(() => cancelAnimationFrame(frame));
    // #endregion

    defineExpose({ open: openBar, close, next, previous, refresh, count, current });
</script>

<template>
    <div ref="root"
        :class="[
            // on a page only a wrapper; otherwise the bar and the lines stand on it
            { 'relative flex flex-col min-h-0': !page },
        ]">

        <!-- AREA -->
        <div ref="area" :tabindex="page ? undefined : 0" :role="label ? 'region' : undefined" :aria-label="label || undefined"
            :class="[
                // scrolls itself and takes the focus, so Ctrl+F works in it
                page ? '' : `grow min-h-0 overflow-auto rounded-[inherit] outline-none
                    focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-UI-primary-light dark:focus-visible:ring-UI-primary-dark`,
            ]">
            <slot/>
        </div>

        <Teleport to="#app-root" :disabled="!page">
            <!-- OPEN BUTTON -->
            <ButtonsButton v-if="button && !open" v-tip="$t('ui.textSearch.search')" slim icon outline color="neutral"
                class="top-2 right-4"
                :class="[
                    // in the window or in the area
                    page ? 'fixed! z-4000' : 'absolute! z-20',
                ]"
                :aria-label="$t('ui.textSearch.search')" @click="openBar">
                <Icon name="tabler:search" class="text-base" aria-hidden="true"/>
            </ButtonsButton>

            <!-- BAR -->
            <Transition name="blur-fade">
                <div v-if="open" ref="bar" role="search"
                    class="isolate flex flex-wrap items-center gap-1 p-1.5 overflow-hidden rounded-lg
                        text-xs text-UI-text-dark dark:text-UI-text-light
                        bg-UI-bg-light/95 dark:bg-UI-bg-dark/95 shadow-dark dark:shadow-light"
                    :class="[
                        // in the middle of the window or in the corner of the area
                        page
                            ? 'fixed top-4 left-1/2 -translate-x-1/2 z-4000 max-w-[calc(100vw-2rem)]'
                            : 'absolute top-2 right-4 z-20 max-w-[calc(100%-2rem)]',
                    ]"
                    @keydown.esc.stop.prevent="close">
                    <ContainersBGEffect/>

                    <!-- field -->
                    <InputsText :model-value="query" slim clearable icon="tabler:search" class="w-48 min-w-0"
                        :name="`${fieldId}-query`" :maxlength="-1" autocomplete="off" spellcheck="false"
                        :placeholder="placeholder || $t('ui.textSearch.search')"
                        :aria-label="placeholder || $t('ui.textSearch.search')" :aria-invalid="invalid"
                        @update:model-value="query = String($event)" @keydown="onKeydown"/>

                    <!-- switches -->
                    <template v-if="!hideOptions">
                        <ButtonsButton v-for="item in switches" :key="item.id" v-tip="item.label" slim icon
                            :outline="!item.value.value" :color="item.value.value ? 'primary' : 'neutral'"
                            :aria-label="item.label" :aria-pressed="item.value.value" @click="item.value.value = !item.value.value">
                            <Icon :name="item.icon" class="text-base" aria-hidden="true"/>
                        </ButtonsButton>
                    </template>

                    <!-- which match of how many, or what is wrong -->
                    <span aria-hidden="true" class="min-w-14 px-1 text-center whitespace-nowrap tabular-nums"
                        :class="[
                            // nothing found, or a wrong expression
                            invalid || (query.trim() && !count) ? 'text-UI-error-light dark:text-UI-error-dark' : 'opacity-70',
                        ]">
                        {{ invalid ? $t('ui.textSearch.invalid') : `${current + 1} / ${count}${limited ? '+' : ''}` }}
                    </span>
                    <span role="status" class="sr-only">{{ status }}</span>

                    <!-- previous, next, close -->
                    <ButtonsButton v-tip="$t('ui.textSearch.previous')" slim icon color="neutral"
                        :disabled="!count" :aria-label="$t('ui.textSearch.previous')" @click="previous">
                        <Icon name="tabler:chevron-up" class="text-base" aria-hidden="true"/>
                    </ButtonsButton>
                    <ButtonsButton v-tip="$t('ui.textSearch.next')" slim icon color="neutral"
                        :disabled="!count" :aria-label="$t('ui.textSearch.next')" @click="next">
                        <Icon name="tabler:chevron-down" class="text-base" aria-hidden="true"/>
                    </ButtonsButton>
                    <ButtonsButton v-tip="$t('ui.textSearch.close')" slim icon color="neutral"
                        :aria-label="$t('ui.textSearch.close')" @click="close">
                        <Icon name="tabler:x" class="text-base" aria-hidden="true"/>
                    </ButtonsButton>
                </div>
            </Transition>

            <!-- LINES: where the matches are; for the pointer only, as the keyboard has the bar -->
            <div v-if="open && lines.length" aria-hidden="true" class="w-2 -translate-x-full pointer-events-none"
                :class="[
                    // in the window or in the area
                    page ? 'fixed z-4000' : 'absolute z-10',
                ]"
                :style="{ top: `${strip.top}px`, left: `${strip.left}px`, height: `${strip.height}px` }">

                <!-- matches: a larger area to press, with the line in it -->
                <button v-for="line in lines" :key="line.index" type="button" tabindex="-1"
                    class="absolute inset-x-0 flex items-center h-1.5 -translate-y-1/2 cursor-pointer pointer-events-auto"
                    :style="{ top: `${line.top}px` }" @click="show(line.index)">
                    <span class="w-full h-0.5 bg-UI-warning-light dark:bg-UI-warning-dark"/>
                </button>

                <!-- the current match -->
                <span class="absolute inset-x-0 h-1 -translate-y-1/2 bg-UI-primary-light dark:bg-UI-primary-dark"
                    :style="{ top: `${currentLine}px` }"/>
            </div>
        </Teleport>
    </div>
</template>
