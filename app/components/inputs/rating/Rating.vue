<!-- @version 1.0.0 (InputsRating, see utils/componentVersions.ts) -->
<script setup lang="ts">
    // A value on a scale up to a decimal max (5, 6.25, 1.5…), as stars or another icon, bars, a line, numbers or faces. A click
    // or a drag chooses, the pointer previews, arrow keys / Home / End move along (a slider). With clearable the chosen value
    // again, the x, Delete or Backspace takes it off. display: small and read-only, for a list row (not a form field)
    import { inputBaseProps } from '../../../utils/inputs/props';

    // attributes (aria-*, data-*, ...) go to the slider; class/style stay on the root
    defineOptions({ inheritAttrs: false });

    const props = defineProps({
        // disabled, readonly, required, label, description, hint, hintAbsolute, errorAbsolute, messagesAbsolute, errorPosition, errorStyle, slim
        ...inputBaseProps,

        // value
        modelValue:   { type: Number as PropType<number | null>, default: null, required: false },                // the value; null is no value
        name:         { type: String,  default: '',    required: false },                                         // field name/id (also used for form + validation)
        max:          { type: Number,  default: 5,     required: false },                                         // the top of the scale, may be decimal (numbers and faces: whole)
        step:         { type: Number,  default: 0.5,   required: false },                                         // 0.5: halves, 1: whole items (numbers and faces: always whole)
        clearable:    { type: Boolean, default: false, required: false },                                         // the value can be taken off: an x before the scale, or the chosen value again

        // look
        variant:      { type: String as PropType<RatingVariant>, default: 'stars', required: false },             // stars (or icon), bars that grow, a line, numbers or faces
        icon:         { type: String,  default: '',    required: false },                                         // stars: another icon (tabler:heart)
        iconFilled:   { type: String,  default: '',    required: false },                                         // stars: its filled look (default: icon in the fill colour)
        display:      { type: Boolean, default: false, required: false },                                         // small and read-only, not a form field

        // colour
        color:        { type: String as PropType<RatingColor>, default: 'warning', required: false },             // the fill without scale
        scale:        { type: Boolean, default: false, required: false },                                         // the fill goes from green to red along the scale
        scaleReverse: { type: Boolean, default: false, required: false },                                         // scale: from red to green (more is better)
        scaleWhole:   { type: Boolean, default: false, required: false },                                         // scale: everything filled takes the colour of the value

        // text
        labels:       { type: Array as PropType<string[]>, default: () => [], required: false },                  // names of the values, from the lowest: spread over the whole scale, whatever max and step are
        format:       { type: Function as PropType<(value: number) => string>, default: null, required: false },  // the text of a value (wins over labels)
        noneLabel:    { type: String,  default: '',    required: false },                                         // the text of no value (default: "No rating", translated)
        hideValue:    { type: Boolean, default: false, required: false },                                         // no text beside the scale (screen readers still get it)
        count:        { type: Number as PropType<number | null>, default: null, required: false },                // display: how many ratings the average is from, "4.3 (128)"
    });

    const emit = defineEmits<{ (e: 'update:modelValue', value: number | null): void; }>();

    // split fallthrough attributes between the root and the slider
    const attrs = useAttrs();
    const rootAttrs = computed(() => ({ class: attrs.class, style: attrs.style }));
    const sliderAttrs = computed(() => {
        const { class: _class, style: _style, ...rest } = attrs;
        return rest;
    });
    const slots = useSlots();
    const { t } = useI18n();

    // A display is no form field: a list may have hundreds of them (so display is not meant to change later)
    const name = props.display ? computed(() => props.name) : useFieldName(() => props.name, 'InputsRating');
    const field = props.display ? null : useField<number | null>(name, undefined, { initialValue: props.modelValue });
    const value = computed(() => (field ? field.value.value : props.modelValue) ?? null);
    const errorMessage = computed(() => field?.errorMessage.value ?? '');

    // how far the pointer may move in a click (more is a drag)
    const CLICK_DISTANCE = 4;
    // the text keeps room for its longest value: of so many values at most, and measured with so many of the longest ones
    const MAX_TEXTS = 200;
    const WIDEST_TEXTS = 4;
    const DEFAULT_ICON = { icon: 'tabler:star', filled: 'tabler:star-filled' };

    const slider = useTemplateRef<HTMLElement>('slider');
    const hovered = ref<number | null>(null);     // the value under the pointer
    const muted = ref<number | null>(null);       // a value just taken off: not previewed until the pointer moves to another
    let pressed: { id: number; x: number; y: number } | null = null;

    const top = computed(() => ratingIsWhole(props.variant) ? Math.floor(props.max) : props.max);
    const step = computed(() => ratingIsWhole(props.variant) || !(props.step > 0) ? 1 : props.step);
    const parts = computed(() => ratingSlots(top.value));
    const interactive = computed(() => !props.display && !props.disabled && !props.readonly);

    // what the scale looks like, the same for the input and the display
    const look = computed(() => ({
        slots: parts.value, variant: props.variant, color: props.color,
        scale: props.scale, scaleReverse: props.scaleReverse, scaleWhole: props.scaleWhole,
        icon: props.icon || DEFAULT_ICON.icon,
        iconFilled: props.iconFilled || props.icon || DEFAULT_ICON.filled,
    }));

    // the pointed value previews itself, else the chosen one shows
    const shown = computed(() => hovered.value ?? value.value);
    const noneText = computed(() => props.noneLabel || t('ui.rating.none'));
    const shownText = computed(() => textOf(shown.value));
    // The longest texts the value can have. They are drawn hidden under the shown one, so what stands beside
    // does not move while the value changes (a few, as the most letters are not always the widest)
    const widestTexts = computed(() => {
        if (props.display || props.hideValue) return [];
        const count = Math.min(Math.ceil(top.value / step.value - 1e-9), MAX_TEXTS);
        const texts = Array.from({ length: Math.max(count, 0) }, (_, index) => textOf(ratingSnap((index + 1) * step.value, top.value, step.value)));
        return [...new Set([noneText.value, ...texts])].sort((a, b) => b.length - a.length).slice(0, WIDEST_TEXTS);
    });
    const formatNumber = (amount: number, digits = 2) => amount.toLocaleString(intlLocale(), { maximumFractionDigits: digits });
    const countText = computed(() => props.count === null ? '' : `${value.value === null ? '' : `${formatNumber(value.value, 1)} `}(${formatNumber(props.count, 0)})`);

    // for screen readers: a name also says where it is on the scale
    const fullText = computed(() => {
        if (value.value === null) return noneText.value;
        const text = textOf(value.value), position = positionOf(value.value);
        return [text, text !== position && !props.format ? position : '', props.count === null ? '' : t('ui.rating.count', { n: formatNumber(props.count, 0) })].filter(Boolean).join(', ');
    });
    const describedBy = computed(() => [
        isNonEmptyString(props.description) || slots.description ? `${name.value}-description` : '',
        isNonEmptyString(props.hint) || slots.below ? `${name.value}-hint` : '',
        errorMessage.value ? `${name.value}-error` : '',
    ].filter(Boolean).join(' ') || undefined);

    // "2.5 of 5"
    function positionOf(amount: number): string {
        return t('ui.rating.value', { value: formatNumber(amount), max: formatNumber(top.value) });
    }

    // The text of a value: the caller's, its name, else its place on the scale
    function textOf(amount: number | null): string {
        if (amount === null) return noneText.value;
        if (props.format) return props.format(amount);
        return ratingLabel(amount, top.value, step.value, props.labels) || positionOf(amount);
    }

    // Central update function: field + v-model (validates once)
    function update(amount: number | null): void {
        if (amount === value.value) return;
        field?.setValue(amount);
        emit('update:modelValue', amount);
    }

    // Chooses a value as the user: the filled items jump a little
    function choose(amount: number | null): void {
        if (amount === value.value) return;
        update(amount);
        if (amount === null || motionReduced()) return;
        slider.value?.querySelectorAll<HTMLElement>('[data-rating-index]').forEach((item, index) => {
            if (index >= amount || (props.variant === 'faces' && index + 1 !== amount)) return;
            item.animate([{ scale: 1 }, { scale: 1.2 }, { scale: 1 }], { duration: 220, delay: props.variant === 'faces' ? 0 : index * 25, easing: 'ease-out' });
        });
    }

    // Takes the value off and keeps the focus on the scale
    function clear(): void {
        choose(null);
        slider.value?.focus({ preventScroll: true });
    }

    // The value under the pointer, up to the next step
    function valueAt(event: PointerEvent): number | null {
        const boxes = [...slider.value?.querySelectorAll('[data-rating-index]') ?? []].map((item) => item.getBoundingClientRect());
        const point = ratingPoint(boxes, parts.value, event.clientX, event.clientY);
        return point === null ? null : ratingSnap(point, top.value, step.value);
    }

    // Shows what letting go would choose
    function preview(event: PointerEvent): void {
        if (!interactive.value) return;
        const amount = valueAt(event);
        if (amount !== muted.value) muted.value = null;
        hovered.value = amount === muted.value ? null : amount;
    }

    // Starts a click or a drag (also outside the scale, until the pointer is let go)
    function onPointerDown(event: PointerEvent): void {
        if (!interactive.value || event.button !== 0) return;
        pressed = { id: event.pointerId, x: event.clientX, y: event.clientY };
        slider.value?.setPointerCapture(event.pointerId);
        preview(event);
    }

    // Chooses the value under the pointer; a click on the chosen one takes it off
    function onPointerUp(event: PointerEvent): void {
        if (!pressed || pressed.id !== event.pointerId) return;
        const isClick = Math.hypot(event.clientX - pressed.x, event.clientY - pressed.y) < CLICK_DISTANCE;
        pressed = null;
        const amount = valueAt(event);
        const takesOff = isClick && props.clearable && amount === value.value;
        if (takesOff) muted.value = amount;
        if (takesOff || event.pointerType !== 'mouse') hovered.value = null;
        choose(takesOff ? null : amount);
    }

    // Forgets the pointer: it left, or the browser took the gesture (scrolling)
    function onPointerEnd(): void {
        pressed = null;
        hovered.value = null;
        muted.value = null;
    }

    // Arrow keys move a step, Home goes to the first one, End to max, Delete and Backspace take the value off
    function onKeydown(event: KeyboardEvent): void {
        if (!interactive.value || event.ctrlKey || event.metaKey || event.altKey) return;
        const next = (direction: 1 | -1) => () => ratingNext(value.value, direction, top.value, step.value, props.clearable);
        const moves: Record<string, () => number | null> = {
            ArrowRight: next(1), ArrowUp: next(1), ArrowLeft: next(-1), ArrowDown: next(-1),
            Home: () => Math.min(step.value, top.value),
            End: () => top.value,
            ...(props.clearable ? { Delete: () => null, Backspace: () => null } : {}),
        };
        const move = moves[event.key];
        if (!move) return;
        event.preventDefault();
        hovered.value = null;
        choose(move());
    }

    // Keep the field in sync when the parent changes modelValue (no validation, e.g. on form reset)
    watch(() => props.modelValue, (amount) => { if (field && amount !== value.value) field.setValue(amount, false); });

    // a scale that stops being interactive shows its value, not a preview
    watch(interactive, (can) => { if (!can) onPointerEnd(); });

    defineExpose({ update, clear, focus: () => slider.value?.focus() });
</script>

<template>
    <!-- DISPLAY: small and read-only -->
    <span v-if="display" v-bind="$attrs" role="img" :aria-label="fullText" v-tip="fullText" class="inline-flex items-center gap-1.5">
        <InputsRatingItems v-bind="look" :value="value" size="display"/>
        <span v-if="countText && !hideValue" class="text-xs leading-none tabular-nums whitespace-nowrap" aria-hidden="true">{{ countText }}</span>
    </span>

    <!-- THE INPUT: x, the scale, the text of the shown value (no field frame: it lines up with the fields beside it) -->
    <InputsHelpersInputWrapper v-else v-bind="rootAttrs" :input-id="name" :label="label" :description="description" :required="required" :slim="slim"
        :hint="hint" :error-message="errorMessage" :error-absolute="errorAbsolute" :hint-absolute="hintAbsolute" :messages-absolute="messagesAbsolute"
        :error-position="errorPosition" :error-style="errorStyle">
        <template v-if="$slots.label" #label> <slot name="label"/> </template>
        <template v-if="$slots.description" #description> <slot name="description"/> </template>

        <template #input>
            <div class="flex items-center" :class="[slim ? 'min-h-7 py-0.5 gap-1.5' : 'min-h-12 py-1 gap-2.5', { 'opacity-25': disabled, 'opacity-50': readonly && !disabled }]">

                <!-- CLEAR BUTTON (keyboard: Delete); without a value it is only dimmed, so the scale stays in place -->
                <button v-if="clearable" type="button" tabindex="-1" :disabled="value === null || !interactive" :aria-label="$t('ui.rating.clear')" v-tip="$t('ui.rating.clear')"
                    class="flex-center shrink-0 opacity-50 enabled:hover:opacity-100 disabled:opacity-25 transition-300 cursor-pointer disabled:cursor-not-allowed"
                    :class="slim ? 'text-base' : 'text-xl'" @click="clear">
                    <Icon name="tabler:x" aria-hidden="true"/>
                </button>

                <!-- THE SCALE (a slider: one stop in the tab order, arrow keys move it); touch: a sideways drag chooses, up and down scrolls -->
                <div v-bind="sliderAttrs" :id="name" ref="slider" role="slider" :tabindex="disabled ? -1 : 0"
                    :aria-label="label || $t('ui.rating.label')" :aria-describedby="describedBy"
                    :aria-valuemin="0" :aria-valuemax="top" :aria-valuenow="value ?? 0" :aria-valuetext="fullText"
                    :aria-required="required || undefined" :aria-invalid="!!errorMessage || undefined"
                    :aria-disabled="disabled || undefined" :aria-readonly="readonly || undefined"
                    class="flex items-center min-w-0 self-stretch rounded-md outline-none touch-pan-y select-none focus-visible:ring-2"
                    :class="[
                        slim ? 'px-0.5' : 'px-1',
                        interactive ? 'cursor-pointer' : disabled ? 'cursor-not-allowed' : '',
                        errorMessage ? 'focus-visible:ring-UI-error-light dark:focus-visible:ring-UI-error-dark' : 'focus-visible:ring-UI-primary-light dark:focus-visible:ring-UI-primary-dark',
                    ]"
                    @keydown="onKeydown" @blur="field?.handleBlur($event)" @pointerdown="onPointerDown" @pointermove="preview"
                    @pointerup="onPointerUp" @pointercancel="onPointerEnd" @pointerleave="onPointerEnd">
                    <InputsRatingItems v-bind="look" :value="shown" :size="slim ? 'slim' : 'normal'" :error="!!errorMessage"/>
                </div>

                <!-- TEXT, as wide as its longest value -->
                <span v-if="!hideValue" class="grid grid-cols-[minmax(0,auto)] min-w-0 tabular-nums" aria-hidden="true">
                    <span class="col-start-1 row-start-1 truncate" :class="shown === null ? 'opacity-50' : 'font-medium'">{{ shownText }}</span>
                    <span v-for="text in widestTexts" :key="text" class="col-start-1 row-start-1 invisible truncate font-medium">{{ text }}</span>
                </span>
            </div>
        </template>

        <template v-if="$slots.below" #below> <slot name="below"/> </template>
    </InputsHelpersInputWrapper>
</template>
