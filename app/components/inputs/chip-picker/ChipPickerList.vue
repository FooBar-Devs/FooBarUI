<!-- @version-of InputsChipPicker (versioned with its parent, see utils/componentVersions.ts) -->
<script setup lang="ts">
    // The list of InputsChipPicker: floats under its field (above it when there is more room), follows it while the page
    // scrolls or the field grows. The focus stays in the field, so the active row is only marked (aria-activedescendant)
    const props = defineProps({
        anchor:  { type: Object as PropType<HTMLElement | null>, default: null, required: false },  // the field
        listId:  { type: String, required: true },                                                  // id of the listbox; rows are `${listId}-${index}`
        label:   { type: String, default: '', required: false },                                    // aria-label of the listbox
        options: { type: Array as PropType<ChipOption[]>, default: () => [], required: false },     // the rows, groups together
        active:  { type: Number, default: -1, required: false },                                    // index of the marked row (the one after the options: create)
        create:  { type: String, default: '', required: false },                                    // the text the last row would create ('' = no such row)
        icon:    { type: String, default: '', required: false },                                    // icon of options without their own
        message: { type: String, default: '', required: false },                                    // instead of rows: nothing found, everything added
        more:    { type: Number, default: 0, required: false },                                     // how many more match than are listed
        loading: { type: Boolean, default: false, required: false },                                // options are being fetched
        slim:    { type: Boolean, default: false, required: false },                                // compact size
    });
    const emit = defineEmits<{
        (e: 'choose', option: ChipOption): void;
        (e: 'create'): void;
        (e: 'point', index: number): void; // the pointer moved onto a row
    }>();

    const themeStore = useThemeStore();

    const GAP = 6;            // px between the field and the list
    const MAX_HEIGHT = 288;
    const MIN_WIDTH = 224;

    const ICON_COLORS: Record<ChipColor, string> = {
        primary:   'text-UI-primary-light dark:text-UI-primary-dark',
        secondary: 'text-UI-secondary-light dark:text-UI-secondary-dark',
        confirm:   'text-UI-confirm-light dark:text-UI-confirm-dark',
        warning:   'text-UI-warning-light dark:text-UI-warning-dark',
        error:     'text-UI-error-light dark:text-UI-error-dark',
        neutral:   'opacity-60',
    };

    const list = useTemplateRef<HTMLElement>('list');
    const place = ref<Record<string, string>>({});
    let frame: number | null = null;

    // Puts the list under the field, or above it when it does not fit under and there is more room there
    const updatePlace = () => {
        if (!props.anchor) return;
        const box = props.anchor.getBoundingClientRect();
        const below = window.innerHeight - box.bottom - GAP * 2, above = box.top - GAP * 2;
        const isBelow = below >= Math.min(MAX_HEIGHT, list.value?.scrollHeight ?? 0) || below >= above;
        const width = Math.min(Math.max(box.width, MIN_WIDTH), window.innerWidth - GAP * 2);
        place.value = {
            left: `${Math.max(GAP, Math.min(box.left, window.innerWidth - width - GAP))}px`,
            width: `${width}px`,
            maxHeight: `${Math.max(Math.min(MAX_HEIGHT, isBelow ? below : above), 64)}px`,
            ...(isBelow ? { top: `${box.bottom + GAP}px` } : { bottom: `${window.innerHeight - box.top + GAP}px` }),
        };
    };

    // At most one measurement per frame
    const schedulePlace = () => {
        frame ??= requestAnimationFrame(() => {
            frame = null;
            updatePlace();
        });
    };
    useResizeObserver(() => props.anchor, schedulePlace);
    useEventListener(window, 'resize', schedulePlace);
    useEventListener(window, 'scroll', schedulePlace, { capture: true, passive: true });
    watch(() => [props.options, props.message, props.loading], () => void nextTick(schedulePlace));

    // The marked row stays in view
    watch(() => props.active, async (index) => {
        await nextTick();
        list.value?.querySelector(`[data-row="${index}"]`)?.scrollIntoView({ block: 'nearest' });
    });

    onMounted(updatePlace);
    onBeforeUnmount(() => { if (frame !== null) cancelAnimationFrame(frame); });

    const rowClass = (index: number) => [
        props.slim ? 'px-2 py-1 text-xs' : 'px-3 py-2 text-sm',
        index === props.active ? 'bg-UI-primary-light/15 dark:bg-UI-primary-dark/20' : '',
    ];
</script>

<template>
    <Teleport to="body">
        <!-- mousedown.prevent keeps the focus (and the keyboard) in the field -->
        <div ref="list" class="fixed z-10 overflow-y-auto overscroll-contain rounded-md p-1 drop-shadow-lg backdrop-blur-md scrollbar-size-1.25
                ring-1 ring-UI-text-dark/10 dark:ring-UI-text-light/10 bg-UI-bg-light/90 dark:bg-UI-bg-dark/90 text-UI-text-dark dark:text-UI-text-light"
            :class="{ dark: themeStore.isDarkMode }" :style="place" @mousedown.prevent>

            <ul :id="listId" role="listbox" aria-multiselectable="true" :aria-label="label || undefined" :aria-busy="loading || undefined">
                <template v-for="(option, index) in options" :key="option.id">
                    <!-- GROUP -->
                    <li v-if="option.group && option.group !== options[index - 1]?.group" role="presentation"
                        class="px-2 pt-2 pb-1 text-2xs font-semibold uppercase tracking-ultrawide opacity-60">{{ option.group }}</li>

                    <!-- OPTION -->
                    <li :id="`${listId}-${index}`" :data-row="index" role="option" aria-selected="false" :aria-disabled="option.disabled || undefined"
                        class="flex items-center gap-2 rounded-md transition-colors duration-150"
                        :class="[rowClass(index), option.disabled ? 'opacity-40 cursor-not-allowed' : 'cursor-pointer']"
                        @pointermove="index !== active && emit('point', index)" @click="!option.disabled && emit('choose', option)">
                        <slot name="option" :option="option">
                            <Icon v-if="option.icon || icon" :name="option.icon || icon" aria-hidden="true" class="shrink-0"
                                :class="[slim ? 'text-base' : 'text-lg', ICON_COLORS[option.color ?? 'neutral']]"/>
                            <span class="flex flex-col min-w-0">
                                <span class="truncate">{{ option.label }}</span>
                                <span v-if="option.description" class="truncate opacity-60" :class="slim ? 'text-2xs' : 'text-xs'">{{ option.description }}</span>
                            </span>
                        </slot>
                    </li>
                </template>

                <!-- CREATE -->
                <li v-if="create" :id="`${listId}-${options.length}`" :data-row="options.length" role="option" aria-selected="false"
                    class="flex items-center gap-2 rounded-md cursor-pointer transition-colors duration-150" :class="rowClass(options.length)"
                    @pointermove="active !== options.length && emit('point', options.length)" @click="emit('create')">
                    <Icon name="tabler:plus" aria-hidden="true" class="shrink-0 text-UI-primary-light dark:text-UI-primary-dark" :class="slim ? 'text-base' : 'text-lg'"/>
                    <span class="truncate">{{ $t('ui.chipPicker.create', { name: create }) }}</span>
                </li>
            </ul>

            <!-- LOADING, NOTHING, MORE -->
            <p v-if="loading || message" role="status" class="flex items-center gap-2 opacity-60" :class="slim ? 'px-2 py-1 text-xs' : 'px-3 py-2 text-sm'">
                <Icon v-if="loading" name="tabler:loader-2" aria-hidden="true" class="animate-spin motion-reduce:animate-none"/>
                {{ loading ? $t('ui.chipPicker.loading') : message }}
            </p>
            <p v-if="more" class="px-2 py-1 text-2xs opacity-60">{{ $t('ui.chipPicker.more', { n: more }) }}</p>
        </div>
    </Teleport>
</template>
