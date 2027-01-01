<!-- @version 0.1.0 (DataCountdown, work in progress, see utils/componentVersions.ts) -->
<script setup lang="ts">
    import type { PropType } from 'vue';

    // Time left until a moment, counted from the clock (so a sleeping tab does not fall behind). Near the end it turns
    // red; at zero it emits end once
    const props = defineProps({
        until:     { type: Number as PropType<number | null>, default: null, required: false }, // the end as a timestamp (ms); null: no limit
        warnAt:    { type: Number,  default: 60,    required: false }, // seconds left from which it turns red
        label:     { type: String,  default: '',    required: false }, // before the time (default: "Time left", translated)
        hideLabel: { type: Boolean, default: false, required: false }, // only the time (the label stays for screen readers)
        slim:      { type: Boolean, default: false, required: false }, // small text
    });
    const emit = defineEmits<{ (e: 'end'): void }>();

    const { t } = useI18n();

    const now = ref(Date.now());
    const seconds = computed(() => props.until === null ? null : Math.max(0, Math.ceil((props.until - now.value) / 1000)));
    const text = computed(() => seconds.value === null ? t('ui.countdown.noLimit') : formatted(seconds.value));
    const warned = computed(() => seconds.value !== null && seconds.value <= props.warnAt);

    // 65 ⇒ 01:05, 3665 ⇒ 1:01:05
    function formatted(total: number): string {
        const two = (value: number) => String(value).padStart(2, '0');
        const hours = Math.floor(total / 3600);
        const rest = `${two(Math.floor(total % 3600 / 60))}:${two(total % 60)}`;
        return hours ? `${hours}:${rest}` : rest;
    }

    // four times a second, so no second is skipped
    const { pause, resume } = useIntervalFn(() => { now.value = Date.now(); }, 250, { immediate: false });

    // a new end starts it again
    watch(() => props.until, (until) => {
        now.value = Date.now();
        if (until !== null && until > now.value) resume();
        else pause();
    }, { immediate: true });
    watch(seconds, (left, before) => {
        if (left !== 0 || !before) return;
        pause();
        emit('end');
    });
</script>

<template>
    <span role="timer" aria-live="off" :aria-label="`${label || $t('ui.countdown.label')}: ${text}`"
        class="inline-flex items-center gap-2 whitespace-nowrap" :class="slim ? 'text-xs' : 'text-sm'">
        <span v-if="!hideLabel" class="opacity-70" aria-hidden="true">{{ label || $t('ui.countdown.label') }}</span>
        <span class="rounded-md font-semibold tabular-nums transition-300" aria-hidden="true"
            :class="[
                slim ? 'px-1.5 py-0.5' : 'px-2 py-1',
                // near the end: error fill
                warned
                    ? 'bg-UI-error-light/20 dark:bg-UI-error-dark/20 text-UI-error-light dark:text-UI-error-dark'
                    : 'bg-UI-primary-light/10 dark:bg-UI-primary-dark/10 text-UI-primary-light dark:text-UI-primary-dark',
            ]">{{ text }}</span>
    </span>
</template>
