<!-- @version 1.2.1 (DataProgressBar, see utils/componentVersions.ts) -->
<script setup lang="ts">
    type ValuePosition = 'none' | 'top' | 'side' | 'inside' | 'marker';

    // A value on a bar: in one colour, in the colours of the zones it is in, or along a green to red scale (the colours of
    // InputsRating); or several values that share the bar. Without a value (null) a piece moves along it while the work lasts
    const props = defineProps({
        // value
        value:         { type: Number as PropType<number | null>, default: null, required: false },                   // where it stands now; null: not known
        max:           { type: Number,  default: undefined, required: false },                                        // a full bar (default: 100, with parts their sum)
        parts:         { type: Array as PropType<ProgressPart[]>, default: () => [], required: false },               // several values in one bar: { value, color, label }; color auto or left out: green to red in their order
        targets:       { type: Array as PropType<ProgressTarget[]>, default: () => [], required: false },             // lines on the bar: { value, label }, the label in a tooltip (one past the max is not shown)

        // text
        label:         { type: String,  default: '',        required: false },                                        // what it measures, above the bar
        hideLabel:     { type: Boolean, default: false,     required: false },                                        // the label only for screen readers
        valuePosition: { type: String as PropType<ValuePosition>, default: 'none', required: false },                 // where the value is written (inside: beside the bar when it does not fit)
        format:        { type: [String, Function] as PropType<ProgressFormat>, default: 'percent', required: false }, // percent, value, fraction or (value, max) => text
        decimals:      { type: Number,  default: 0,         required: false },                                        // decimals of the value
        suffix:        { type: String,  default: '',        required: false },                                        // unit after a value or fraction
        limits:        { type: Boolean, default: false,     required: false },                                        // 0 and max at the ends of the bar
        legend:        { type: Boolean, default: false,     required: false },                                        // labels and values of the parts under the bar

        // colour
        color:         { type: String as PropType<ProgressColor>, default: 'primary', required: false },              // the fill without segments, scale or parts
        segments:      { type: Array as PropType<ProgressSegment[]>, default: () => [], required: false },            // zones of the bar in their own colours: { to, color } in growing order; color like in parts
        segmentsWhole: { type: Boolean, default: false,     required: false },                                        // segments: the whole fill takes the colour of the zone its value is in
        scale:         { type: Boolean, default: false,     required: false },                                        // the fill goes from green to red along the bar
        scaleReverse:  { type: Boolean, default: false,     required: false },                                        // scale and automatic colours: from red to green (more is better)
        scaleWhole:    { type: Boolean, default: false,     required: false },                                        // scale: the whole fill takes the colour of the value

        // look
        steps:         { type: Number,  default: 0,         required: false },                                        // the bar in so many equal pieces, each in one colour (0: whole)
        striped:       { type: Boolean, default: false,     required: false },                                        // moving stripes: the work still lasts
        vertical:      { type: Boolean, default: false,     required: false },                                        // fills upwards
        height:        { type: String,  default: '10rem',   required: false },                                        // of a vertical bar (CSS)
        slim:          { type: Boolean, default: false,     required: false },                                        // thinner, with smaller text
        animated:      { type: Boolean, default: true,      required: false },                                        // moves to the value
    });

    const themeStore = useThemeStore();

    const STEP_GAP = 3; // px between two steps
    const ON_FILL = 'text-UI-text-light dark:text-UI-text-dark'; // text on a coloured fill

    // #region VALUE

        // the zones with their colours worked out
        const segments = computed(() => progressPaint(props.segments, props.scaleReverse));

        const hasParts = computed(() => props.parts.length > 0);
        const sum = computed(() => props.parts.reduce((total, part) => total + Math.max(part.value, 0), 0));
        const total = computed(() => props.max ?? (hasParts.value ? sum.value : 100));
        const current = computed(() => hasParts.value ? sum.value : props.value);
        const isUnknown = computed(() => current.value === null);

        // fills up from zero when it appears, then moves to each new value
        const target = ref(0);
        const duration = ref(PROGRESS_MS);
        const isStill = computed(() => !props.animated || motionReduced());
        const shown = useTransition(target, { duration, easing: [0.45, 0, 0.55, 1], disabled: isStill });
        const isGrown = ref(isStill.value); // parts grow with CSS

        onMounted(() => {
            target.value = current.value ?? 0;
            requestAnimationFrame(() => { isGrown.value = true; });
        });

        watch(current, (value) => {
            duration.value = PROGRESS_STEP_MS;
            target.value = value ?? 0;
        });

        // targets that are on the bar
        const lines = computed(() => props.targets.filter(({ value }) => value >= 0 && value <= total.value));

        // how full it is, 0 to 1, and in which colour
        const share = computed(() => progressShare(shown.value, total.value));
        const fillZone = computed(() => props.segmentsWhole ? progressSegmentOf(shown.value, segments.value) : undefined);
        const fillColor = computed(() => fillZone.value?.color ?? props.color);

        // parts over the max are cut at the end
        const pieces = computed(() => {
            let left = 1;
            return progressPaint(props.parts, props.scaleReverse).map((part) => {
                const size = Math.min(progressShare(part.value, total.value), left);
                left -= size;
                return { ...part, size, text: textOf(part.value) };
            });
        });

    // #endregion

    // #region TEXT

        // A value as it is written on the bar
        const textOf = (value: number) => progressText(value, total.value, props.format, {
            locale: intlLocale(),
            decimals: props.decimals,
            suffix: props.suffix,
        });

        // A bare number in the current language (the limits)
        const numberOf = (value: number) => value.toLocaleString(intlLocale());

        // the longest text keeps its room, so the bar does not move while the number does
        const text = computed(() => textOf(shown.value));
        const longestText = computed(() => textOf(Math.max(total.value, current.value ?? 0)));

        // for screen readers: the value itself, not the moving one
        const spokenText = computed(() => [
            ...(hasParts.value
                ? pieces.value.map((part) => part.label ? `${part.label}: ${part.text}` : part.text)
                : [textOf(current.value ?? 0)]),
            ...lines.value.map(({ value, label }) => label ? `${label}: ${textOf(value)}` : ''),
        ].filter(Boolean).join(', '));

        const hasLabel = computed(() => !!props.label && !props.hideLabel);

        // Whether the value is written there (not known: nowhere)
        const hasValueAt = (position: ValuePosition) => valueAt.value === position && !isUnknown.value;

    // #endregion

    // #region POSITIONS

        const bar = ref<HTMLElement | null>(null);
        const textElement = ref<HTMLElement | null>(null); // the number of the marker
        const sizer = ref<HTMLElement | null>(null); // the longest text, not seen: what the bar must have room for
        const { width: barWidth, height: barHeight } = useElementSize(bar);
        const { width: textWidth, height: textHeight } = useElementSize(textElement, undefined, { box: 'border-box' });
        const { width: sizerWidth, height: sizerHeight } = useElementSize(sizer, undefined, { box: 'border-box' });

        // sizes along the bar
        const barLength = computed(() => props.vertical ? barHeight.value : barWidth.value);
        const textLength = computed(() => props.vertical ? textHeight.value : textWidth.value);
        const roomLength = computed(() => props.vertical ? sizerHeight.value : sizerWidth.value);

        // what the sizer measures
        const sizerText = computed(() => hasParts.value
            ? pieces.value.reduce((longest, { text }) => text.length > longest.length ? text : longest, '')
            : longestText.value);

        const stepCount = computed(() => props.steps > 1 ? Math.round(props.steps) : 0);
        const stepLength = computed(() => (barLength.value + STEP_GAP) / stepCount.value - STEP_GAP);

        // a value that does not fit in the bar (or in one of its steps) stands beside it
        const valueAt = computed(() => {
            if (props.valuePosition !== 'inside' || hasParts.value || !barLength.value) return props.valuePosition;
            const fits = stepCount.value ? stepLength.value >= roomLength.value : barLength.value >= roomLength.value * 2;
            return fits ? 'inside' : 'side';
        });

        // A share (0 to 1) as a CSS length
        const percentOf = (part: number) => `${part * 100}%`;

        // Puts something at a place along the bar
        const along = (position: string) => props.vertical ? { bottom: position } : { left: position };

        // The place of the middle of a step
        const middleOfStep = (index: number) => `${index * (stepLength.value + STEP_GAP) + stepLength.value / 2}px`;

        // steps the value fills to the end (a little is added: 0.3 * 10 is 2.9999…)
        const fullSteps = computed(() => Math.floor(share.value * stepCount.value + 0.001));

        // the value stands in the fill while it fits, else right after it; with steps in the middle of the last full one, or
        // of the first empty one
        const isInFill = computed(() => stepCount.value ? fullSteps.value > 0 : share.value * barLength.value >= roomLength.value);
        const insideStyle = computed(() => {
            if (!stepCount.value) return along(percentOf(share.value));
            return along(middleOfStep(fullSteps.value ? fullSteps.value - 1 : share.value > 0 ? 1 : 0));
        });

        // values of the parts: in the middle of each, with steps in the middle one of its full steps; left out without room
        const partTexts = computed(() => {
            let start = 0;
            return pieces.value.flatMap(({ size, text }) => {
                const from = start;
                start += size;
                if (!stepCount.value) {
                    return size * barLength.value >= roomLength.value ? [{ text, at: percentOf(from + size / 2) }] : [];
                }

                const first = Math.ceil(from * stepCount.value - 0.001);
                const last = Math.floor(start * stepCount.value + 0.001) - 1;
                const fits = last >= first && stepLength.value >= roomLength.value;
                return fits ? [{ text, at: middleOfStep(Math.floor((first + last) / 2)) }] : [];
            });
        });

        // the number of the marker stays over the bar at its ends
        const markerStyle = computed(() => {
            const half = `${textLength.value / 2}px`;
            return along(`clamp(${half}, ${percentOf(share.value)}, calc(100% - ${half}))`);
        });

    // #endregion

    // #region FILL

        // several colours along the bar: of the zones, or of the scale
        const hasZones = computed(() => props.segments.length > 0 && !props.segmentsWhole && !props.scale);
        const hasScaleAlong = computed(() => props.scale && !props.scaleWhole);

        // A colour of the scale, 0 to 1 along the bar
        const scaleColor = (at: number) => ratingScaleColor(props.scaleReverse ? 1 - at : at, themeStore.isDarkMode);

        // the colours along the whole bar, which the value uncovers; a step has only one, that of its middle
        type Band = { size: number; class?: string; color?: string; paint?: Record<string, string> };
        const bands = computed<Band[]>(() => {
            const count = stepCount.value;
            if (count && (hasScaleAlong.value || hasZones.value)) {
                return Array.from({ length: count }, (_, index) => {
                    if (hasScaleAlong.value) return { size: 1 / count, color: scaleColor(index / (count - 1)) };
                    const { color, paint } = progressSegmentOf((index + 0.5) / count * total.value, segments.value)!;
                    return { size: 1 / count, class: PROGRESS_BG[color], paint };
                });
            }
            if (!hasZones.value) return [];

            const zones = progressParts(segments.value, total.value);
            const rest = 1 - zones.reduce((sum, { size }) => sum + size, 0); // past the last one: its colour
            return [...zones, { ...segments.value.at(-1)!, size: rest }]
                .map(({ size, color, paint }) => ({ size, class: PROGRESS_BG[color], paint }));
        });

        // one colour: a whole bar slides in, so its round end keeps its shape also for a small value; several colours stand still
        // and are uncovered
        const isRound = computed(() => !stepCount.value && !(props.vertical && valueAt.value === 'inside'));
        const fillStyle = computed(() => {
            const hidden = percentOf(1 - share.value);
            if (hasScaleAlong.value || hasZones.value) {
                const round = isRound.value && !hasValueAt('marker') ? ' round 999px' : '';
                return { clipPath: props.vertical ? `inset(${hidden} 0 0 0${round})` : `inset(0 ${hidden} 0 0${round})` };
            }
            return { transform: props.vertical ? `translateY(${hidden})` : `translateX(-${hidden})` };
        });

        // the scale: its colours along the bar, or the one of the value
        const scaleStyle = computed(() => {
            if (!props.scale || bands.value.length) return {};
            if (props.scaleWhole) return { backgroundColor: scaleColor(share.value) };
            const direction = props.vertical ? 'to top' : 'to right';
            return { backgroundImage: `linear-gradient(${direction} in oklab, ${[0, 0.5, 1].map(scaleColor).join(', ')})` };
        });

        // gaps between the steps, cut out of the whole bar
        const stepsStyle = computed(() => {
            if (!stepCount.value) return undefined;
            const step = `(100% + ${STEP_GAP}px) / ${stepCount.value}`;
            const direction = props.vertical ? 'to top' : 'to right';
            return { maskImage: `repeating-linear-gradient(${direction}, #000 0 calc(${step} - ${STEP_GAP}px), transparent 0 calc(${step}))` };
        });

    // #endregion
</script>

<template>
    <div class="flex flex-col min-w-0" :class="[vertical ? 'w-fit items-center' : 'w-full', slim ? 'gap-1 text-xs' : 'gap-1.5 text-sm']">
        <!-- LABEL AND VALUE ABOVE -->
        <div v-if="hasLabel || hasValueAt('top')" class="flex items-baseline gap-x-3"
            :class="vertical ? 'flex-col items-center text-center' : 'justify-between'" aria-hidden="true">
            <span v-if="hasLabel" class="min-w-0 font-semibold wrap-break-word">{{ label }}</span>
            <span v-if="hasValueAt('top')" class="shrink-0 ml-auto tabular-nums opacity-70" :class="{ 'mr-auto': vertical }">{{ text }}</span>
        </div>

        <div class="flex items-center gap-2" :class="vertical ? 'flex-col-reverse' : ['w-full', { '-mb-2': hasValueAt('marker') }]">
            <!-- START OF THE SCALE -->
            <span v-if="limits" class="shrink-0 font-semibold tabular-nums opacity-70" aria-hidden="true">{{ numberOf(0) }}</span>

            <!-- BAR -->
            <div ref="bar" class="relative min-w-0" role="progressbar" :aria-label="label || undefined"
                aria-valuemin="0" :aria-valuemax="total" :aria-valuenow="current === null ? undefined : Math.min(Math.max(current, 0), total)"
                :aria-valuetext="isUnknown ? undefined : spokenText"
                :class="[
                    // thickness: room for the value inside
                    vertical
                        ? (valueAt === 'inside' ? ['w-fit', slim ? 'min-w-9' : 'min-w-12'] : slim ? 'w-1.5' : 'w-3')
                        : ['grow', valueAt === 'inside' ? (slim ? 'h-4' : 'h-6') : slim ? 'h-1.5' : 'h-3'],

                    // room for the number and the arrow of the marker
                    hasValueAt('marker') && !vertical ? (slim ? 'my-5' : 'my-6') : '',
                ]"
                :style="vertical ? { height, marginInline: hasValueAt('marker') ? `${sizerWidth + 18}px` : undefined } : undefined">

                <!-- TRACK AND FILL -->
                <div class="absolute inset-0 overflow-hidden bg-UI-bg-dark/10 dark:bg-UI-bg-light/10"
                    :class="vertical && valueAt === 'inside' ? 'rounded-md' : 'rounded-full'" :style="stepsStyle">
                    <!-- not known -->
                    <div v-if="isUnknown" class="rounded-full"
                        :class="[PROGRESS_BG[color], vertical ? 'progress-wander-up w-full h-2/5' : 'progress-wander h-full w-2/5']"/>

                    <!-- parts -->
                    <div v-else-if="hasParts" class="flex wh-full" :class="vertical ? 'flex-col-reverse' : ''">
                        <div v-for="(part, index) in pieces" :key="index" class="shrink-0 ease-out"
                            :class="[
                                PROGRESS_BG[part.color],
                                vertical ? 'w-full' : 'h-full',
                                { 'progress-stripes': striped, 'transition-[width,height] duration-500': !isStill },
                            ]"
                            :style="{ [vertical ? 'height' : 'width']: percentOf(isGrown ? part.size : 0), ...part.paint }"
                            v-tip="part.label ? `${part.label}: ${part.text}` : part.text"/>
                    </div>

                    <!-- one value: colours along the bar, or one -->
                    <div v-else class="wh-full"
                        :class="[
                            bands.length
                                ? ['flex', { 'flex-col-reverse': vertical }]
                                : [scale ? '' : [PROGRESS_BG[fillColor], 'transition-colors duration-300'], { 'rounded-full': isRound && !hasScaleAlong }],
                            { 'progress-stripes': striped },
                        ]"
                        :style="[fillStyle, scaleStyle, fillZone?.paint]">
                        <div v-for="(band, index) in bands" :key="index" class="shrink-0"
                            :class="[band.class, vertical ? 'w-full' : 'h-full']"
                            :style="{ [vertical ? 'height' : 'width']: percentOf(band.size), backgroundColor: band.color, ...band.paint }"/>
                    </div>
                </div>

                <!-- TARGETS -->
                <div v-for="(line, index) in lines" :key="index" class="absolute flex-center"
                    :class="vertical ? '-inset-x-1 h-3 translate-y-1/2' : '-inset-y-1 w-3 -translate-x-1/2'"
                    :style="along(percentOf(progressShare(line.value, total)))"
                    v-tip="line.label ? `${line.label}: ${textOf(line.value)}` : textOf(line.value)">
                    <span class="rounded-full bg-UI-text-dark dark:bg-UI-text-light ring-1 ring-UI-bg-light dark:ring-UI-bg-dark"
                        :class="vertical ? 'w-full h-0.5' : 'h-full w-0.5'"/>
                </div>

                <!-- VALUE IN THE BAR -->
                <span v-if="hasValueAt('inside') && !hasParts" aria-hidden="true"
                    class="absolute font-semibold whitespace-nowrap tabular-nums pointer-events-none"
                    :class="[
                        slim ? 'text-2xs' : 'text-xs',
                        isInFill ? ON_FILL : '',
                        vertical ? 'left-1/2 -translate-x-1/2' : 'top-1/2 -translate-y-1/2',

                        // in the middle of a step, or at the end of the fill
                        stepCount
                            ? (vertical ? 'translate-y-1/2' : '-translate-x-1/2')
                            : vertical ? ['py-1', { 'translate-y-full': isInFill }] : ['px-2', { '-translate-x-full': isInFill }],
                    ]" :style="insideStyle">{{ text }}</span>

                <!-- VALUES OF THE PARTS -->
                <template v-if="hasValueAt('inside') && hasParts">
                    <span v-for="(part, index) in partTexts" :key="index" aria-hidden="true"
                        class="absolute font-semibold whitespace-nowrap tabular-nums pointer-events-none"
                        :class="[ON_FILL, slim ? 'text-2xs' : 'text-xs', vertical ? 'left-1/2 -translate-x-1/2 translate-y-1/2' : 'top-1/2 -translate-1/2']"
                        :style="along(part.at)">{{ part.text }}</span>
                </template>

                <!-- VALUE ON A MARKER -->
                <template v-if="hasValueAt('marker')">
                    <!-- number -->
                    <span ref="textElement" aria-hidden="true" class="absolute font-bold whitespace-nowrap tabular-nums"
                        :class="vertical ? 'left-full ml-4 translate-y-1/2' : 'bottom-full mb-0.5 -translate-x-1/2'" :style="markerStyle">{{ text }}</span>

                    <!-- arrow -->
                    <span aria-hidden="true" class="absolute flex text-2xs text-UI-primary-light dark:text-UI-primary-dark"
                        :class="vertical ? 'left-full ml-0.5 translate-y-1/2' : 'top-full mt-0.5 -translate-x-1/2'" :style="along(percentOf(share))">
                        <Icon name="tabler:triangle-filled" :class="{ '-rotate-90': vertical }"/>
                    </span>
                </template>

                <!-- ROOM FOR THE VALUE: measured, and a vertical bar is as wide as it -->
                <span v-if="(valuePosition === 'inside' || valuePosition === 'marker') && !isUnknown" ref="sizer" aria-hidden="true"
                    class="invisible block w-max font-semibold whitespace-nowrap tabular-nums pointer-events-none"
                    :class="[
                        valuePosition === 'marker' ? 'font-bold' : slim ? 'text-2xs' : 'text-xs',
                        vertical ? (stepCount ? 'px-1.5' : 'px-1.5 py-1') : stepCount ? 'px-1' : 'px-2',
                        vertical && valueAt === 'inside' ? '' : 'absolute',
                    ]">{{ sizerText }}</span>
            </div>

            <!-- END OF THE SCALE -->
            <span v-if="limits" class="shrink-0 font-semibold tabular-nums opacity-70" aria-hidden="true">{{ numberOf(total) }}</span>

            <!-- VALUE BESIDE (the longest one holds the room) -->
            <span v-if="hasValueAt('side')" class="shrink-0 grid tabular-nums opacity-70" :class="vertical ? 'order-first text-center' : 'text-right'" aria-hidden="true">
                <span class="invisible col-start-1 row-start-1">{{ longestText }}</span>
                <span class="col-start-1 row-start-1">{{ text }}</span>
            </span>
        </div>

        <!-- LEGEND -->
        <ul v-if="legend && hasParts" class="flex flex-wrap gap-x-4 gap-y-1 text-xs" :class="vertical ? 'flex-col' : ''" aria-hidden="true">
            <li v-for="(part, index) in pieces" :key="index" class="flex items-center gap-1.5">
                <span class="shrink-0 size-2 rounded-full" :class="PROGRESS_BG[part.color]" :style="part.paint"/>
                <span v-if="part.label">{{ part.label }}</span>
                <span class="tabular-nums opacity-60">{{ part.text }}</span>
            </li>
        </ul>
    </div>
</template>

<style scoped>
    /* stripes that move while the work lasts */
    .progress-stripes { --stripe: rgb(255 255 255 / 0.25); position: relative; }
    .dark .progress-stripes { --stripe: rgb(0 0 0 / 0.2); } /* the fills are light in dark mode */
    .progress-stripes::after {
        content: '';
        position: absolute;
        inset: 0;
        background-image: linear-gradient(45deg, var(--stripe) 25%, transparent 25% 50%, var(--stripe) 50% 75%, transparent 75%);
        background-size: 1rem 1rem;
        animation: progress-stripes 1s linear infinite;
    }
    @keyframes progress-stripes { to { background-position: 1rem 0; } }

    /* not known how far: a piece goes along the bar (its own size is 2/5 of it) */
    .progress-wander { animation: progress-wander 1.6s ease-in-out infinite; }
    .progress-wander-up { animation: progress-wander-up 1.6s ease-in-out infinite; }
    @keyframes progress-wander { from { transform: translateX(-100%); } to { transform: translateX(250%); } }
    @keyframes progress-wander-up { from { transform: translateY(250%); } to { transform: translateY(-100%); } }

    /* less motion: stripes and the piece stand still, the piece in the middle */
    @media (prefers-reduced-motion: reduce) {
        .progress-stripes::after { animation: none; }
        .progress-wander { animation: none; transform: translateX(75%); }
        .progress-wander-up { animation: none; transform: translateY(75%); }
    }
</style>
