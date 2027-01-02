<!-- @version 1.0.1 (DataActivityGrid, see utils/componentVersions.ts) -->
<script setup lang="ts">
    import type { ActivityCell } from './ActivityGridPanel.vue';

    // A calendar of days as small squares, darker where there was more activity: weeks beside each other, below each other,
    // or a small calendar per month. Days can be picked, one or several in a row, with the pointer or the arrow keys (one stop
    // in the tab order)
    const props = defineProps({
        // days
        values:       { type: Object as PropType<Record<string, number>>, default: () => ({}), required: false },      // value per day: { '2027-01-31': 3 }
        kinds:        { type: Array as PropType<ActivityKind[]>, default: () => [], required: false },                 // instead of values: { key, label, values, color } of each kind; the legend turns them on and off
        marks:        { type: Array as PropType<ActivityMark[]>, default: () => [], required: false },                 // signs on days: { date, label, color }
        start:        { type: String,  default: '',       required: false },                                           // first day, 'YYYY-MM-DD' (default: a year before the last)
        end:          { type: String,  default: '',       required: false },                                           // last day (default: today); at most two years are shown
        periods:      { type: [Array, String] as PropType<ActivityPeriod[] | 'years'>, default: () => [], required: false }, // instead of start and end, to choose from: { value, label, start, end }, or 'years'
        today:        { type: String,  default: '',       required: false },                                           // later days are future (default: this device's day)
        sundayFirst:  { type: Boolean, default: false,    required: false },                                           // weeks begin on Sunday

        // colour
        steps:        { type: Array as PropType<number[] | null>, default: null, required: false },                    // least value of each level, growing (default: worked out from the values)
        color:        { type: String as PropType<ProgressColor>, default: 'primary', required: false },                // the most active days; fewer is paler
        scale:        { type: Boolean, default: false,    required: false },                                           // levels go from green to red instead
        scaleReverse: { type: Boolean, default: false,    required: false },                                           // scale and automatic colours: from red to green (more is better)

        // look
        variant:      { type: String as PropType<'weeks' | 'months'>, default: 'weeks', required: false },             // all weeks together, or a small calendar per month
        vertical:     { type: Boolean, default: false,    required: false },                                           // weeks: they go downwards
        monthGap:     { type: Boolean, default: false,    required: false },                                           // weeks: some room between months
        shape:        { type: String as PropType<'square' | 'circle' | 'dot'>, default: 'square', required: false },   // dot: larger with more activity
        fit:          { type: Boolean, default: false,    required: false },                                           // days grow to fill the width
        size:         { type: String,  default: '',       required: false },                                           // width of a day (CSS), with fit the least one
        slim:         { type: Boolean, default: false,    required: false },                                           // smaller days

        // text
        allWeekdays:  { type: Boolean, default: false,    required: false },                                           // weeks in a row: every weekday's name, not every other
        weekNumbers:  { type: Boolean, default: false,    required: false },                                           // numbers of the weeks
        weekTotals:   { type: Boolean, default: false,    required: false },                                           // totals of the weeks: bars under them, or numbers beside them
        monthTotals:  { type: Boolean, default: false,    required: false },                                           // totals beside the months' names
        summary:      { type: Boolean, default: false,    required: false },                                           // total, active days, streaks (in all the values) and the best day
        legend:       { type: Boolean, default: false,    required: false },                                           // less to more under the calendar
        label:        { type: String,  default: '',       required: false },                                           // for screen readers (default: "Activity calendar", translated)
        format:       { type: Function as PropType<((day: ActivityDay) => string) | null>, default: null, required: false }, // a day's text (tooltip, screen readers)
        emptyText:    { type: String,  default: '',       required: false },                                           // when there is no activity (default translated)

        // state
        readonly:     { type: Boolean, default: false,    required: false },                                           // days can't be picked
        pickRange:    { type: Boolean, default: false,    required: false },                                           // several days in a row: drag, Shift, or two taps (v-model:range)
        loading:      { type: Boolean, default: false,    required: false },                                           // an empty calendar that pulses
    });

    const selected = defineModel<string | null>('selected', { default: null });            // the picked day
    const range = defineModel<ActivityRange | null>('range', { default: null });           // the picked days (pickRange)
    const period = defineModel<string | null>('period', { default: null });                // value of the chosen period
    const hiddenKinds = defineModel<string[]>('hiddenKinds', { default: () => [] });       // keys of the kinds that are turned off

    const { t, locale } = useI18n();
    const themeStore = useThemeStore();
    const slots = useSlots();
    const scroller = useTemplateRef<HTMLElement>('scroller');
    const tooltipContent = useTemplateRef<HTMLElement>('tooltipContent');

    const isMonths = computed(() => props.variant === 'months');
    const isDown = computed(() => isMonths.value || props.vertical);

    // #region DATA

        const today = computed(() => props.today || activityDay());
        const language = computed(() => (void locale.value, intlLocale()));

        const allKinds = computed(() => props.kinds.length ? props.kinds : [{ key: 'values', label: '', values: props.values }]);
        const shownKinds = computed(() => allKinds.value.filter((kind) => !props.kinds.length || !hiddenKinds.value.includes(kind.key)));

        // in the order of time, for the arrows
        const periods = computed(() => props.periods === 'years' ? activityYears(allKinds.value, today.value) : [...props.periods].sort((a, b) => a.start.localeCompare(b.start)));
        const currentPeriod = computed(() => periods.value.find((item) => item.value === period.value) ?? activityPeriodNow(periods.value, today.value));
        const periodIndex = computed(() => periods.value.findIndex((item) => item.value === currentPeriod.value?.value));

        const span = computed(() => {
            if (currentPeriod.value) return currentPeriod.value;
            const end = props.end || today.value;
            return { start: props.start || (activityIsDay(end) ? activityMove(end, -364) : ''), end };
        });

        const activity = computed(() => buildActivity(props.loading ? [] : shownKinds.value, span.value.start, span.value.end, { today: today.value, steps: props.steps, marks: props.marks }));
        const panels = computed(() => activityPanels(activity.value.days, { months: isMonths.value, gap: props.monthGap, sundayFirst: props.sundayFirst, locale: language.value }));
        const streaks = computed(() => activityStreaks(shownKinds.value, today.value));
        const isEmpty = computed(() => !props.loading && activity.value.activeDays === 0);

        // Shows another period; what was picked is not in it
        const choosePeriod = (value: string | number | undefined) => {
            if (value === undefined) return;
            selected.value = null;
            range.value = null;
            period.value = String(value);
        };

        // Turns a kind on or off
        const toggleKind = (key: string) => {
            hiddenKinds.value = hiddenKinds.value.includes(key) ? hiddenKinds.value.filter((hidden) => hidden !== key) : [...hiddenKinds.value, key];
        };

    // #endregion

    // #region TEXT

        const longDate = computed(() => new Intl.DateTimeFormat(language.value, { dateStyle: 'long', timeZone: 'UTC' }));
        const shortDate = computed(() => new Intl.DateTimeFormat(language.value, { day: 'numeric', month: 'short', timeZone: 'UTC' }));
        const numbers = computed(() => new Intl.NumberFormat(language.value));

        // names of the weekdays (2024-01-01 was a Monday, 2023-12-31 a Sunday); in a row every other one, downwards one letter
        const weekdays = computed(() => {
            const name = new Intl.DateTimeFormat(language.value, { weekday: isDown.value ? 'narrow' : 'short', timeZone: 'UTC' });
            return Array.from({ length: 7 }, (_, index) => index % 2 && !isDown.value && !props.allWeekdays ? '' : name.format(Date.UTC(2024, 0, index + (props.sundayFirst ? 0 : 1))));
        });

        // A day's text in lines: the caller's, or the date and the value; then its kinds and marks
        const linesOf = (day: ActivityDay): string[] => {
            const date = longDate.value.format(activityTime(day.date));
            const main = props.format ? props.format(day) : day.future ? t('ui.activity.future', { date }) : t('ui.activity.day', { date, count: numbers.value.format(day.value) });
            const parts = props.kinds.length > 1 && !day.future ? day.parts.map((part) => `${part.label}: ${numbers.value.format(part.value)}`) : [];
            return [main, ...parts, ...day.marks.map((mark) => mark.label)];
        };

        const rangeTotal = computed(() => {
            const picked = range.value;
            return picked ? activity.value.days.reduce((sum, day) => sum + (!day.future && day.date >= picked.start && day.date <= picked.end ? day.value : 0), 0) : 0;
        });
        const rangeText = computed(() => range.value ? t('ui.activity.day', {
            date: longDate.value.formatRange(activityTime(range.value.start), activityTime(range.value.end)), count: numbers.value.format(rangeTotal.value),
        }) : '');

        // what is picked, in words
        const pickedText = computed(() => {
            if (props.readonly || props.loading) return '';
            if (props.pickRange) return rangeText.value;
            return selected.value ? cells.value.get(selected.value)?.text ?? '' : '';
        });

        const stats = computed(() => {
            const { total, activeDays, best } = activity.value;
            const list = [
                { label: t('ui.activity.total'),      value: numbers.value.format(total) },
                { label: t('ui.activity.activeDays'), value: numbers.value.format(activeDays) },
                { label: t('ui.activity.streak'),     value: numbers.value.format(streaks.value.current) },
                { label: t('ui.activity.longest'),    value: numbers.value.format(streaks.value.longest) },
                { label: t('ui.activity.best'),       value: best ? `${shortDate.value.format(activityTime(best.date))} · ${numbers.value.format(best.value)}` : '–' },
            ];
            return props.loading ? list.map((stat) => ({ ...stat, value: '–' })) : list;
        });

        const gridLabel = computed(() => props.label || t('ui.activity.label'));

        // a calendar that is only looked at is one picture: its totals and marks in words
        const pictureLabel = computed(() => [
            gridLabel.value, `${t('ui.activity.total')}: ${stats.value[0]!.value}`, `${t('ui.activity.activeDays')}: ${stats.value[1]!.value}`,
            ...activity.value.days.flatMap((day) => day.marks.map((mark) => `${shortDate.value.format(activityTime(day.date))} ${mark.label}`)),
        ].join(', '));

    // #endregion

    // #region COLOURS

        const PALEST = 30;  // % of the colour on the first level
        const EMPTY = 10;   // % of it on a day without activity
        const STRONG = 60;  // from this % on the text on it is that of a filled button

        const kindColors = computed(() => new Map(progressPaint(props.kinds, props.scaleReverse).map((kind) => [kind.key, progressCssColor(kind, themeStore.isDarkMode)])));
        const mix = (color: string, percent: number) => percent >= 100 ? color : `color-mix(in srgb, ${color} ${Math.round(percent)}%, transparent)`;

        // How far a level is from the first (0) to the last one (1)
        const placeOf = (level: number) => activity.value.steps.length > 1 ? (level - 1) / (activity.value.steps.length - 1) : 1;

        // How much of the colour a level has; the scale and the dots show the amount in another way
        const strengthOf = (level: number) => props.scale || props.shape === 'dot' ? 100 : PALEST + (100 - PALEST) * placeOf(level);

        // The background of a level, in the colours of the day's kinds when there are several. A dot (its size in %) is cut out of
        // the middle, so they share only that part
        const fillOf = (level: number, parts: ActivityDay['parts'] = [], dot = 100): string => {
            const hasKinds = props.kinds.length > 0 && !props.scale;
            const own = hasKinds || props.scale ? 'currentColor' : progressCssColor({ color: props.color }, themeStore.isDarkMode);
            if (level === 0) return mix(own, EMPTY);
            if (props.scale) return ratingScaleColor(props.scaleReverse ? 1 - placeOf(level) : placeOf(level), themeStore.isDarkMode);
            if (!hasKinds || !parts.length) return mix(own, strengthOf(level));

            const colors = parts.map((part) => mix(kindColors.value.get(part.key)!, strengthOf(level)));
            if (parts.length === 1) return colors[0]!;
            const whole = parts.reduce((sum, part) => sum + part.value, 0);
            let at = (100 - dot) / 2;
            return `linear-gradient(to top, ${parts.map((part, index) => `${colors[index]} ${at}% ${at = Math.round((at + part.value / whole * dot) * 10) / 10}%`).join(', ')})`;
        };

        // The size of a dot (%): its area grows with the share
        const dotOf = (share: number) => share > 0 ? Math.round(30 + 70 * Math.sqrt(Math.min(share, 1))) : 20;

        // the look and the text of every day, kept until the data, the theme or the language changes (not when one is picked)
        const cells = computed(() => new Map(activity.value.days.map((day): [string, ActivityCell] => {
            const dot = dotOf(activity.value.max ? day.value / activity.value.max : 0);
            return [day.date, {
                day, dot, text: linesOf(day).join(', '), fill: day.future ? '' : fillOf(day.level, day.parts, props.shape === 'dot' ? dot : 100),
                strong: !day.future && day.level > 0 && (props.shape === 'dot' ? dot : strengthOf(day.level)) >= STRONG,
            }];
        })));

        const levels = computed(() => [0, ...activity.value.steps].map((step, level) => ({
            fill: fillOf(level), dot: dotOf(level / activity.value.steps.length), text: level ? `≥ ${numbers.value.format(step)}` : '0',
        })));
        const hasFuture = computed(() => activity.value.days.some((day) => day.future));

        const cellSize = computed(() => props.size || (isMonths.value ? (props.slim ? '1.25rem' : '1.75rem') : (props.slim ? '0.625rem' : '0.75rem')));

        // months side by side, as many as fit
        const panelsStyle = computed(() => ({
            '--activity-cell': cellSize.value,
            ...(isMonths.value && props.fit && { gridTemplateColumns: `repeat(auto-fill, minmax(min(100%, calc(7 * ${cellSize.value} + ${props.weekNumbers || props.weekTotals ? 4 : 2}rem)), 1fr))` }),
        }));

    // #endregion

    // #region PICKING

        const canPick = computed(() => !props.readonly && !props.loading);
        const isPickable = (date: string | undefined): date is string => !!date && canPick.value && cells.value.get(date)?.day.future === false;

        const picked = computed<ActivityRange | null>(() => {
            if (!canPick.value) return null;
            if (props.pickRange) return range.value;
            return selected.value ? { start: selected.value, end: selected.value } : null;
        });

        let anchor: string | null = null;           // the day a range starts from
        let dragFrom: string | null = null;         // pressed there, until the button is let go
        let hasDragged = false;
        const cursor = ref<string | null>(null);    // the day reached last

        // the day Tab stops at: the one reached last, the picked one, else the last
        const tabStop = computed(() => [picked.value && cursor.value, picked.value?.end].find((date) => isPickable(date ?? undefined))
            ?? activity.value.days.findLast((day) => !day.future)?.date ?? '');

        // The day under an event
        const dateOf = (event: Event) => (event.target as HTMLElement).closest<HTMLElement>('[data-date]')?.dataset.date;

        // Picks the days from the anchor to this one
        const extendTo = (date: string) => {
            range.value = activityRange(anchor ?? date, date);
            cursor.value = date;
        };

        // Picks one day (a range of one), from which a range can go on
        const pickOne = (date: string) => {
            anchor = date;
            cursor.value = date;
            if (props.pickRange) range.value = { start: date, end: date };
            else selected.value = date;
        };

        // A click picks a day, or lets go of the only picked one; with Shift, or the second tap of a finger, it picks up to there
        const onClick = (event: MouseEvent) => {
            const date = dateOf(event);
            if (hasDragged) { hasDragged = false; return; }
            if (!isPickable(date)) return;
            const isOne = picked.value?.start === picked.value?.end;
            if (isOne && picked.value?.start === date) {
                selected.value = null;
                range.value = null;
                return;
            }
            const isSecondTap = (event as PointerEvent).pointerType === 'touch' && isOne;
            if (props.pickRange && range.value && (event.shiftKey || isSecondTap)) {
                anchor ??= range.value.start;
                extendTo(date);
            } else pickOne(date);
        };

        // A range can be dragged with a mouse or a pen; a finger scrolls
        const onPointerdown = (event: PointerEvent) => {
            hasDragged = false;
            const date = dateOf(event);
            if (props.pickRange && event.button === 0 && !event.shiftKey && event.pointerType !== 'touch' && isPickable(date)) dragFrom = date;
        };
        useEventListener(window, ['pointerup', 'pointercancel'], () => { dragFrom = null; });

        // The arrow keys go to the day beside, Home and End to the first and the last; with Shift a range grows
        const onKeydown = async (event: KeyboardEvent) => {
            hasDragged = false;
            const from = dateOf(event);
            if (!from || !canPick.value) return;
            const [beside, below] = isDown.value ? [1, 7] : [7, 1];
            const moves: Record<string, number> = { ArrowLeft: -beside, ArrowRight: beside, ArrowUp: -below, ArrowDown: below };
            const past = activity.value.days.filter((day) => !day.future);
            const to = event.key === 'Home' ? past[0]?.date : event.key === 'End' ? past.at(-1)?.date : moves[event.key] ? activityMove(from, moves[event.key]!) : undefined;
            if (!to) return;
            event.preventDefault();
            if (!isPickable(to)) return;
            if (props.pickRange && event.shiftKey) {
                if (!range.value) anchor = from;
                anchor ??= range.value!.start;
                extendTo(to);
            } else pickOne(to);
            await nextTick();
            elementOf(to)?.focus();
        };

    // #endregion

    // #region TOOLTIP: one for all days, its text is made only when it is needed

        const tipDay = shallowRef<ActivityDay | null>(null);
        let tipElement: HTMLElement | null = null;

        const escapeText = (text: string) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;');

        // Hides the tooltip when it belongs to a day
        const hideTip = () => {
            if (tipElement && tooltipOwner.value === tipElement) setTooltip();
            tipElement = null;
        };

        // Over a day: shows its tooltip, or takes it into the dragged range
        const onPointerover = async (event: PointerEvent) => {
            const element = (event.target as HTMLElement).closest<HTMLElement>('[data-date]');
            if (element === tipElement) return;
            hideTip();
            const cell = cells.value.get(element?.dataset.date ?? '');
            if (!element || !cell || props.loading) return;
            tipElement = element;

            if (dragFrom && (hasDragged || cell.day.date !== dragFrom) && isPickable(cell.day.date)) {
                hasDragged = true;
                anchor = dragFrom;
                extendTo(cell.day.date);
                setTooltip(escapeText(rangeText.value), undefined, undefined, undefined, element);
                return;
            }
            let content = linesOf(cell.day).map(escapeText).join('<br>');
            if (slots.tooltip) {
                tipDay.value = cell.day;
                await nextTick();
                if (tipElement !== element) return; // already over another one
                content = tooltipContent.value?.innerHTML ?? '';
            }
            setTooltip(content, undefined, undefined, undefined, element);
        };

        onBeforeUnmount(hideTip);

    // #endregion

    // #region SCROLL

        // The element of a day
        const elementOf = (date: string) => scroller.value?.querySelector<HTMLElement>(`[data-date="${date}"]`) ?? null;

        // Scrolls the calendar (not the page) so that the day is in the middle
        const scrollToDay = (date: string) => {
            const box = scroller.value;
            const day = elementOf(date)?.getBoundingClientRect();
            if (!box || !day) return;
            const view = box.getBoundingClientRect();
            box.scrollLeft += day.left + day.width / 2 - view.left - view.width / 2;
        };

        // a calendar wider than its place begins at the picked day, or at the last one that is not future
        const scrollToStart = () => scrollToDay(tabStop.value);
        let shownWidth = 0;
        useResizeObserver(scroller, ([entry]) => {
            const width = Math.round(entry?.contentRect.width ?? 0);
            if (width !== shownWidth) scrollToStart(); // also when it appears
            shownWidth = width;
        });
        watch(() => [span.value.start, span.value.end, props.variant, props.vertical, cellSize.value], scrollToStart, { flush: 'post' });

    // #endregion

    defineExpose({ scrollToDay });
</script>

<template>
    <div class="flex flex-col gap-3 min-w-0 max-w-full text-2xs" :class="{ 'w-full': fit }" :aria-busy="loading || undefined">
        <!-- PERIODS -->
        <div v-if="periods.length" class="flex items-center gap-1 min-w-0 max-w-full">
            <ButtonsButton icon slim outline color="neutral" :disabled="periodIndex <= 0" :aria-label="$t('ui.activity.previous')" v-tip="$t('ui.activity.previous')" @click="choosePeriod(periods[periodIndex - 1]?.value)">
                <Icon name="tabler:chevron-left" class="text-base" aria-hidden="true"/>
            </ButtonsButton>
            <ButtonsTabs :model-value="currentPeriod?.value" :tabs="periods.map(({ value, label: name }) => ({ value, label: name }))" slim :menu="false" :label="$t('ui.activity.period')" class="min-w-0" @update:model-value="choosePeriod"/>
            <ButtonsButton icon slim outline color="neutral" :disabled="periodIndex >= periods.length - 1" :aria-label="$t('ui.activity.next')" v-tip="$t('ui.activity.next')" @click="choosePeriod(periods[periodIndex + 1]?.value)">
                <Icon name="tabler:chevron-right" class="text-base" aria-hidden="true"/>
            </ButtonsButton>
        </div>

        <!-- SUMMARY -->
        <dl v-if="summary" class="flex flex-wrap gap-x-6 gap-y-2">
            <div v-for="stat in stats" :key="stat.label" class="flex flex-col-reverse">
                <dt class="opacity-60 whitespace-nowrap">{{ stat.label }}</dt>
                <dd class="text-base font-semibold whitespace-nowrap">{{ stat.value }}</dd>
            </div>
        </dl>

        <!-- CALENDAR -->
        <div ref="scroller" class="overflow-x-auto pb-1 scrollbar-size-1.25">
            <div :role="canPick ? 'group' : 'img'" :aria-label="canPick ? gridLabel : loading ? $t('ui.activity.loading') : pictureLabel" :style="panelsStyle"
                class="p-0.5" :class="[
                    fit ? 'w-full' : isMonths ? '' : 'w-max',
                    isMonths ? (fit ? 'grid gap-x-5 gap-y-4' : 'flex flex-wrap gap-x-5 gap-y-4') : '',
                    { 'select-none': pickRange, 'animate-pulse motion-reduce:animate-none': loading },
                ]"
                @click="onClick" @pointerdown="onPointerdown" @pointerover="onPointerover" @pointerleave="hideTip" @keydown="onKeydown">
                <DataActivityGridPanel v-for="panel in panels" :key="panel.key" :panel="panel" :cells="cells" :picked="picked" :tab-stop="tabStop" :pickable="canPick" :down="isDown" :is-month="isMonths"
                    :fit="fit" :shape="shape" :weekdays="weekdays" :week-numbers="weekNumbers" :week-totals="weekTotals && !loading" :month-totals="monthTotals && !loading">
                    <template v-if="$slots.day" #day="{ day }"><slot name="day" :day="day"/></template>
                </DataActivityGridPanel>
            </div>
        </div>

        <!-- UNDER IT -->
        <div v-if="legend || kinds.length || isEmpty || pickedText || $slots.default" class="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
            <slot :total="activity.total" :active-days="activity.activeDays" :streak="streaks.current" :longest-streak="streaks.longest" :best="activity.best" :range-total="rangeTotal" :text="pickedText">
                <p v-if="isEmpty || pickedText" class="text-xs opacity-70">{{ pickedText || emptyText || $t('ui.activity.empty') }}</p>
            </slot>

            <!-- KINDS -->
            <div v-if="kinds.length" role="group" :aria-label="$t('ui.activity.kinds')" class="flex flex-wrap items-center gap-1">
                <button v-for="kind in kinds" :key="kind.key" type="button" :aria-pressed="!hiddenKinds.includes(kind.key)"
                    class="flex items-center gap-1.5 px-1.5 py-1 rounded-md cursor-pointer outline-none hover:bg-UI-bg-dark/5 dark:hover:bg-UI-bg-light/5 focus-visible:ring-2 ring-UI-primary-light dark:ring-UI-primary-dark transition-300"
                    :class="{ 'opacity-50 line-through': hiddenKinds.includes(kind.key) }" @click="toggleKind(kind.key)">
                    <span class="size-3 rounded-xs" :style="{ background: scale ? 'currentColor' : kindColors.get(kind.key) }" aria-hidden="true"/>{{ kind.label }}
                </button>
            </div>

            <!-- LEGEND -->
            <div v-if="legend" class="flex flex-wrap items-center gap-x-4 gap-y-1 ml-auto" aria-hidden="true">
                <span v-if="hasFuture" class="flex items-center gap-1.5"><span class="size-3 rounded-xs border border-dashed border-UI-bg-dark/25 dark:border-UI-bg-light/25"/><span class="opacity-60">{{ $t('ui.activity.futureDays') }}</span></span>
                <span class="flex items-center gap-1">
                    <span class="mr-1 opacity-60">{{ $t('ui.activity.less') }}</span>
                    <span v-for="(level, index) in levels" :key="index" class="relative size-3" v-tip="level.text">
                        <span class="absolute" :class="shape === 'square' ? 'inset-0 rounded-xs' : 'activity-dot -inset-px'" :style="{ background: level.fill, '--dot': shape === 'dot' ? level.dot / 100 : 1 }"/>
                    </span>
                    <span class="ml-1 opacity-60">{{ $t('ui.activity.more') }}</span>
                </span>
            </div>
        </div>

        <span class="sr-only" role="status">{{ pickRange ? pickedText : '' }}</span>
        <!-- the tooltip slot is drawn here, and its HTML goes into the app tooltip -->
        <div v-if="$slots.tooltip" ref="tooltipContent" class="hidden"><slot v-if="tipDay" name="tooltip" :day="tipDay" :text="linesOf(tipDay).join(', ')"/></div>
    </div>
</template>

<style scoped>
    /* the same circle as in the calendar (ActivityGridPanel) */
    .activity-dot { clip-path: circle(calc((50% - 1px) * var(--dot))); }
</style>
