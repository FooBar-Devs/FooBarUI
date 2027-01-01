<!-- @version-of InputsRating (versioned with its parent, see utils/componentVersions.ts) -->
<script setup lang="ts">
    // Draws the scale of InputsRating with the value on it: stars (or another icon), bars, a line, numbers or faces. Used by
    // the input and by its small read-only display; what happens on it (pointer, keyboard, role) is the parent's
    const props = defineProps({
        value:        { type: Number as PropType<number | null>, default: null, required: false },       // the shown value
        slots:        { type: Array as PropType<number[]>, default: () => [], required: false },         // how much of each item exists (ratingSlots)
        variant:      { type: String as PropType<RatingVariant>, default: 'stars', required: false },    // look of the items
        size:         { type: String as PropType<RatingSize>, default: 'normal', required: false },      // display: small, for a list row
        icon:         { type: String, default: 'tabler:star', required: false },                         // empty item of the stars look
        iconFilled:   { type: String, default: 'tabler:star-filled', required: false },                  // filled item of the stars look
        color:        { type: String as PropType<RatingColor>, default: 'warning', required: false },    // the fill without scale
        scale:        { type: Boolean, default: false, required: false },                                // green to red along the scale
        scaleReverse: { type: Boolean, default: false, required: false },                                // red to green instead
        scaleWhole:   { type: Boolean, default: false, required: false },                                // the whole fill in the colour of the value
        error:        { type: Boolean, default: false, required: false },                                // empty items in the error colour
    });

    const themeStore = useThemeStore();

    // the fill colour; every look draws with the current text colour
    const COLORS: Record<RatingColor, string> = {
        primary:   'text-UI-primary-light dark:text-UI-primary-dark',
        secondary: 'text-UI-secondary-light dark:text-UI-secondary-dark',
        confirm:   'text-UI-confirm-light dark:text-UI-confirm-dark',
        warning:   'text-UI-warning-light dark:text-UI-warning-dark',
        error:     'text-UI-error-light dark:text-UI-error-dark',
    };
    // sizes in rem: bars (full height, width), and the line (height, width of one part, and of the whole at most)
    const BAR_SIZES = { display: [0.875, 0.3125], slim: [1.125, 0.4375], normal: [1.75, 0.625] } as const;
    const LINE_SIZES = { display: [0.375, 0.75, 5], slim: [0.5, 1.5, 10], normal: [0.75, 2.25, 15] } as const;
    const ICON_SIZES = { display: 'text-sm', slim: 'text-xl', normal: 'text-3xl' } as const;
    const BOX_SIZES = { display: 'h-4 min-w-4 px-1 rounded-sm text-2xs', slim: 'h-6 min-w-6 px-1 rounded-md text-xs', normal: 'h-9 min-w-9 px-2 rounded-md text-sm' } as const;
    const GAPS: Record<RatingVariant, Record<RatingSize, string>> = {
        stars:   { display: 'gap-0',   slim: 'gap-0.5', normal: 'gap-1' },
        bars:    { display: 'gap-px',  slim: 'gap-1',   normal: 'gap-1.5' },
        line:    { display: 'gap-px',  slim: 'gap-0.5', normal: 'gap-1' },
        numbers: { display: 'gap-0.5', slim: 'gap-1',   normal: 'gap-1.5' },
        faces:   { display: 'gap-0.5', slim: 'gap-1',   normal: 'gap-1.5' },
    };
    // the lowest bar is this share of the full height
    const BAR_LOWEST = 0.3;

    // the last item with a fill (-1: none)
    const last = computed(() => props.value === null ? -1 : Math.min(Math.ceil(props.value - 1e-9), props.slots.length) - 1);

    // The small display of numbers and faces is one item, the chosen one; the others show the whole scale
    const items = computed(() => {
        const all = props.slots.map((fraction, index) => ({ fraction, index, fill: ratingFill(props.value, index) / fraction }));
        if (props.size !== 'display' || !ratingIsWhole(props.variant)) return all;
        return all.length ? [all[Math.max(props.value === null ? 0 : Math.round(props.value) - 1, 0)] ?? all.at(-1)!] : [];
    });
    const shortNumber = computed(() => props.value === null ? '–' : props.value.toLocaleString(intlLocale(), { maximumFractionDigits: 1 }));

    // The face of an item: five faces spread over the scale
    function faceOf(index: number): { icon: string; filled: string } {
        const position = props.slots.length > 1 ? index / (props.slots.length - 1) : 1;
        return RATING_FACES[Math.round(position * (RATING_FACES.length - 1))]!;
    }

    // The fill colour of an item along the scale: its own, or the one of the value
    function colorStyle(index: number): { color?: string } {
        if (!props.scale) return {};
        const at = props.scaleWhole && last.value >= 0 ? last.value : index;
        const position = props.slots.length > 1 ? at / (props.slots.length - 1) : 1;
        return { color: ratingScaleColor(props.scaleReverse ? 1 - position : position, themeStore.isDarkMode) };
    }

    // The size of an item that is not as big as its icon: a growing bar, or a part of the line. The last may be narrower
    function sizeStyle(index: number, fraction: number): Record<string, string | number> {
        if (props.variant === 'line') return { flex: `${fraction} 1 0`, height: `${LINE_SIZES[props.size][0]}rem` };
        const [height, width] = BAR_SIZES[props.size];
        return { height: `${height * (BAR_LOWEST + (1 - BAR_LOWEST) * (index + 1) / props.slots.length)}rem`, width: `${width * fraction}rem` };
    }
    const lineStyle = computed(() => {
        const [, part, most] = LINE_SIZES[props.size];
        return props.variant === 'line' ? { width: `${Math.min(props.slots.length * part, most)}rem` } : {};
    });
</script>

<template>
    <span class="inline-flex max-w-full"
        :class="[
            GAPS[variant][size],
            // bars stand on one line, the others are centred; icons and boxes go onto more rows when there is no room
            variant === 'bars' ? 'items-end' : 'items-center',
            { 'flex-wrap': variant !== 'bars' && variant !== 'line' },
        ]" :style="lineStyle">
        <template v-for="{ index, fraction, fill } in items" :key="index">

            <!-- BAR, PART OF THE LINE -->
            <span v-if="variant === 'bars' || variant === 'line'" :data-rating-index="index"
                class="relative shrink-0 overflow-hidden border bg-UI-bg-dark/10 dark:bg-UI-bg-light/10"
                :class="[
                    variant === 'bars' ? 'rounded-xs' : 'rounded-full',
                    error ? 'border-UI-error-light dark:border-UI-error-dark' : 'border-UI-bg-dark/25 dark:border-UI-bg-light/25',
                ]" :style="sizeStyle(index, fraction)">
                <span class="absolute inset-y-0 left-0 bg-current transition-[width] duration-150 motion-reduce:transition-none"
                    :class="scale ? '' : COLORS[color]" :style="{ width: `${fill * 100}%`, ...colorStyle(index) }"/>
            </span>

            <!-- NUMBER: filled up to the value -->
            <span v-else-if="variant === 'numbers'" :data-rating-index="index"
                class="relative flex-center shrink-0 overflow-hidden font-semibold leading-none tabular-nums" :class="BOX_SIZES[size]">
                <span class="absolute inset-0 transition-150 motion-reduce:transition-none"
                    :class="[
                        fill > 0 ? 'bg-current' : error ? 'bg-UI-error-light/15 dark:bg-UI-error-dark/15' : 'bg-UI-bg-dark/10 dark:bg-UI-bg-light/10',
                        scale ? '' : COLORS[color],
                    ]" :style="colorStyle(index)"/>
                <span class="rating-number relative" :class="fill > 0 ? 'text-UI-text-light dark:text-UI-text-dark' : 'opacity-70'">{{ size === 'display' ? shortNumber : index + 1 }}</span>
            </span>

            <!-- FACE: only the chosen one is filled -->
            <span v-else-if="variant === 'faces'" :data-rating-index="index" class="flex shrink-0 leading-none" :class="[
                    ICON_SIZES[size],
                    index === last ? (scale ? '' : COLORS[color]) : error ? 'text-UI-error-light dark:text-UI-error-dark' : 'opacity-40',
                ]" :style="index === last ? colorStyle(index) : {}">
                <Icon :name="index === last ? faceOf(index).filled : faceOf(index).icon" aria-hidden="true"/>
            </span>

            <!-- ICON: the filled one lies over the empty one, as wide as the fill -->
            <span v-else :data-rating-index="index" class="relative shrink-0 overflow-hidden leading-none" :class="ICON_SIZES[size]"
                :style="{ width: `${fraction}em`, height: '1em' }">
                <Icon :name="icon" aria-hidden="true" class="absolute left-0 top-0"
                    :class="error ? 'text-UI-error-light dark:text-UI-error-dark' : 'text-UI-bg-dark/30 dark:text-UI-bg-light/30'"/>
                <span class="absolute inset-y-0 left-0 overflow-hidden transition-[width] duration-150 motion-reduce:transition-none"
                    :class="scale ? '' : COLORS[color]" :style="{ width: `${fill * fraction}em`, ...colorStyle(index) }">
                    <Icon :name="iconFilled" aria-hidden="true" class="absolute left-0 top-0"/>
                </span>
            </span>
        </template>
    </span>
</template>

<style scoped>
    /* the box is cut to the height of the digits, so they are in the middle in every font */
    .rating-number { text-box: trim-both cap alphabetic; }
</style>
