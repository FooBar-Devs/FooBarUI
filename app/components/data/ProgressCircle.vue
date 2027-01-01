<!-- @version 0.1.0 (DataProgressCircle, work in progress, see utils/componentVersions.ts) -->
<script setup lang="ts">
    import type { PropType } from 'vue';

    // A value as a ring with the number in the middle. With segments a thin inner ring shows the parts of the scale
    // (grades, limits) and the number takes the colour of the part it is in
    const props = defineProps({
        // value
        value:    { type: Number, required: true }, // where it stands now
        max:      { type: Number,  default: 100,  required: false }, // a full ring (a value above it stays full, the number shows it)
        decimals: { type: Number,  default: 0,    required: false }, // decimals of the number
        suffix:   { type: String,  default: '%',  required: false }, // after the number
        label:    { type: String,  default: '',   required: false }, // what it measures (for screen readers)

        // look
        size:     { type: String,  default: '8rem', required: false }, // width and height (CSS)
        color:    { type: String as PropType<ProgressColor>, default: 'primary', required: false },         // the ring
        segments: { type: Array as PropType<ProgressSegment[]>, default: () => [], required: false },       // parts of the scale: { to, color }
        animated: { type: Boolean, default: true, required: false }, // fills up to the value
    });

    const RING = { radius: 42, width: 10 };     // in the 100 × 100 drawing
    const SCALE = { radius: 33, width: 3 };

    // fills up from zero when it appears, then moves to each new value
    const target = ref(0);
    const shown = useTransition(target, { duration: PROGRESS_MS, easing: [0.45, 0, 0.55, 1], disabled: computed(() => !props.animated || motionReduced()) });
    onMounted(() => { target.value = props.value; });
    watch(() => props.value, (value) => { target.value = value; });

    const parts = computed(() => progressParts(props.segments, props.max));
    const textColor = computed(() => props.segments.length ? PROGRESS_TEXT[progressColorOf(shown.value, props.segments, props.color)] : '');
    const number = computed(() => shown.value.toLocaleString(intlLocale(), { minimumFractionDigits: props.decimals, maximumFractionDigits: props.decimals }));
</script>

<template>
    <div class="relative shrink-0 max-w-full aspect-square" :style="{ width: size, containerType: 'inline-size' }" role="progressbar"
        :aria-label="label || undefined" aria-valuemin="0" :aria-valuemax="max" :aria-valuenow="value">
        <!-- RINGS (pathLength 1: dashes are shares of the whole) -->
        <svg viewBox="0 0 100 100" class="wh-full -rotate-90 fill-none" aria-hidden="true">
            <circle cx="50" cy="50" :r="RING.radius" :stroke-width="RING.width" class="stroke-UI-bg-dark/10 dark:stroke-UI-bg-light/10"/>
            <circle v-if="shown > 0" cx="50" cy="50" :r="RING.radius" :stroke-width="RING.width" pathLength="1" :class="PROGRESS_STROKE[color]"
                :stroke-dasharray="`${progressShare(shown, max)} 1`"/>
            <circle v-for="(part, index) in parts" :key="index" cx="50" cy="50" :r="SCALE.radius" :stroke-width="SCALE.width" pathLength="1"
                :class="PROGRESS_STROKE[part.color]" :stroke-dasharray="`${part.size} 1`" :stroke-dashoffset="-part.start"/>
        </svg>

        <!-- NUMBER (sized by the ring) -->
        <div class="absolute inset-0 flex-col-center leading-tight" :class="textColor" aria-hidden="true">
            <slot :value="shown">
                <span class="text-[length:18cqw] font-bold tabular-nums">{{ number }}{{ suffix }}</span>
            </slot>
            <slot name="caption"/>
        </div>
    </div>
</template>
