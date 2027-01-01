<!-- @version 0.1.0 (DataActivityGrid, work in progress, see utils/componentVersions.ts) -->
<script lang="ts">
    // the fill of a day per level (module-level: built once)
    const LEVEL_CLASSES = [
        'bg-UI-primary-light/10 dark:bg-UI-primary-dark/10',
        'bg-UI-primary-light/30 dark:bg-UI-primary-dark/30',
        'bg-UI-primary-light/50 dark:bg-UI-primary-dark/50',
        'bg-UI-primary-light/75 dark:bg-UI-primary-dark/75',
        'bg-UI-primary-light dark:bg-UI-primary-dark',
    ];
</script>

<script setup lang="ts">
    import type { PropType } from 'vue';

    // A calendar of days as small squares (columns are weeks from Monday), darker where there was more activity. A day can be
    // picked with a click or the arrow keys (one stop in the tab order)
    const props = defineProps({
        values: { type: Object as PropType<Record<string, number>>, default: () => ({}), required: false }, // value per day: { '2027-01-31': 3 }
        start:  { type: String, required: true },                                                // first day, 'YYYY-MM-DD'
        end:    { type: String, required: true },                                                // last day (up to two years)
        today:  { type: String, default: '', required: false },                                  // later days are future (default: this device's day)
        steps:  { type: Array as PropType<number[]>, default: () => [1, 2, 3, 4], required: false }, // least value of each of the four levels
        format: { type: Function as PropType<(day: ActivityDay) => string>, default: null, required: false }, // a day's text (tooltip)
        legend: { type: Boolean, default: false, required: false },                              // less to more under the calendar
    });
    const selected = defineModel<string | null>('selected', { default: null }); // the picked day

    const { t, locale } = useI18n();
    const grid = useTemplateRef<HTMLElement>('grid');

    const activity = computed(() => buildActivity(props.values, props.start, props.end, {
        today: props.today || undefined, steps: props.steps, locale: (void locale.value, intlLocale()),
    }));
    // Mon, Wed, Fri, Sun in the current language (2024-01-01 was a Monday)
    const weekdays = computed(() => {
        void locale.value;
        const name = new Intl.DateTimeFormat(intlLocale(), { weekday: 'short', timeZone: 'UTC' });
        return Array.from({ length: 7 }, (_, index) => index % 2 ? '' : name.format(Date.UTC(2024, 0, index + 1)));
    });
    const columns = computed(() => ({ gridTemplateColumns: `repeat(${activity.value.weeks.length}, 0.75rem)` }));

    // the days that can be picked, and the one Tab stops at: the picked one, else the last
    const pickable = computed(() => activity.value.weeks.flat().filter((day) => !day.outside && !day.future).map((day) => day.date));
    const tabStop = computed(() => selected.value && pickable.value.includes(selected.value) ? selected.value : pickable.value.at(-1));

    // A day's text: the caller's, else the date and the value
    function textOf(day: ActivityDay): string {
        if (props.format) return props.format(day);
        const date = new Date(`${day.date}T00:00:00Z`).toLocaleDateString(intlLocale(), { dateStyle: 'long', timeZone: 'UTC' });
        return day.future ? t('ui.activity.future', { date }) : t('ui.activity.day', { date, count: day.value.toLocaleString(intlLocale()) });
    }

    // The arrow keys pick the day beside (a week left or right, a day up or down), Home and End the first and the last
    async function onKeydown(event: KeyboardEvent): Promise<void> {
        const days: Record<string, number> = { ArrowLeft: -7, ArrowRight: 7, ArrowUp: -1, ArrowDown: 1 };
        const from = (event.target as HTMLElement).dataset.date;
        if (!from) return;
        const to = event.key === 'Home' ? pickable.value[0] : event.key === 'End' ? pickable.value.at(-1)
            : days[event.key] ? activityMove(from, days[event.key]!) : undefined;
        if (!to) return;
        event.preventDefault();
        if (!pickable.value.includes(to)) return;
        selected.value = to;
        await nextTick();
        grid.value?.querySelector<HTMLElement>(`[data-date="${to}"]`)?.focus();
    }
</script>

<template>
    <div class="flex flex-col gap-2 min-w-0 max-w-full text-2xs">
        <div class="overflow-x-auto pb-2 scrollbar-size-1.25">
            <div class="flex flex-col gap-1.5 w-max p-0.5">
                <!-- MONTHS -->
                <div class="grid gap-0.75 ml-9 opacity-60" :style="columns" aria-hidden="true">
                    <span v-for="month in activity.months" :key="month.column" class="w-0 whitespace-nowrap" :style="{ gridColumn: month.column + 1 }">{{ month.label }}</span>
                </div>

                <div class="flex gap-2">
                    <!-- WEEKDAYS -->
                    <div class="grid grid-rows-[repeat(7,0.75rem)] gap-0.75 w-7 shrink-0 opacity-60" aria-hidden="true">
                        <span v-for="(day, index) in weekdays" :key="index" class="flex items-center">{{ day }}</span>
                    </div>

                    <!-- DAYS -->
                    <div ref="grid" role="group" :aria-label="$t('ui.activity.label')" class="grid grid-flow-col grid-rows-[repeat(7,0.75rem)] auto-cols-[0.75rem] gap-0.75" @keydown="onKeydown">
                        <template v-for="day in activity.weeks.flat()" :key="day.date">
                            <span v-if="day.outside" aria-hidden="true"/>
                            <span v-else-if="day.future" role="img" :aria-label="textOf(day)" v-tip="textOf(day)"
                                class="rounded-xs border border-dashed border-UI-bg-dark/25 dark:border-UI-bg-light/25"/>
                            <button v-else type="button" :data-date="day.date" :tabindex="day.date === tabStop ? 0 : -1"
                                :aria-label="textOf(day)" :aria-pressed="day.date === selected" v-tip="textOf(day)"
                                class="rounded-xs cursor-pointer outline-none transition-150 hover:ring-2 focus-visible:ring-2 ring-UI-primary-light dark:ring-UI-primary-dark"
                                :class="[LEVEL_CLASSES[Math.min(day.level, 4)], { 'ring-2': day.date === selected }]"
                                @click="selected = day.date === selected ? null : day.date"/>
                        </template>
                    </div>
                </div>
            </div>
        </div>

        <div v-if="legend || $slots.default" class="flex flex-wrap items-center justify-between gap-2">
            <slot :total="activity.total" :active-days="activity.activeDays"/>
            <!-- LEGEND -->
            <div v-if="legend" class="flex items-center gap-1 ml-auto" aria-hidden="true">
                <span class="mr-1 opacity-60">{{ $t('ui.activity.less') }}</span>
                <span v-for="(level, index) in LEVEL_CLASSES" :key="index" class="size-3 rounded-xs" :class="level"/>
                <span class="ml-1 opacity-60">{{ $t('ui.activity.more') }}</span>
            </div>
        </div>
    </div>
</template>
