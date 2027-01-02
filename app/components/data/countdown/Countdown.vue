<!-- @version 1.0.0 (DataCountdown, see utils/componentVersions.ts) -->
<script setup lang="ts">
    // Time left until a moment or of a duration, or the time that has passed (up), always counted from the clock, so a
    // sleeping tab does not fall behind. In a line of text, in boxes, in a ring or over a bar. Near the end it changes colour
    // and pulses; at zero it emits end once, and can go on into overtime
    const props = defineProps({
        // time
        until:       { type: [Number, String, Date] as PropType<CountdownMoment | null>, default: null, required: false }, // the end: a timestamp (ms), Date or ISO text; without it and duration: no limit
        duration:    { type: Number as PropType<number | null>, default: null, required: false },                          // seconds to count instead of until; it can be paused
        since:       { type: [Number, String, Date] as PropType<CountdownMoment | null>, default: null, required: false }, // the start; with until for the ring, the bar and scale, with up what it counts from
        up:          { type: Boolean, default: false,     required: false },                                               // a stopwatch: the time that has passed
        overtime:    { type: Boolean, default: false,     required: false },                                               // goes on after zero: -02:15
        clockOffset: { type: Number,  default: 0,         required: false },                                               // ms the server's clock is ahead of this one, for until and since

        // text
        label:       { type: String,  default: '',        required: false },                                               // before the time (default: "Time left", translated)
        hideLabel:   { type: Boolean, default: false,     required: false },                                               // the label only for screen readers
        icon:        { type: String,  default: '',        required: false },                                               // inline: an icon before the time (tabler:clock)
        endText:     { type: String,  default: '',        required: false },                                               // instead of 00:00 when the time is up
        largest:     { type: String as PropType<CountdownUnit>, default: 'day', required: false },                         // the largest unit: day, hour, minute or second (minute: 90:00)
        smallest:    { type: String as PropType<CountdownUnit>, default: 'second', required: false },                      // the smallest unit (minute: 2 h 5 min)
        long:        { type: Boolean, default: false,     required: false },                                               // text: whole names of the units (5 minutes)
        format:      { type: Function as PropType<((seconds: number) => string) | null>, default: null, required: false }, // your own text of the time (not in boxes)

        // warnings
        warnings:    { type: Array as PropType<CountdownWarning[]>, default: () => [{ at: 300, color: 'warning' }, { at: 60, color: 'error' }], required: false }, // { at, color, label }: the colour from so many seconds left
        scale:       { type: Boolean, default: false,     required: false },                                               // from green to red as the time goes by, instead of the colours of the warnings
        pulseAt:     { type: Number,  default: 10,        required: false },                                               // seconds left from which it pulses (0: never)

        // look
        variant:     { type: String as PropType<CountdownVariant>, default: 'inline', required: false },                   // inline, boxes, circle, bar or text (bare, for a sentence)
        color:       { type: String as PropType<ProgressColor>, default: 'primary', required: false },                     // before the warnings
        size:        { type: String,  default: '',        required: false },                                               // circle: width (CSS), default 8rem
        slim:        { type: Boolean, default: false,     required: false },                                               // smaller
        animated:    { type: Boolean, default: true,      required: false },                                               // digits slide, pulses
    });

    // stops a duration or a stopwatch; true at first: it waits for start
    const paused = defineModel<boolean>('paused', { default: false });

    const emit = defineEmits<{
        (e: 'end'): void;
        (e: 'warn', warning: CountdownWarning): void;
    }>();

    const { t } = useI18n();
    const themeStore = useThemeStore();
    const slots = useSlots();
    const isMounted = useMounted();
    const [DefineTime, ReuseTime] = createReusableTemplate(); // the time, the same in every variant

    // #region TIME

        const until = computed(() => countdownMoment(props.until));
        const since = computed(() => countdownMoment(props.since));

        // between moments of the clock, which can not be paused; otherwise it runs on its own
        const isFixed = computed(() => props.up ? since.value !== null : until.value !== null);
        const hasLimit = computed(() => props.up || until.value !== null || props.duration !== null);

        const now = ref(Date.now());
        const appeared = ref(now.value);                // when this count began to be shown
        const begun = ref<number | null>(null);         // own count: when it last went on; null: stands
        const before = ref(0);                          // own count: ms that had passed until then
        const length = ref(0);                          // own count: ms in all

        const passed = computed(() => {
            if (props.up && since.value !== null) return Math.max(now.value + props.clockOffset - since.value, 0);
            return before.value + (begun.value === null ? 0 : now.value - begun.value);
        });
        const left = computed(() => until.value !== null ? until.value - now.value - props.clockOffset : length.value - passed.value);

        const isEnded = computed(() => hasLimit.value && !props.up && left.value <= 0);
        const isOver = computed(() => isEnded.value && props.overtime);
        const isRunning = computed(() => hasLimit.value && (isFixed.value || begun.value !== null) && (!isEnded.value || props.overtime));

        // whole seconds to show; less than 0 in overtime
        const seconds = computed(() => {
            if (props.up) return Math.floor(passed.value / 1000);
            if (left.value > 0) return Math.ceil(left.value / 1000);
            return props.overtime ? -Math.floor(-left.value / 1000) : 0;
        });

        // the whole time, for the ring, the bar and the scale
        const total = computed(() => {
            if (until.value === null) return length.value;
            return Math.max(until.value - (since.value ?? appeared.value + props.clockOffset), 0);
        });
        const shareLeft = computed(() => props.up || !hasLimit.value ? 1 : progressShare(left.value, total.value));

    // #endregion

    // #region WARNINGS

        const warnings = computed(() => [...props.warnings].sort((a, b) => b.at - a.at));

        // how many have been reached; the last of them is in force
        const level = computed(() => props.up || !hasLimit.value ? 0 : warnings.value.filter(({ at }) => seconds.value <= at).length);
        const warning = computed(() => warnings.value[level.value - 1]);

        const isStill = computed(() => !props.animated || motionReduced());
        const isPulsing = computed(() => !isStill.value && !props.up && isRunning.value && !isEnded.value && seconds.value <= props.pulseAt);

    // #endregion

    // #region CLOCKWORK

        let timer: ReturnType<typeof setTimeout> | undefined;
        let hasEnded = false;   // end has been emitted
        let lastLevel = 0;      // warnings that have been emitted
        const spoken = ref(''); // read out by screen readers

        // Waits until the shown time changes: a second, or a minute while seconds are not seen (but not past a warning)
        const schedule = () => {
            clearTimeout(timer);
            if (!isRunning.value) return;
            const isDown = !props.up && left.value > 0;
            const time = Math.abs(props.up ? passed.value : left.value);
            const toNext = (step: number) => isDown ? time % step || step : step - time % step;
            const marks = isDown ? [props.pulseAt, ...props.warnings.map(({ at }) => at)].map((at) => time - at * 1000).filter((wait) => wait > 0) : [];
            const wait = hasSeconds.value ? toNext(1000) : Math.min(toNext(60_000), ...marks);
            timer = setTimeout(tick, wait + 5); // a little later: timers may be early
        };

        // Tells what has happened since the last time
        const report = () => {
            if (isEnded.value && !hasEnded) {
                hasEnded = true;
                spoken.value = props.endText || t('ui.countdown.ended');
                emit('end');
            }
            else if (!isEnded.value) {
                if (hasEnded) spoken.value = ''; // more time was added
                hasEnded = false;
                if (level.value > lastLevel) {
                    spoken.value = spokenText.value;
                    emit('warn', warning.value!);
                }
            }
            lastLevel = level.value;
        };

        // Looks at the clock
        const tick = () => {
            now.value = Date.now();
            report();
            schedule();
        };

        // Begins a new count
        const begin = (duration = props.duration ?? 0) => {
            now.value = Date.now();
            appeared.value = now.value;
            before.value = 0;
            length.value = Math.max(duration, 0) * 1000;
            begun.value = paused.value ? null : now.value;
            hasEnded = false;
            spoken.value = '';
            longest.value = seconds.value;
            lastLevel = level.value; // one that begins under a warning has not reached it just now
        };

        // Starts, or goes on after a pause
        const start = () => { paused.value = false; };

        // Stops for a while
        const pause = () => { paused.value = true; };

        // Starts from the beginning, also with another duration
        const restart = (duration?: number) => {
            paused.value = false;
            begin(duration);
            tick();
        };

        // Adds seconds to a duration (less than 0: takes them away); one that has ended goes on with them
        const add = (more: number) => {
            if (isFixed.value || props.up || props.duration === null) return;
            now.value = Date.now();
            if (isEnded.value && !props.overtime) {
                before.value = length.value;
                begun.value = paused.value ? null : now.value;
            }
            length.value = Math.max(length.value + more * 1000, 0);
            longest.value = Math.max(longest.value, seconds.value);
            tick();
        };

        defineExpose({ start, pause, restart, add, seconds: readonly(seconds), isRunning: readonly(isRunning) });

    // #endregion

    // #region TEXT

        const longest = ref(0); // the most seconds this count has shown: the room it keeps
        watch(seconds, (value) => { if (value > longest.value) longest.value = value; });

        const partsOf = (value: number) => countdownParts(Math.abs(value), props.largest, props.smallest, !props.up && value > 0);
        const parts = computed(() => partsOf(seconds.value));

        // A time as it is written
        const textOf = (value: number) => {
            if (!hasLimit.value) return t('ui.countdown.noLimit');
            if (props.format) return props.format(value);
            const text = props.variant === 'text' ? countdownWords(partsOf(value), intlLocale(), props.long) : countdownClock(partsOf(value), intlLocale());
            return value < 0 ? `-${text}` : text;
        };

        const hasEndText = computed(() => isEnded.value && !isOver.value && (!!props.endText || !!slots.end));
        const text = computed(() => textOf(seconds.value));

        // the longest text keeps its room, so nothing moves while the time goes by
        const longestText = computed(() => {
            const first = textOf(longest.value);
            return (first.length > text.value.length ? first : text.value).replace(/\d/g, '0'); // the widest digit
        });

        // seconds are seen: not in days and hours, or when the smallest unit is larger
        const hasSeconds = computed(() => {
            if (props.format) return true;
            if (props.smallest !== 'second') return false;
            return props.variant !== 'text' || countdownTrim(parts.value).slice(0, 2).some(({ unit }) => unit === 'second');
        });

        const label = computed(() => {
            if (props.label) return props.label;
            if (isOver.value) return t('ui.countdown.overtime');
            return props.up ? t('ui.countdown.passed') : t('ui.countdown.label');
        });
        const spokenText = computed(() => {
            if (hasEndText.value) return props.endText || t('ui.countdown.ended');
            const time = hasLimit.value && !props.format ? countdownWords(parts.value, intlLocale(), true) : text.value;
            return `${label.value}: ${time}`;
        });

        // boxes: units from the largest one this count has had, so none goes away
        const boxes = computed(() => {
            const count = Math.max(countdownTrim(partsOf(longest.value)).length, countdownTrim(parts.value).length, Math.min(parts.value.length, 2));
            return parts.value.slice(-count).map((part) => ({ text: String(part.value).padStart(2, '0'), name: countdownUnitName(part, intlLocale()), unit: part.unit }));
        });

        const slotProps = computed(() => ({ seconds: seconds.value, text: text.value, parts: parts.value, ended: isEnded.value, running: isRunning.value }));

    // #endregion

    // #region LOOK

        const color = computed(() => warning.value?.color ?? props.color);
        const hasScale = computed(() => props.scale && !props.up && hasLimit.value);

        // a bare text keeps the colour of its sentence until the first warning
        const colorClass = computed(() => hasScale.value || (props.variant === 'text' && !warning.value) ? '' : PROGRESS_TEXT[color.value]);
        const colorStyle = computed(() => hasScale.value ? { color: ratingScaleColor(1 - shareLeft.value, themeStore.isDarkMode) } : undefined);

        // the ring and the bar empty; a stopwatch without a duration goes round once a minute
        const progress = computed(() => {
            if (!hasLimit.value) return { value: 1, max: 1 };
            if (!props.up) return { value: shareLeft.value, max: 1 };
            return props.duration ? { value: passed.value / 1000, max: props.duration } : { value: seconds.value % 60, max: 60 };
        });
        const progressLook = computed(() => ({ ...progress.value, color: color.value, scale: hasScale.value, scaleReverse: true, scaleWhole: true, hideLabel: true, animated: props.animated }));

        // in the ring the time is as big as fits (a letter is about 0.62 of its size wide)
        const ringFont = computed(() => `${Math.min(props.slim ? 13 : 18, 68 / (0.62 * (hasEndText.value ? props.endText : longestText.value).length || 1))}cqw`);

    // #endregion

    // a new end, duration or direction is a new count
    watch([until, since, () => props.duration, () => props.up], () => {
        begin();
        if (isMounted.value) tick();
    }, { immediate: true });
    watch(paused, (isPaused) => {
        now.value = Date.now();
        before.value = passed.value;
        begun.value = isPaused ? null : now.value;
        schedule();
    }, { flush: 'sync' });
    watch([() => props.clockOffset, () => props.overtime, hasSeconds, () => props.warnings, () => props.pulseAt], () => { if (isMounted.value) tick(); });

    // timers are slowed down in a hidden tab
    useEventListener(document, 'visibilitychange', () => { if (!document.hidden) tick(); });

    onMounted(tick); // also tells of an end that had passed before
    onBeforeUnmount(() => clearTimeout(timer));
</script>

<template>
    <component :is="variant === 'inline' || variant === 'text' ? 'span' : 'div'" role="timer" aria-live="off" :aria-label="spokenText"
        :class="[
            {
                inline: 'inline-flex items-center gap-2 whitespace-nowrap',
                boxes:  'inline-flex flex-col items-center',
                circle: 'inline-flex flex-col items-center',
                bar:    'flex flex-col w-full min-w-0',
                text:   'whitespace-nowrap tabular-nums',
            }[variant],
            variant === 'text' ? '' : slim ? 'text-xs' : 'text-sm',
            variant === 'inline' || variant === 'text' ? '' : slim ? 'gap-1' : 'gap-1.5',
        ]">
        <!-- THE TIME, or what is instead of it at the end -->
        <DefineTime>
            <slot v-if="hasEndText" name="end">{{ endText }}</slot>
            <slot v-else v-bind="slotProps"><DataCountdownDigits :text="text" :animated="!isStill"/></slot>
        </DefineTime>

        <!-- TEXT -->
        <span v-if="variant === 'text'" aria-hidden="true" class="transition-colors duration-300" :class="[colorClass, { 'countdown-pulse': isPulsing }]" :style="colorStyle"><ReuseTime/></span>

        <!-- INLINE -->
        <template v-else-if="variant === 'inline'">
            <span v-if="!hideLabel" class="opacity-70" aria-hidden="true">{{ label }}</span>
            <span class="inline-flex items-center rounded-md font-semibold tabular-nums bg-current/10 transition-colors duration-300" aria-hidden="true"
                :class="[slim ? 'px-1.5 py-0.5 gap-1' : 'px-2 py-1 gap-1.5', colorClass, { 'countdown-pulse': isPulsing }]" :style="colorStyle">
                <Icon v-if="icon" :name="icon" class="shrink-0" :class="slim ? 'text-sm' : 'text-base'"/>

                <!-- the longest time holds the room -->
                <span class="grid justify-items-center">
                    <span v-if="!hasEndText && !slots.default" class="invisible col-start-1 row-start-1">{{ longestText }}</span>
                    <span class="col-start-1 row-start-1"><ReuseTime/></span>
                </span>
            </span>
        </template>

        <!-- BOXES -->
        <template v-else-if="variant === 'boxes'">
            <span v-if="!hideLabel" class="font-semibold" aria-hidden="true">{{ label }}</span>
            <span v-if="hasEndText || slots.default || !hasLimit" class="font-semibold" :class="[colorClass, slim ? 'text-lg' : 'text-2xl']" :style="colorStyle" aria-hidden="true">
                <ReuseTime/>
            </span>
            <div v-else class="flex items-start" :class="[slim ? 'gap-1.5' : 'gap-2', colorClass, { 'countdown-pulse': isPulsing }]" :style="colorStyle" aria-hidden="true">
                <span v-if="isOver" class="font-bold" :class="slim ? 'text-lg' : 'text-3xl leading-14'">-</span>
                <span v-for="box in boxes" :key="box.unit" class="flex flex-col items-center gap-1" :class="slim ? 'min-w-10' : 'min-w-15'">
                    <span class="flex-center w-full rounded-lg bg-current/10 font-bold tabular-nums transition-colors duration-300" :class="slim ? 'h-8 px-1.5 text-lg' : 'h-14 px-2 text-3xl'">
                        <DataCountdownDigits :text="box.text" :animated="!isStill"/>
                    </span>
                    <span class="text-2xs text-UI-text-dark dark:text-UI-text-light opacity-70">{{ box.name }}</span>
                </span>
            </div>
        </template>

        <!-- CIRCLE -->
        <template v-else-if="variant === 'circle'">
            <span v-if="!hideLabel" class="font-semibold text-center" aria-hidden="true">{{ label }}</span>
            <DataProgressCircle v-bind="progressLook" :size="size" :slim="slim" aria-hidden="true">
                <span class="font-bold tabular-nums whitespace-nowrap" :class="[colorClass, { 'countdown-pulse': isPulsing }]" :style="{ ...colorStyle, fontSize: ringFont }"><ReuseTime/></span>
            </DataProgressCircle>
        </template>

        <!-- BAR -->
        <template v-else>
            <div class="flex items-baseline justify-between gap-3" aria-hidden="true">
                <span v-if="!hideLabel" class="min-w-0 font-semibold wrap-break-word">{{ label }}</span>
                <span class="shrink-0 ml-auto font-semibold tabular-nums transition-colors duration-300" :class="[colorClass, { 'countdown-pulse': isPulsing }]" :style="colorStyle"><ReuseTime/></span>
            </div>
            <DataProgressBar v-bind="progressLook" :slim="slim" aria-hidden="true"/>
        </template>

        <!-- FOR SCREEN READERS: the warnings and the end, not every second -->
        <span class="sr-only" role="status">{{ spoken }}</span>
    </component>
</template>

<style scoped>
    /* the last seconds */
    .countdown-pulse { animation: countdown-pulse 1s ease-in-out infinite; }
    @keyframes countdown-pulse { 50% { opacity: 0.55; } }

    @media (prefers-reduced-motion: reduce) { .countdown-pulse { animation: none; } }
</style>
