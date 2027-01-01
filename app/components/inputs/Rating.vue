<!-- @version 0.1.0 (InputsRating, work in progress, see utils/componentVersions.ts) -->
<script setup lang="ts">
    // A value on a scale up to a decimal max (5, 6.25, 1.5…), as stars or as bars that grow. One icon per started unit of max
    // (6.25 ⇒ 7 icons, the last a quarter wide); the value moves in steps (0.5: half icons). A click chooses (the chosen
    // value again takes it off), the pointer previews, arrow keys / Home / End move along (a slider). With clearable a "none"
    // button comes first. display: small and read-only, icons only (a list row). Colours: one token, or scale (green at the
    // start, orange in the middle, red at the end).
    import type { PropType } from 'vue';

    type RatingColor = 'primary' | 'secondary' | 'confirm' | 'warning' | 'error';

    const props = defineProps({
        name:        { type: String, default: 'rating', required: false },        // id of the slider (the label points to it)
        label:       { type: String, default: '', required: false },              // label text
        description: { type: String, default: '', required: false },              // helper text under the label
        max:         { type: Number, default: 5, required: false },               // the top of the scale, may be decimal
        step:        { type: Number, default: 0.5, required: false },             // 0.5: halves, 1: whole icons
        variant:     { type: String as PropType<'stars' | 'bars'>, default: 'stars', required: false }, // stars, or bars that grow
        color:       { type: String as PropType<RatingColor>, default: 'warning', required: false }, // the fill without scale
        scale:       { type: Boolean, default: false, required: false },          // the fill turns from green to red along the scale
        clearable:   { type: Boolean, default: false, required: false },          // a "none" button before the icons
        noneLabel:   { type: String, default: '', required: false },              // the text of no value (default: ui.rating.none)
        format:      { type: Function as PropType<(value: number) => string>, default: null, required: false }, // the text of a value
        slim:        { type: Boolean, default: false, required: false },          // compact size
        display:     { type: Boolean, default: false, required: false },          // small and read-only, icons only
        disabled:    { type: Boolean, default: false, required: false }, // dimmed and can't be changed
        readonly:    { type: Boolean, default: false, required: false }, // shows the value, can't be changed
    });
    const model = defineModel<number | null>({ default: null });

    const themeStore = useThemeStore();
    const { t } = useI18n();

    // the fill of one colour, as text (stars) and as background (bars)
    const TEXT_COLORS: Record<RatingColor, string> = {
        primary: 'text-UI-primary-light dark:text-UI-primary-dark', secondary: 'text-UI-secondary-light dark:text-UI-secondary-dark',
        confirm: 'text-UI-confirm-light dark:text-UI-confirm-dark', warning: 'text-UI-warning-light dark:text-UI-warning-dark',
        error: 'text-UI-error-light dark:text-UI-error-dark',
    };
    const BG_COLORS: Record<RatingColor, string> = {
        primary: 'bg-UI-primary-light dark:bg-UI-primary-dark', secondary: 'bg-UI-secondary-light dark:bg-UI-secondary-dark',
        confirm: 'bg-UI-confirm-light dark:bg-UI-confirm-dark', warning: 'bg-UI-warning-light dark:bg-UI-warning-dark',
        error: 'bg-UI-error-light dark:bg-UI-error-dark',
    };
    // bars: full height and width (rem) per size; the lowest bar is this share of the full height
    const BAR_SIZES = { display: { height: 0.875, width: 0.3125 }, slim: { height: 1.125, width: 0.4375 }, normal: { height: 1.75, width: 0.625 } };
    const BAR_LOWEST = 0.3;

    const hovered = ref<number | null>(null);

    const slots = computed(() => ratingSlots(props.max));
    const size = computed(() => props.display ? 'display' : props.slim ? 'slim' : 'normal');
    const interactive = computed(() => !props.display && !props.disabled && !props.readonly);
    // the pointed value previews itself, else the chosen one shows
    const shown = computed(() => hovered.value ?? model.value);
    const noneText = computed(() => props.noneLabel || t('ui.rating.none'));
    const shownText = computed(() => shown.value === null ? noneText.value : textOf(shown.value));

    // The text of a value: the caller's, else "2,5 od 5"
    function textOf(value: number): string {
        if (props.format) return props.format(value);
        const number = (amount: number) => amount.toLocaleString(intlLocale(), { maximumFractionDigits: 2 });
        return t('ui.rating.value', { value: number(value), max: number(props.max) });
    }

    // The value under the pointer on an icon: the part of the icon left of it, up to the next step
    function valueAt(event: PointerEvent | MouseEvent): number | null {
        const icon = (event.target as HTMLElement | null)?.closest<HTMLElement>('[data-rating-index]');
        if (!icon) return null;
        const index = Number(icon.dataset.ratingIndex);
        const box = icon.getBoundingClientRect();
        const share = box.width ? Math.min(Math.max((event.clientX - box.left) / box.width, 0), 1) : 1;
        return ratingSnap(index + share * (slots.value[index] ?? 1), props.max, props.step);
    }

    // Shows what a click would choose
    function preview(event: PointerEvent): void {
        if (interactive.value) hovered.value = valueAt(event);
    }

    // Chooses the value under the pointer; the chosen one again takes it off
    function choose(event: MouseEvent): void {
        if (!interactive.value) return;
        const value = valueAt(event);
        if (value === null) return;
        model.value = value === model.value && props.clearable ? null : value;
    }

    // Arrow keys move a step, Home goes to none (or the first step), End to max
    function onKeydown(event: KeyboardEvent): void {
        if (!interactive.value) return;
        const first = Math.min(props.step, props.max);
        const moves: Record<string, () => number | null> = {
            ArrowRight: () => ratingNext(model.value, 1, props.max, props.step, props.clearable),
            ArrowUp: () => ratingNext(model.value, 1, props.max, props.step, props.clearable),
            ArrowLeft: () => ratingNext(model.value, -1, props.max, props.step, props.clearable),
            ArrowDown: () => ratingNext(model.value, -1, props.max, props.step, props.clearable),
            Home: () => props.clearable ? null : first,
            End: () => props.max,
        };
        const move = moves[event.key];
        if (!move) return;
        event.preventDefault();
        model.value = move();
    }

    // The fill colour of icon index along the scale (style), when it colours by scale
    function scaleStyle(index: number, property: 'color' | 'backgroundColor'): Record<string, string> {
        if (!props.scale) return {};
        const position = slots.value.length > 1 ? index / (slots.value.length - 1) : 1;
        return { [property]: ratingScaleColor(position, themeStore.isDarkMode) };
    }

    // A bar's size: it grows along the scale; the last one may be narrower
    function barStyle(index: number): Record<string, string> {
        const { height, width } = BAR_SIZES[size.value];
        const share = BAR_LOWEST + (1 - BAR_LOWEST) * (index + 1) / slots.value.length;
        return { height: `${height * share}rem`, width: `${width * (slots.value[index] ?? 1)}rem` };
    }
</script>

<template>
    <!-- DISPLAY: the icons only, small and read-only -->
    <span v-if="display" role="img" class="inline-flex items-end" :class="variant === 'bars' ? 'gap-px' : 'gap-0'"
        :aria-label="shownText" v-tip="shownText">
        <template v-for="(fraction, index) in slots" :key="index">
            <span v-if="variant === 'bars'" class="relative overflow-hidden rounded-xs border border-UI-bg-dark/25 dark:border-UI-bg-light/25 bg-UI-bg-dark/10 dark:bg-UI-bg-light/10"
                :style="barStyle(index)">
                <span class="absolute inset-y-0 left-0" :class="scale ? '' : BG_COLORS[color]"
                    :style="{ width: `${ratingFill(model, index) / fraction * 100}%`, ...scaleStyle(index, 'backgroundColor') }"/>
            </span>
            <span v-else class="relative inline-block overflow-hidden text-sm leading-none" :style="{ width: `${fraction}em`, height: '1em' }">
                <Icon name="tabler:star" class="absolute left-0 top-0 text-UI-bg-dark/30 dark:text-UI-bg-light/30" aria-hidden="true"/>
                <span class="absolute inset-y-0 left-0 overflow-hidden" :style="{ width: `${ratingFill(model, index)}em` }">
                    <Icon name="tabler:star-filled" class="absolute left-0 top-0" :class="scale ? '' : TEXT_COLORS[color]" :style="scaleStyle(index, 'color')" aria-hidden="true"/>
                </span>
            </span>
        </template>
    </span>

    <!-- THE INPUT: none, the scale, the shown value's text (no field frame: it lines up with the fields beside it) -->
    <InputsHelpersInputWrapper v-else :input-id="name" :label="label" :description="description" :slim="slim">
        <template #input>
            <div class="flex items-center" :class="[slim ? 'h-7 gap-1.5' : 'h-12 gap-2.5', { 'opacity-25 cursor-not-allowed': disabled, 'opacity-50': readonly && !disabled }]">

                <!-- NONE: marked while there is no value -->
                <button v-if="clearable" type="button" :aria-pressed="model === null" :aria-label="noneText" v-tip="noneText"
                    :disabled="disabled || readonly" @click="model = null"
                    class="flex-center shrink-0 aspect-square rounded-md cursor-pointer outline-none transition-150 disabled:cursor-not-allowed
                        focus-visible:ring-2 focus-visible:ring-UI-primary-light dark:focus-visible:ring-UI-primary-dark"
                    :class="[
                        slim ? 'h-6 text-base' : 'h-9 text-xl',
                        // chosen: primary tint; else muted with a hover fill
                        model === null
                            ? 'bg-UI-primary-light/15 dark:bg-UI-primary-dark/15 text-UI-primary-light dark:text-UI-primary-dark'
                            : 'opacity-50 hover:opacity-100 hover:bg-UI-bg-dark/10 dark:hover:bg-UI-bg-light/10',
                    ]">
                    <Icon name="tabler:circle-off" aria-hidden="true"/>
                </button>

                <!-- THE SCALE (a slider: one stop in the tab order, arrow keys move it) -->
                <div :id="name" role="slider" :tabindex="interactive ? 0 : -1" :aria-label="label || t('ui.rating.label')"
                    :aria-valuemin="0" :aria-valuemax="max" :aria-valuenow="model ?? 0" :aria-valuetext="model === null ? noneText : textOf(model)"
                    :aria-disabled="disabled || undefined" :aria-readonly="readonly || undefined"
                    class="flex h-full items-end rounded-md outline-none focus-visible:ring-2 focus-visible:ring-UI-primary-light dark:focus-visible:ring-UI-primary-dark"
                    :class="[
                        variant === 'bars' ? (slim ? 'gap-1 py-1.5 px-0.5' : 'gap-1.5 py-2.5 px-1') : (slim ? 'items-center gap-0.5 px-0.5' : 'items-center gap-1 px-1'),
                        { 'cursor-pointer': interactive },
                    ]"
                    @keydown="onKeydown" @pointermove="preview" @pointerleave="hovered = null" @click="choose">
                    <template v-for="(fraction, index) in slots" :key="index">
                        <span v-if="variant === 'bars'" :data-rating-index="index"
                            class="relative overflow-hidden rounded-xs border border-UI-bg-dark/25 dark:border-UI-bg-light/25 bg-UI-bg-dark/10 dark:bg-UI-bg-light/10"
                            :style="barStyle(index)">
                            <span class="absolute inset-y-0 left-0 transition-[width] duration-150 motion-reduce:transition-none" :class="scale ? '' : BG_COLORS[color]"
                                :style="{ width: `${ratingFill(shown, index) / fraction * 100}%`, ...scaleStyle(index, 'backgroundColor') }"/>
                        </span>
                        <span v-else :data-rating-index="index" class="relative inline-block overflow-hidden leading-none" :class="slim ? 'text-xl' : 'text-3xl'"
                            :style="{ width: `${fraction}em`, height: '1em' }">
                            <Icon name="tabler:star" class="absolute left-0 top-0 text-UI-bg-dark/30 dark:text-UI-bg-light/30" aria-hidden="true"/>
                            <span class="absolute inset-y-0 left-0 overflow-hidden transition-[width] duration-150 motion-reduce:transition-none" :style="{ width: `${ratingFill(shown, index)}em` }">
                                <Icon name="tabler:star-filled" class="absolute left-0 top-0" :class="scale ? '' : TEXT_COLORS[color]" :style="scaleStyle(index, 'color')" aria-hidden="true"/>
                            </span>
                        </span>
                    </template>
                </div>

                <span class="min-w-0 truncate" :class="shown === null ? 'opacity-50' : 'font-medium'" aria-hidden="true">{{ shownText }}</span>
            </div>
        </template>
    </InputsHelpersInputWrapper>
</template>
