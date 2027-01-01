<!-- @version 0.1.0 (DataProgressBar, work in progress, see utils/componentVersions.ts) -->
<script setup lang="ts">
    import type { PropType } from 'vue';

    // A value on a horizontal scale: a filled bar in one colour, or a red to green scale that the value uncovers, with an
    // optional marker that carries the number
    const props = defineProps({
        // value
        value:    { type: Number, required: true }, // where it stands now
        max:      { type: Number,  default: 100,   required: false }, // the end of the scale
        decimals: { type: Number,  default: 0,     required: false }, // decimals of the shown number
        label:    { type: String,  default: '',    required: false }, // what it measures (for screen readers)

        // look
        color:    { type: String as PropType<ProgressColor>, default: 'primary', required: false }, // the fill without scale
        scale:    { type: Boolean, default: false, required: false }, // red to orange to green along the bar
        marker:   { type: Boolean, default: false, required: false }, // a pointer with the number at the value
        limits:   { type: Boolean, default: false, required: false }, // 0 and max beside the bar
        slim:     { type: Boolean, default: false, required: false }, // thinner
        animated: { type: Boolean, default: true,  required: false }, // moves to the value
    });

    // fills up from zero when it appears, then moves to each new value
    const target = ref(0);
    const shown = useTransition(target, { duration: PROGRESS_MS, easing: [0.45, 0, 0.55, 1], disabled: computed(() => !props.animated || motionReduced()) });
    onMounted(() => { target.value = props.value; });
    watch(() => props.value, (value) => { target.value = value; });

    const share = computed(() => progressShare(shown.value, props.max));
    // A number in the current language
    const text = (value: number) => value.toLocaleString(intlLocale(), { minimumFractionDigits: props.decimals, maximumFractionDigits: props.decimals });
</script>

<template>
    <div class="flex items-center gap-2 w-full" :class="[slim ? 'text-xs' : 'text-sm', marker ? 'py-6' : '']">
        <span v-if="limits" class="font-semibold tabular-nums opacity-70" aria-hidden="true">{{ text(0) }}</span>

        <div class="relative grow min-w-0" role="progressbar" :aria-label="label || undefined" aria-valuemin="0" :aria-valuemax="max"
            :aria-valuenow="value" :aria-valuetext="`${text(value)} / ${text(max)}`">
            <!-- TRACK AND FILL -->
            <div class="overflow-hidden rounded-full bg-UI-bg-dark/10 dark:bg-UI-bg-light/10" :class="slim ? 'h-1.5' : 'h-3'">
                <div v-if="scale" class="wh-full bg-linear-to-r from-UI-error-light via-UI-warning-light to-UI-confirm-light
                        dark:from-UI-error-dark dark:via-UI-warning-dark dark:to-UI-confirm-dark"
                    :style="{ clipPath: `inset(0 ${(1 - share) * 100}% 0 0)` }"/>
                <div v-else class="h-full rounded-full" :class="PROGRESS_BG[color]" :style="{ width: `${share * 100}%` }"/>
            </div>

            <!-- MARKER -->
            <div v-if="marker" class="absolute inset-y-0 flex justify-center w-0" :style="{ left: `${share * 100}%` }" aria-hidden="true">
                <span class="absolute bottom-full mb-1 font-bold tabular-nums">{{ text(shown) }}</span>
                <Icon name="tabler:triangle-filled" class="absolute top-full mt-1 text-xs text-UI-primary-light dark:text-UI-primary-dark"/>
            </div>
        </div>

        <span v-if="limits" class="font-semibold tabular-nums opacity-70" aria-hidden="true">{{ text(max) }}</span>
    </div>
</template>
