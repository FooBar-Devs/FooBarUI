<!-- @version 1.0.0 (DataProgressCircle, see utils/componentVersions.ts) -->
<script setup lang="ts">
    type ValuePosition = 'none' | 'inside' | 'side';
    type SegmentsAs = 'fill' | 'whole' | 'none';

    // A value as a ring, a part of one, or a pie, with the number in the middle. Zones of the scale (grades, limits) show on a
    // thin inner ring or in the fill, with names and badges; or several values share the ring or have rings of their own.
    // Without a value (null) it turns while the work lasts
    const props = defineProps({
        // value
        value:         { type: Number as PropType<number | null>, default: null, required: false },                           // where it stands now; null: not known
        max:           { type: Number,  default: undefined, required: false },                                                // a full ring (default: 100, with parts their sum)
        parts:         { type: Array as PropType<ProgressPart[]>, default: () => [], required: false },                       // several values in one ring: { value, color, label }; color auto or left out: green to red in their order
        rings:         { type: Array as PropType<ProgressRing[]>, default: () => [], required: false },                       // several rings inside each other: { value, color, max, label }; color like in parts
        targets:       { type: Array as PropType<ProgressTarget[]>, default: () => [], required: false },                     // lines on the ring: { value, label }, the label in a tooltip (one past the max is not shown)

        // text
        label:         { type: String,  default: '',        required: false },                                                // what it measures, above the ring
        hideLabel:     { type: Boolean, default: false,     required: false },                                                // the label only for screen readers
        valuePosition: { type: String as PropType<ValuePosition>, default: 'inside', required: false },                       // where the value is written (a pie has no inside: beside it)
        format:        { type: [String, Function] as PropType<ProgressFormat>, default: 'percent', required: false },         // percent, value, fraction or (value, max) => text
        decimals:      { type: Number,  default: 0,         required: false },                                                // decimals of the value
        suffix:        { type: String,  default: '',        required: false },                                                // unit after a value or fraction
        limits:        { type: Boolean, default: false,     required: false },                                                // 0 and max at the ends of a semi or open ring
        legend:        { type: Boolean, default: false,     required: false },                                                // labels and values of the parts or rings under the ring

        // zones of the scale
        segments:      { type: Array as PropType<ProgressSegment[]>, default: () => [], required: false },                    // { to, color, label } in growing order; color like in parts
        segmentsAs:    { type: String as PropType<SegmentsAs>, default: 'fill', required: false },                            // zones in the fill, the whole fill in the colour of its zone, or none: it keeps its own colour
        inner:         { type: Boolean, default: false,     required: false },                                                // all zones on a thin ring inside (not in a pie)
        zoneName:      { type: Boolean, default: false,     required: false },                                                // label of the zone the value is in, under the number; big when there is no number
        badges:        { type: Boolean, default: false,     required: false },                                                // labels of all zones around the ring, filled once the value gets there (dots when it is small)
        badgeGap:      { type: Number,  default: 0,         required: false },                                                // between the ring and the badges, in percent of the width; less than 0: over the ring

        // colour
        color:         { type: String as PropType<ProgressColor>, default: 'primary', required: false },                      // the fill without zones in it, scale or parts
        scale:         { type: Boolean, default: false,     required: false },                                                // the fill goes from green to red along the ring (one value, not parts or rings)
        scaleReverse:  { type: Boolean, default: false,     required: false },                                                // scale and automatic colours: from red to green (more is better)
        scaleWhole:    { type: Boolean, default: false,     required: false },                                                // scale: the whole fill takes the colour of the value
        gradient:      { type: [Boolean, String] as PropType<boolean | ProgressItemColor>, default: false, required: false }, // the fill goes from pale, or from the given colour, to its own; auto: through the colours of the segments or parts

        // look
        shape:         { type: String as PropType<ProgressShape>, default: 'circle', required: false },                       // circle, semi (half), open (three quarters) or pie
        steps:         { type: Number,  default: 0,         required: false },                                                // the ring in so many equal pieces (0: whole)
        thickness:     { type: Number,  default: 10,        required: false },                                                // of the ring, in percent of the width
        size:          { type: String,  default: '',        required: false },                                                // width (CSS); default 8rem
        fill:          { type: Boolean, default: false,     required: false },                                                // as big as fits the parent, which needs a height
        slim:          { type: Boolean, default: false,     required: false },                                                // smaller text, numbers and badges; the ring stays
        animated:      { type: Boolean, default: true,      required: false },                                                // moves to the value
    });

    const themeStore = useThemeStore();
    const slots = useSlots();
    const maskId = useId();

    // sizes in units of the drawing, which is 100 wide
    const MARGIN = 2;                                    // around the ring, for the targets
    const RING_GAP = 2;                                  // between several rings
    const INNER = { width: 3, gap: 1.25, between: 0.8 }; // the inner ring: gap to the main one, and between its zones

    const BADGE_MIN_WIDTH = { normal: 112, slim: 88 };   // px of the ring; a smaller one has dots instead of badges
    const INNER_MS = 500;                                // the zones are drawn first, then the value comes
    const LETTER = 0.65;                                 // width of a letter, in its size
    const GRADIENT_STEPS = 90;                           // pieces of a gradient
    const GRADIENT_START = 25;                           // percent of the colour at the start of a pale one

    // #region VALUE

        // segments, parts and rings with their colours worked out
        const segments = computed(() => progressPaint(props.segments, props.scaleReverse));
        const parts = computed(() => progressPaint(props.parts, props.scaleReverse));
        const rings = computed(() => progressPaint(props.rings, props.scaleReverse));

        const hasParts = computed(() => props.parts.length > 0);
        const hasRings = computed(() => props.rings.length > 0);
        const sum = computed(() => props.parts.reduce((total, part) => total + Math.max(part.value, 0), 0));
        const total = computed(() => props.max ?? (hasParts.value ? sum.value : 100));
        const current = computed(() => hasParts.value ? sum.value : props.value);
        const isUnknown = computed(() => current.value === null && !hasRings.value);

        // fills up from zero when it appears, then moves to each new value; the first number is the value, then the rings
        const goal = computed(() => [current.value ?? 0, ...props.rings.map(({ value }) => value)]);
        const target = ref(goal.value.map(() => 0));
        const duration = ref(PROGRESS_MS);
        const delay = ref(0);
        const isStill = computed(() => !props.animated || motionReduced());
        const moving = useTransition(target, { duration, delay, easing: [0.45, 0, 0.55, 1], disabled: isStill });

        onMounted(() => {
            if (hasInner.value) delay.value = INNER_MS;
            target.value = [...goal.value];
        });

        watch(goal, (values, before) => {
            if (STRINGIFY(values) === STRINGIFY(before)) return;
            duration.value = PROGRESS_STEP_MS;
            delay.value = 0;
            target.value = [...values];
        });

        // the value as shown now, how full it is (0 to 1) and the zone it is in
        const shown = computed(() => moving.value[0] ?? 0);
        const share = computed(() => progressShare(shown.value, total.value));
        const zone = computed(() => progressSegmentOf(shown.value, segments.value));

        // targets that are on the ring
        const lines = computed(() => props.targets.filter(({ value }) => value >= 0 && value <= total.value));

    // #endregion

    // #region RING

        const isPie = computed(() => props.shape === 'pie' && !hasRings.value);
        const isPartial = computed(() => props.shape === 'semi' || props.shape === 'open');
        const stepCount = computed(() => props.steps > 1 ? Math.round(props.steps) : 0);

        // outer edge, then the middle line and width of the ring (a pie is a ring as wide as its radius)
        const edge = computed(() => {
            if (!hasBadges.value) return 50 - MARGIN;
            const reach = Math.max(...badgeMarks.value.map((badge) => badge.reach));
            return 50 - Math.min(Math.max(reach + props.badgeGap + 0.75, MARGIN), 30);
        });
        const ringWidth = computed(() => {
            if (isPie.value) return edge.value;
            const width = Math.min(Math.max(props.thickness, 1), 40);
            if (hasRings.value) return Math.max(Math.min(width, (edge.value - 12) / props.rings.length - RING_GAP), 0.5);
            return hasInner.value ? Math.min(width, edge.value - INNER.gap - INNER.width - 12) : width;
        });
        const radius = computed(() => edge.value - ringWidth.value / 2);

        // the thin ring inside, with all zones
        const hasInner = computed(() => props.inner && props.segments.length > 0 && !isPie.value && !hasRings.value);
        const innerRadius = computed(() => edge.value - ringWidth.value - INNER.gap - INNER.width / 2);

        // ends of the fill: round, but straight for a pie, steps and parts
        const isStraight = computed(() => isPie.value || stepCount.value > 0 || (hasParts.value && !isPartial.value));

        // The arc of a share of the ring
        const valueArc = (part: number, r: number, width: number) => isStraight.value
            ? { d: progressArc(props.shape, 0, part, r), width }
            : progressRoundArc(props.shape, part, r, width);

        // several rings, from the outer one in
        const circles = computed(() => rings.value.map((ring, index) => {
            const r = radius.value - index * (ringWidth.value + RING_GAP);
            const part = progressShare(moving.value[index + 1] ?? 0, ring.max ?? total.value);
            const text = textOf(ring.value, ring.max);
            return {
                track: valueArc(1, r, ringWidth.value).d,
                arc: valueArc(part, r, ringWidth.value),
                part, color: ring.color, paint: ring.paint,
                tip: ring.label ? `${ring.label}: ${text}` : text,
            };
        }));

        // gaps between the steps
        const gaps = computed(() => Array
            .from({ length: stepCount.value }, (_, index) => progressPoint(props.shape, index / stepCount.value, 50))
            .slice(isPartial.value ? 1 : 0));

        // 0 and max under the ends of the ring
        const hasLimits = computed(() => props.limits && isPartial.value && !isUnknown.value && !hasRings.value);
        const ends = computed(() => [0, 1].map((at) => {
            const { x, y } = progressPoint(props.shape, at, radius.value);
            const below = props.shape === 'semi' ? 1.5 : ringWidth.value / 2 + 1;
            return { x, y: y + below, text: (at ? total.value : 0).toLocaleString(intlLocale()) };
        }));

        // how high the drawing is: a part of a ring needs less, but room for its ends
        const height = computed(() => {
            if (!isPartial.value) return 100;
            const bottom = progressPoint(props.shape, 0, radius.value).y;
            return Math.ceil(bottom + (props.shape === 'semi' ? 1 : ringWidth.value / 2 + 1) + (hasLimits.value ? 9 : 0));
        });

        const boxStyle = computed(() => ({
            aspectRatio: `100 / ${height.value}`,
            width: props.fill ? `min(100cqw, 100cqh * ${100 / height.value})` : props.size || '8rem',
        }));

    // #endregion

    // #region COLOURS

        // zones as shares; past the last one goes its colour
        const zones = computed(() => {
            const shares = progressParts(segments.value, total.value);
            return shares.map((part, index) => ({ ...part, end: index === shares.length - 1 ? 1 : part.start + part.size }));
        });

        const fillZone = computed(() => props.segmentsAs === 'whole' ? zone.value : undefined);
        const fillColor = computed(() => fillZone.value?.color ?? props.color);

        const hasScale = computed(() => props.scale && !hasParts.value && !hasRings.value);

        // A colour of the scale, 0 to 1 along the ring (the same as in InputsRating)
        const scaleColor = (at: number) => ratingScaleColor(props.scaleReverse ? 1 - at : at, themeStore.isDarkMode);

        // parts as shares of the ring; over the max they are cut at the end
        const partShares = computed(() => {
            let end = 0;
            return parts.value.map((part) => {
                const start = end;
                end = Math.min(end + progressShare(part.value, total.value), 1);
                return { ...part, start, end };
            });
        });

        // an automatic gradient: the colours of the segments or parts, each pure in the middle of its own
        const blendStops = computed(() => {
            if (props.gradient !== 'auto' || hasRings.value) return [];
            return (hasParts.value ? partShares.value : zones.value)
                .filter(({ start, end }) => end > start)
                .map((item) => ({ at: (item.start + item.end) / 2, color: progressCssColor(item, themeStore.isDarkMode) }));
        });
        const blendBands = computed(() => {
            if (!blendStops.value.length) return [];
            const count = stepCount.value || GRADIENT_STEPS;
            return Array.from({ length: count }, (_, index) =>
                band(index / count, 1, { color: progressBlend(blendStops.value, (index + 0.5) / count) }));
        });

        // what the value uncovers. Each band goes on to the end under the next one, so there are no seams between them
        type Band = { d: string; class?: string; paint?: Record<string, string>; color?: string; mix?: number; tip?: string };

        // A band between two shares of the ring
        const band = (from: number, to: number, rest: Omit<Band, 'd'>): Band => ({ d: progressArc(props.shape, from, to, radius.value), ...rest });

        const bands = computed<Band[]>(() => {
            if (hasParts.value) {
                const end = progressShare(sum.value, total.value);
                const pieces = partShares.value.map(({ start, color, paint, label, value }) => band(start, end, {
                    ...(blendStops.value.length ? { color: 'transparent' } : { class: PROGRESS_STROKE[color], paint }), // over a gradient only their tooltips are left
                    tip: label ? `${label}: ${textOf(value)}` : textOf(value),
                }));
                return [...blendBands.value, ...pieces];
            }

            if (hasScale.value) {
                if (props.scaleWhole) return [band(0, 1, { color: scaleColor(share.value) })];
                const count = stepCount.value || GRADIENT_STEPS;
                return Array.from({ length: count }, (_, index) => band(index / count, 1, { color: scaleColor(index / (count - 1)) }));
            }

            if (blendStops.value.length) return blendBands.value;

            if (props.segments.length && props.segmentsAs === 'fill') {
                const count = stepCount.value;
                if (!count) return zones.value.map(({ start, color, paint }) => band(start, 1, { class: PROGRESS_STROKE[color], paint }));
                return Array.from({ length: count }, (_, index) => { // a step has one colour, that of its middle
                    const { color, paint } = progressSegmentOf((index + 0.5) / count * total.value, segments.value)!;
                    return band(index / count, 1, { class: PROGRESS_STROKE[color], paint });
                });
            }

            if (!props.gradient) return [band(0, 1, { class: PROGRESS_STROKE[fillColor.value] })];
            const gradientStart = gradientFrom.value ? 0 : GRADIENT_START;
            return Array.from({ length: GRADIENT_STEPS }, (_, index) =>
                band(index / GRADIENT_STEPS, 1, { mix: gradientStart + (100 - gradientStart) * index / (GRADIENT_STEPS - 1) }));
        });

        // the colour the gradient starts with, when it is not a pale one
        const gradientFrom = computed(() => {
            if (typeof props.gradient !== 'string' || !props.gradient || props.gradient === 'auto') return undefined;
            return progressCssColor({ color: props.gradient }, themeStore.isDarkMode);
        });

        // zones on the inner ring, a little apart
        const innerZones = computed(() => {
            const gap = INNER.between / progressLength(props.shape, innerRadius.value);
            return zones.value.filter(({ start, end }) => end - start > gap).map(({ start, end, color, paint }) => ({
                d: progressArc(props.shape, start + gap / 2, end - gap / 2, innerRadius.value),
                color, paint,
            }));
        });

    // #endregion

    // #region BADGES AND TARGETS

        const hasBadges = computed(() => props.badges && !hasRings.value && props.segments.some(({ label }) => label));

        // badges stand at the edge of the ring, on whole px. Their size is measured: it depends on the label, font and text size
        const box = ref<HTMLElement | null>(null);
        const { width: boxWidth } = useElementSize(box);
        const pxWidth = computed(() => boxWidth.value || 128);
        const isDotted = computed(() => pxWidth.value < BADGE_MIN_WIDTH[props.slim ? 'slim' : 'normal']);
        const badgeElements = ref<HTMLElement[]>([]);
        const badgeSizes = ref<{ wide: number; high: number }[]>([]);

        useResizeObserver(badgeElements, () => {
            badgeSizes.value = badgeElements.value.map(({ offsetWidth, offsetHeight }) => ({ wide: offsetWidth, high: offsetHeight }));
        });

        const badgeMarks = computed(() => {
            if (!hasBadges.value) return [];
            const guess = isDotted.value ? { wide: 6, high: 6 } : props.slim ? { wide: 18, high: 14 } : { wide: 24, high: 18 };
            const sizeOf = (place: number) => badgeSizes.value[place] ?? guess;

            const named = zones.value.map((part, index) => ({ ...part, index })).filter(({ label }) => label);
            const widest = Math.max(...named.map((_, place) => sizeOf(place).wide));

            // spread along the closest circle to the middle they may stand on, so none covers another
            const length = progressLength(props.shape, Math.max(pxWidth.value / 2 - widest + sizeOf(0).high / 2 - 1, 1));
            const places = progressSpread(named.map(({ start, end }, place) => ({
                at: (start + end) / 2,
                size: (sizeOf(place).wide + 5) / length,
            })));

            return named.map(({ start, label, color, paint, index }, place) => {
                const { x, y } = progressPoint(props.shape, places[place]!, 1);
                const side = { x: x - 50, y: y - 50 }; // direction from the middle
                const { wide, high } = sizeOf(place);
                const from = index ? props.segments[index - 1]!.to : 0;
                return {
                    side, wide, high, label, color, paint,
                    reach: (Math.abs(side.x) * (wide - high) + high) / pxWidth.value * 100, // how much of the pill lies that way
                    isReached: !isUnknown.value && shown.value > 0 && share.value >= start,
                    isCurrent: !isUnknown.value && shown.value > 0 && zone.value === segments.value[index],
                    tip: `${label}: ${textOf(from)} – ${textOf(Math.min(props.segments[index]!.to, total.value))}`,
                };
            });
        });

        // Puts a badge at the edge of the ring, in its direction
        const badgeStyle = ({ side, reach, wide, high }: (typeof badgeMarks.value)[number]) => {
            const distance = edge.value + props.badgeGap + reach / 2;
            const place = (along: number, size: number) => `${Math.round((50 + along * distance) / 100 * pxWidth.value - size / 2)}px`;
            return { left: place(side.x, wide), top: place(side.y, high) };
        };

        // a line across the ring for each target
        const ticks = computed(() => lines.value.map((line) => {
            const at = progressShare(line.value, total.value);
            return {
                from: progressPoint(props.shape, at, isPie.value ? 0 : edge.value - ringWidth.value - 1.5),
                to: progressPoint(props.shape, at, edge.value + 1.5),
                tip: line.label ? `${line.label}: ${textOf(line.value)}` : textOf(line.value),
            };
        }));

    // #endregion

    // #region TEXT

        // A value as it is written
        const textOf = (value: number, max = total.value) => progressText(value, max, props.format, {
            locale: intlLocale(),
            decimals: props.decimals,
            suffix: props.suffix,
        });

        // the longest text keeps its room and sets the size, so nothing moves while the number does
        const text = computed(() => textOf(shown.value));
        const longestText = computed(() => textOf(Math.max(total.value, current.value ?? 0)));

        const valueAt = computed(() => {
            if (isUnknown.value || hasRings.value) return 'none';
            return isPie.value && props.valuePosition === 'inside' ? 'side' : props.valuePosition;
        });
        const zoneText = computed(() => {
            if (!props.zoneName || isUnknown.value || hasRings.value || isPie.value) return '';
            return zone.value?.label ?? '';
        });

        // the number takes the colour of its zone
        const textColor = computed(() => zone.value && !hasParts.value ? PROGRESS_TEXT[zone.value.color] : '');
        const textStyle = computed(() => {
            if (isUnknown.value || hasParts.value) return {};
            if (zone.value) return zone.value.paint ? { color: progressCssColor(zone.value, themeStore.isDarkMode) } : {};
            return hasScale.value ? { color: scaleColor(share.value) } : {}; // without zones the number goes with the scale
        });

        // radius of the free room in the ring
        const room = computed(() => (hasInner.value ? innerRadius.value - INNER.width / 2 : edge.value - ringWidth.value) * 0.9);

        // The size of a text, as big as the ring allows: its upper corners stay in the circle, above what is written under it.
        // In a half circle it stands on the middle line, else around it
        const fitted = (letters: number, below: number, most: number) => {
            const wide = letters * LETTER / 2;
            const [high, rest] = props.shape === 'semi' ? [1, below] : [0.55, below / 2];
            const square = wide ** 2 + high ** 2;
            const size = (Math.sqrt(Math.max((high * rest) ** 2 - square * (rest ** 2 - room.value ** 2), 0)) - high * rest) / square;
            return Math.min(Math.max(size, 3), most);
        };

        const zoneLetters = computed(() => Math.max(1, ...props.segments.map(({ label }) => label?.length ?? 0)));
        const hasNumber = computed(() => valueAt.value === 'inside' || !!slots.default);
        const zoneSize = computed(() => {
            if (!hasNumber.value) return fitted(zoneLetters.value, 0, props.slim ? 26 : 34);
            return Math.min(props.slim ? 8 : 10, room.value * 0.3, room.value * 1.7 / (zoneLetters.value * LETTER));
        });
        const fontSize = computed(() => fitted(longestText.value.length, zoneText.value ? zoneSize.value : 0, props.slim ? 13 : 18));

        const legendItems = computed(() => hasRings.value
            ? rings.value.map(({ label, color, paint, value, max }) => ({ label, color, paint, text: textOf(value, max) }))
            : parts.value.map(({ label, color, paint, value }) => ({ label, color, paint, text: textOf(value) })));

        // for screen readers: the value itself, not the moving one
        const spokenText = computed(() => [
            ...(legendItems.value.length
                ? legendItems.value.map((item) => item.label ? `${item.label}: ${item.text}` : item.text)
                : [textOf(current.value ?? 0)]),
            !legendItems.value.length && props.segments.length ? progressSegmentOf(current.value ?? 0, props.segments)?.label : '',
            ...lines.value.map(({ value, label }) => label ? `${label}: ${textOf(value)}` : ''),
        ].filter(Boolean).join(', '));

        // several rings are not one progress: they are read as a picture
        const aria = computed(() => hasRings.value
            ? { role: 'img', 'aria-label': [props.label, spokenText.value].filter(Boolean).join(': ') }
            : {
                role: 'progressbar',
                'aria-label': props.label || undefined,
                'aria-valuemin': 0,
                'aria-valuemax': total.value,
                'aria-valuenow': current.value === null ? undefined : Math.min(Math.max(current.value, 0), total.value),
                'aria-valuetext': isUnknown.value ? undefined : spokenText.value,
            });

    // #endregion
</script>

<template>
    <div class="flex flex-col items-center min-w-0"
        :class="[fill ? 'wh-full min-h-0' : 'w-fit max-w-full', slim ? 'gap-1 text-xs' : 'gap-1.5 text-sm']">
        <!-- LABEL -->
        <span v-if="label && !hideLabel" class="max-w-full text-center font-semibold wrap-break-word" aria-hidden="true">{{ label }}</span>

        <div class="flex items-center justify-center max-w-full" :class="[slim ? 'gap-1.5' : 'gap-2', { 'grow w-full min-h-0': fill }]">
            <div class="flex-center min-w-0" :class="{ 'grow self-stretch': fill }" :style="fill ? { containerType: 'size' } : undefined">
                <div ref="box" class="relative shrink-0 max-w-full" :style="{ ...boxStyle, containerType: 'inline-size' }" v-bind="aria">
                    <svg :viewBox="`0 0 100 ${height}`" class="block wh-full overflow-visible fill-none" aria-hidden="true">
                        <defs>
                            <!-- what the value uncovers -->
                            <mask :id="`${maskId}-value`" maskUnits="userSpaceOnUse" x="0" y="0" width="100" height="100">
                                <path v-if="share > 0" :d="valueArc(share, radius, ringWidth).d" stroke="white"
                                    :stroke-width="valueArc(share, radius, ringWidth).width"
                                    :stroke-linecap="isStraight ? 'butt' : 'round'"/>
                            </mask>

                            <!-- the zones inside appear along the ring -->
                            <mask v-if="hasInner" :id="`${maskId}-inner`" maskUnits="userSpaceOnUse" x="0" y="0" width="100" height="100">
                                <path :d="progressArc(shape, 0, 1, innerRadius)" :stroke-width="INNER.width + 1" pathLength="1"
                                    stroke="white" :class="{ 'circle-draw': animated }" :style="{ animationDuration: `${INNER_MS}ms` }"/>
                            </mask>

                            <!-- the gaps of the steps -->
                            <mask v-if="stepCount" :id="`${maskId}-steps`" maskUnits="userSpaceOnUse" x="0" y="0" width="100" height="100">
                                <rect width="100" height="100" fill="white"/>
                                <line v-for="(gap, index) in gaps" :key="index" x1="50" y1="50" :x2="gap.x" :y2="gap.y" stroke="black"
                                    stroke-width="1.5"/>
                            </mask>
                        </defs>

                        <!-- SEVERAL RINGS -->
                        <template v-if="hasRings">
                            <g v-for="(ring, index) in circles" :key="index" :stroke-linecap="isStraight ? 'butt' : 'round'"
                                :mask="stepCount ? `url(#${maskId}-steps)` : undefined" v-tip="ring.tip">
                                <path :d="ring.track" :stroke-width="ringWidth" class="stroke-UI-bg-dark/10 dark:stroke-UI-bg-light/10"/>
                                <path v-if="ring.part > 0" :d="ring.arc.d" :stroke-width="ring.arc.width"
                                    :class="PROGRESS_STROKE[ring.color]" :style="ring.paint"/>
                            </g>
                        </template>

                        <!-- ONE RING -->
                        <g v-else :mask="stepCount ? `url(#${maskId}-steps)` : undefined" :style="{ '--from': gradientFrom }">
                            <path :d="valueArc(1, radius, ringWidth).d" :stroke-width="ringWidth"
                                :stroke-linecap="isStraight ? 'butt' : 'round'" class="stroke-UI-bg-dark/10 dark:stroke-UI-bg-light/10"/>

                            <!-- not known -->
                            <path v-if="isUnknown" :d="isPartial ? valueArc(1, radius, ringWidth).d : progressArc(shape, 0, 0.25, radius)"
                                :stroke-width="ringWidth" pathLength="1" :stroke-linecap="isStraight ? 'butt' : 'round'"
                                :class="[PROGRESS_STROKE[color], isPartial ? 'circle-wander' : 'circle-turn']"/>

                            <!-- the fill -->
                            <g v-else :mask="`url(#${maskId}-value)`" :stroke-width="ringWidth" :class="PROGRESS_TEXT[fillColor]"
                                :style="fillZone?.paint">
                                <path v-for="(piece, index) in bands" :key="index" :d="piece.d"
                                    :class="piece.class ?? (piece.color ? '' : 'circle-mix')"
                                    :style="{ ...piece.paint, stroke: piece.color, '--mix': piece.mix === undefined ? undefined : `${piece.mix}%` }"
                                    v-tip="piece.tip ?? ''"/>
                            </g>
                        </g>

                        <!-- ZONES INSIDE -->
                        <g v-if="hasInner" :stroke-width="INNER.width" :mask="`url(#${maskId}-inner)`">
                            <path v-for="(part, index) in innerZones" :key="index" :d="part.d" :class="PROGRESS_STROKE[part.color]"
                                :style="part.paint"/>
                        </g>

                        <!-- TARGETS -->
                        <g v-if="!hasRings" stroke-linecap="round">
                            <g v-for="(tick, index) in ticks" :key="index" v-tip="tick.tip">
                                <line :x1="tick.from.x" :y1="tick.from.y" :x2="tick.to.x" :y2="tick.to.y" stroke="transparent" stroke-width="7"/>
                                <line :x1="tick.from.x" :y1="tick.from.y" :x2="tick.to.x" :y2="tick.to.y" stroke-width="2.5"
                                    class="stroke-UI-bg-light dark:stroke-UI-bg-dark"/>
                                <line :x1="tick.from.x" :y1="tick.from.y" :x2="tick.to.x" :y2="tick.to.y" stroke-width="1.25"
                                    class="stroke-UI-text-dark dark:stroke-UI-text-light"/>
                            </g>
                        </g>
                    </svg>

                    <!-- BADGES: hollow until the value gets there, a new one pulses -->
                    <span v-for="(badge, index) in badgeMarks" :key="index" ref="badgeElements" aria-hidden="true" v-tip="badge.tip"
                        class="circle-badge absolute flex w-max rounded-full"
                        :class="[PROGRESS_TEXT[badge.color], { 'opacity-60': !badge.isReached, 'is-current': badge.isCurrent }]" :style="{ ...badgeStyle(badge), ...badge.paint }">
                        <TextPing border position="inline" :text="isDotted ? '' : badge.label" :color="badge.color"
                            :outline="!badge.isReached" :slim="slim || isDotted" :pulse="badge.isCurrent ? 2 : false"
                            :class="isDotted ? '' : slim ? 'min-w-4.5!' : 'min-w-6!'"/>
                    </span>

                    <!-- ENDS OF THE SCALE -->
                    <template v-if="hasLimits">
                        <span v-for="(end, index) in ends" :key="index" aria-hidden="true"
                            class="absolute -translate-x-1/2 leading-none font-semibold tabular-nums opacity-70"
                            :class="slim ? 'text-[length:max(5.5cqw,0.5625rem)]' : 'text-[length:max(7cqw,0.625rem)]'"
                            :style="{ left: `${end.x}%`, top: `${end.y / height * 100}%` }">{{ end.text }}</span>
                    </template>

                    <!-- MIDDLE (sized by the ring) -->
                    <div v-if="!isPie" class="absolute inset-x-0 flex-col-center leading-tight pointer-events-none *:pointer-events-auto"
                        :class="textColor" aria-hidden="true"
                        :style="[textStyle, shape === 'semi' ? { bottom: `${(height - 50) / height * 100}%` } : { top: `${50 / height * 100}%`, transform: 'translateY(-50%)' }]">
                        <!-- number -->
                        <slot :value="shown">
                            <span v-if="valueAt === 'inside'" class="font-bold whitespace-nowrap tabular-nums"
                                :style="{ fontSize: `${fontSize}cqw` }">{{ text }}</span>
                        </slot>

                        <!-- name of the zone -->
                        <span v-if="zoneText" :key="zoneText" class="circle-pop font-bold leading-none whitespace-nowrap"
                            :class="{ 'circle-glow': !hasNumber }" :style="{ fontSize: `${zoneSize}cqw` }">{{ zoneText }}</span>
                        <slot v-if="shape !== 'open'" name="caption"/>
                    </div>

                    <!-- CAPTION IN THE GAP of an open ring -->
                    <div v-if="shape === 'open' && slots.caption"
                        class="absolute inset-x-0 bottom-0 flex-col-center leading-tight text-center"
                        aria-hidden="true"><slot name="caption"/></div>
                </div>
            </div>

            <!-- VALUE BESIDE (the longest one holds the room) -->
            <span v-if="valueAt === 'side'" class="shrink-0 grid tabular-nums opacity-70" aria-hidden="true">
                <span class="invisible col-start-1 row-start-1">{{ longestText }}</span>
                <span class="col-start-1 row-start-1">{{ text }}</span>
            </span>
        </div>

        <!-- LEGEND -->
        <ul v-if="legend && legendItems.length" class="flex flex-wrap justify-center gap-y-1"
            :class="slim ? 'gap-x-3 text-2xs' : 'gap-x-4 text-xs'" aria-hidden="true">
            <li v-for="(item, index) in legendItems" :key="index" class="flex items-center gap-1.5">
                <span class="shrink-0 size-2 rounded-full" :class="PROGRESS_BG[item.color]" :style="item.paint"/>
                <span v-if="item.label">{{ item.label }}</span>
                <span class="tabular-nums opacity-60">{{ item.text }}</span>
            </li>
        </ul>
    </div>
</template>

<style scoped>
    /* the gradient: the colour of the fill, at its start paler or another one */
    .circle-mix { stroke: color-mix(in oklab, currentColor var(--mix), var(--from, var(--color-UI-bg-light))); }
    .dark .circle-mix { stroke: color-mix(in oklab, currentColor var(--mix), var(--from, var(--color-UI-bg-dark))); }

    /* not known how far: a quarter turns, on a part of a ring it goes from end to end */
    .circle-turn { transform-origin: 50px 50px; animation: circle-turn 1.2s linear infinite; }
    .circle-wander { stroke-dasharray: 0.3 1.3; animation: circle-wander 1.6s ease-in-out infinite; }
    @keyframes circle-turn { to { transform: rotate(360deg); } }
    @keyframes circle-wander { from { stroke-dashoffset: 0.3; } to { stroke-dashoffset: -1; } }

    /* the zones inside are drawn first */
    .circle-draw { stroke-dasharray: 1 1; animation: circle-draw 500ms ease-out; }
    @keyframes circle-draw { from { stroke-dashoffset: 1; } to { stroke-dashoffset: 0; } }

    /* the badge of the zone the value is in has a halo, outside the border of the badge */
    .circle-badge { transition: opacity 300ms, box-shadow 300ms; }
    .circle-badge.is-current { box-shadow: 0 0 0 4px color-mix(in srgb, currentColor 35%, transparent); }

    /* the name of a new zone */
    .circle-pop { animation: circle-pop 300ms cubic-bezier(0.2, 1.6, 0.4, 1); }
    .circle-glow { text-shadow: 0 0 0.35em color-mix(in srgb, currentColor 45%, transparent); }
    @keyframes circle-pop { from { opacity: 0; transform: scale(0.5); } }

    /* less motion: everything stands still */
    @media (prefers-reduced-motion: reduce) {
        .circle-badge { transition: none; }
        .circle-turn, .circle-pop, .circle-draw { animation: none; }
        .circle-wander { animation: none; stroke-dashoffset: -0.35; }
    }
</style>
