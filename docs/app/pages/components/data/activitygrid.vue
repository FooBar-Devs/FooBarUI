<script setup lang="ts">
    const tabsOf = (values: readonly string[]) => values.map((value) => ({ value, label: value }));

    // #region EXAMPLE DATA

        const today = activityDay();
        const start = activityMove(today, -200);
        const end = activityMove(today, 30);

        // Repeatable example values: calmer weekends and some empty weeks
        const sample = (seed: number, days: number, most: number) => Object.fromEntries(Array.from({ length: days }, (_, index) => {
            const date = activityMove(today, -index);
            const noise = Math.abs(Math.sin(index * 12.9898 + seed) * 43758.5453) % 1;
            const isQuiet = index % 7 > 4 || Math.floor(index / 7) % 9 === 4;
            return [date, Math.max(0, Math.round((noise - (isQuiet ? 0.75 : 0.3)) * most * 1.4))];
        }));

        const values = sample(1, 900, 12);
        const kinds: ActivityKind[] = [
            { key: 'exams',      label: 'Exams',            values: sample(2, 900, 5), color: 'primary' },
            { key: 'challenges', label: 'Daily challenges', values: sample(3, 900, 4), color: 'confirm' },
        ];
        const marks: ActivityMark[] = [
            { date: activityMove(today, 12),  label: 'Exam: Programming', color: 'error' },
            { date: activityMove(today, -30), label: 'Start of the project' },
        ];
        const semesters: ActivityPeriod[] = [
            { value: 'spring', label: 'Last semester', start: activityMove(today, -270), end: activityMove(today, -121) },
            { value: 'autumn', label: 'This semester', start: activityMove(today, -120), end: activityMove(today, 30) },
        ];
        // average grade of a day, 1 to 5
        const grades = Object.fromEntries(Object.entries(sample(5, 120, 5)).map(([date, value]) => [date, Math.min(value, 5)]));

        const day = ref<string | null>(null);
        const days = ref<ActivityRange | null>({ start: activityMove(today, -18), end: activityMove(today, -9) });

    // #endregion

    // #region LIVE EXAMPLE

        const COLORS: ProgressColor[] = ['primary', 'secondary', 'confirm', 'warning', 'error'];

        const time = ref<'200 days' | 'years' | 'semesters'>('200 days');
        const hasKinds = ref(false);
        const hasMarks = ref(true);
        const hasData = ref(true);
        const loading = ref(false);

        const variant = ref<'weeks' | 'months'>('weeks');
        const shape = ref<'square' | 'circle' | 'dot'>('square');
        const vertical = ref(false);
        const monthGap = ref(false);
        const fit = ref(false);
        const slim = ref(false);

        const color = ref<ProgressColor>('primary');
        const ownSteps = ref(false);
        const scale = ref(false);
        const scaleReverse = ref(false);

        const summary = ref(true);
        const legend = ref(true);
        const allWeekdays = ref(false);
        const weekNumbers = ref(false);
        const weekTotals = ref(false);
        const monthTotals = ref(false);
        const sundayFirst = ref(false);

        const picking = ref<'day' | 'range' | 'readonly'>('day');
        const selected = ref<string | null>(null);
        const range = ref<ActivityRange | null>(null);

        const periods = computed(() => time.value === 'years' ? 'years' as const : time.value === 'semesters' ? semesters : []);

    // #endregion

    // #region API

        const documentedProps = [
            { property: 'selected', description: 'The picked day (v-model:selected).', type: 'string | null', default: null, required: false },
            { property: 'range', description: 'The picked days with pickRange (v-model:range).', type: 'ActivityRange | null', default: null, required: false },
            { property: 'period', description: 'Value of the chosen period (v-model:period); without it the one that goes on now.', type: 'string | null', default: null, required: false },
            { property: 'hiddenKinds', description: 'Keys of the kinds that are turned off (v-model:hidden-kinds).', type: 'string[]', default: '[]', required: false },
            { property: 'values', description: 'Value per day: { \'2027-01-31\': 3 }.', type: 'Record<string, number>', default: '{}', required: false },
            { property: 'kinds', description: 'Instead of values: { key, label, values, color } of each kind; the legend turns them on and off.', type: 'ActivityKind[]', default: '[]', required: false },
            { property: 'marks', description: 'Signs on days: { date, label, color }.', type: 'ActivityMark[]', default: '[]', required: false },
            { property: 'start', description: 'First day, \'YYYY-MM-DD\' (default: a year before the last).', type: 'string', default: '', required: false },
            { property: 'end', description: 'Last day (default: today); at most two years are shown.', type: 'string', default: '', required: false },
            { property: 'periods', description: 'Instead of start and end, to choose from: { value, label, start, end }, or \'years\'.', type: 'ActivityPeriod[] | \'years\'', default: '[]', required: false },
            { property: 'today', description: 'Later days are future (default: this device\'s day).', type: 'string', default: '', required: false },
            { property: 'sundayFirst', description: 'Weeks begin on Sunday.', type: 'boolean', default: false, required: false },
            { property: 'steps', description: 'Least value of each level, growing (default: worked out from the values).', type: 'number[] | null', default: null, required: false },
            { property: 'color', description: 'The most active days; fewer is paler.', type: 'ProgressColor', default: 'primary', required: false },
            { property: 'scale', description: 'Levels go from green to red instead.', type: 'boolean', default: false, required: false },
            { property: 'scaleReverse', description: 'Scale and automatic colours: from red to green (more is better).', type: 'boolean', default: false, required: false },
            { property: 'variant', description: 'All weeks together, or a small calendar per month.', type: '\'weeks\' | \'months\'', default: 'weeks', required: false },
            { property: 'vertical', description: 'Weeks: they go downwards.', type: 'boolean', default: false, required: false },
            { property: 'monthGap', description: 'Weeks: some room between months.', type: 'boolean', default: false, required: false },
            { property: 'shape', description: 'Dot: larger with more activity.', type: '\'square\' | \'circle\' | \'dot\'', default: 'square', required: false },
            { property: 'fit', description: 'Days grow to fill the width.', type: 'boolean', default: false, required: false },
            { property: 'size', description: 'Width of a day (CSS), with fit the least one.', type: 'string', default: '', required: false },
            { property: 'slim', description: 'Smaller days.', type: 'boolean', default: false, required: false },
            { property: 'allWeekdays', description: 'Weeks in a row: every weekday\'s name, not every other.', type: 'boolean', default: false, required: false },
            { property: 'weekNumbers', description: 'Numbers of the weeks.', type: 'boolean', default: false, required: false },
            { property: 'weekTotals', description: 'Totals of the weeks: bars under them, or numbers beside them.', type: 'boolean', default: false, required: false },
            { property: 'monthTotals', description: 'Totals beside the months\' names.', type: 'boolean', default: false, required: false },
            { property: 'summary', description: 'Total, active days, streaks (in all the values) and the best day.', type: 'boolean', default: false, required: false },
            { property: 'legend', description: 'Less to more under the calendar.', type: 'boolean', default: false, required: false },
            { property: 'label', description: 'For screen readers (default: "Activity calendar", translated).', type: 'string', default: '', required: false },
            { property: 'format', description: 'A day\'s text (tooltip, screen readers).', type: '((day: ActivityDay) => string) | null', default: null, required: false },
            { property: 'emptyText', description: 'When there is no activity (default translated).', type: 'string', default: '', required: false },
            { property: 'readonly', description: 'Days can\'t be picked.', type: 'boolean', default: false, required: false },
            { property: 'pickRange', description: 'Several days in a row: drag, Shift, or two taps (v-model:range).', type: 'boolean', default: false, required: false },
            { property: 'loading', description: 'An empty calendar that pulses.', type: 'boolean', default: false, required: false },
        ];

        const documentedSlots = [
            { name: 'default', description: 'Under the calendar, instead of the picked day; gets total, activeDays, streak, longestStreak, best (ActivityDay), rangeTotal and text (what is picked).' },
            { name: 'day', description: 'Inside a day; gets day (ActivityDay: date, value, level, future, today, parts, marks).' },
            { name: 'tooltip', description: 'A day\'s tooltip; gets day and text. Simple formatting only (b, span, div…), no components with their own behaviour.' },
        ];

        const documentedMethods = [
            { method: 'scrollToDay', description: 'Scrolls a calendar wider than its place so that the day is in the middle.', returns: 'void',
                parameters: [{ name: 'date', type: 'string', description: 'The day, \'YYYY-MM-DD\'.', required: true, default: '' }] },
        ];

        const pageSections = [
            { id: 'overview', title: 'Overview' },
            { id: 'basic-usage', title: 'Basic Usage' },
            { id: 'layouts', title: 'Layouts' },
            { id: 'colours', title: 'Colours and Levels' },
            { id: 'kinds', title: 'Kinds and Marks' },
            { id: 'periods', title: 'Periods and Summary' },
            { id: 'picking', title: 'Picking Days' },
            { id: 'live-example', title: 'Live Example' },
            { id: 'slots', title: 'Slots' },
            { id: 'methods', title: 'Methods' },
            { id: 'props', title: 'Props' },
        ];

        const code = `<DataActivityGrid v-model:selected="day" start="2026-10-01" end="2027-02-15"
    :values="{ '2026-12-24': 3, '2026-12-28': 1 }" legend/>`;
        const codeLayouts = `<DataActivityGrid :values="values" fit month-gap/>
<DataActivityGrid :values="values" variant="months" month-totals/>
<DataActivityGrid :values="values" vertical shape="dot"/>`;
        const codeColours = `<!-- levels from the values, or your own -->
<DataActivityGrid :values="values" color="confirm" :steps="[1, 3, 6, 10]" legend/>

<!-- average grade of a day: red is low, green is high -->
<DataActivityGrid :values="grades" :steps="[1, 2, 3, 4, 5]" scale scale-reverse legend/>`;
        const codeKinds = `<DataActivityGrid v-model:hidden-kinds="hidden" legend
    :kinds="[
        { key: 'exams', label: 'Exams', values: exams, color: 'primary' },
        { key: 'challenges', label: 'Daily challenges', values: challenges, color: 'confirm' },
    ]"
    :marks="[{ date: '2027-01-14', label: 'Exam: Programming', color: 'error' }]"/>`;
        const codePeriods = `<DataActivityGrid v-model:period="year" :values="values" periods="years" summary/>

<DataActivityGrid :values="values" summary :periods="[
    { value: 'autumn', label: 'Autumn semester', start: '2026-10-01', end: '2027-02-15' },
]"/>`;
        const codeSlots = `<DataActivityGrid :values="values" variant="months">
    <template #day="{ day }">
        <Icon v-if="day.value > 8" name="tabler:flame"/>
    </template>
    <template #tooltip="{ day }">
        <b>{{ day.value }}</b> points
    </template>
</DataActivityGrid>`;
        const codePicking = `<DataActivityGrid v-model:range="days" :values="values" pick-range/> <!-- { start, end } -->
<DataActivityGrid :values="values" readonly/>`;

    // #endregion
</script>

<template>
    <div class="flex gap-4">
        <DocsArticle title="DataActivityGrid">
            <template #header>
                <b>DataActivityGrid</b> is a calendar of days as small squares, darker where there was more activity. Days can be picked
                with the pointer or the arrow keys.
            </template>

            <DocsArticleSection id="basic-usage" title="Basic Usage">
                <template #description>
                    Give the <b>values</b> by day (<b>YYYY-MM-DD</b>). Without <b>start</b> and <b>end</b> it shows the last year. Days after
                    <b>today</b> are shown, but can't be picked. At most two years are drawn: of a longer time the last two.
                </template>
                <DocsCodeExample eyebrow="Example" title="Basic usage" language="vue">{{ code }}</DocsCodeExample>
                <DataActivityGrid v-model:selected="day" :start="start" :end="end" :values="values" legend/>
            </DocsArticleSection>

            <DocsArticleSection id="layouts" title="Layouts">
                <template #description>
                    Weeks stand beside each other, go downwards (<b>vertical</b>) or make a small calendar per month. With <b>fit</b> the days
                    grow to fill the width; when there is no room, the calendar scrolls and begins at the last day.
                </template>
                <DocsCodeExample eyebrow="Example" title="Layouts" language="vue">{{ codeLayouts }}</DocsCodeExample>
                <DataActivityGrid :start="start" :end="today" :values="values" fit month-gap/>
                <div class="flex flex-wrap items-start gap-8">
                    <DataActivityGrid :start="activityMove(today, -75)" :end="end" :values="values" variant="months" month-totals class="flex-1 min-w-60"/>
                    <DataActivityGrid :start="activityMove(today, -90)" :end="today" :values="values" vertical shape="dot"/>
                </div>
            </DocsArticleSection>

            <DocsArticleSection id="colours" title="Colours and Levels">
                <template #description>
                    Without <b>steps</b> the levels are quarters of the active days. <b>scale</b> colours the levels from green to red, and with
                    <b>scale-reverse</b> from red to green.
                </template>
                <DocsCodeExample eyebrow="Example" title="Colours" language="vue">{{ codeColours }}</DocsCodeExample>
                <div class="flex flex-wrap gap-8">
                    <DataActivityGrid :start="activityMove(today, -119)" :values="values" color="confirm" :steps="[1, 3, 6, 10]" legend/>
                    <DataActivityGrid :start="activityMove(today, -119)" :values="grades" :steps="[1, 2, 3, 4, 5]" scale scale-reverse legend/>
                </div>
            </DocsArticleSection>

            <DocsArticleSection id="kinds" title="Kinds and Marks">
                <template #description>
                    Several <b>kinds</b> share a day, each in its colour. A click in the legend turns one off. <b>marks</b> put a sign on a day, also
                    a future one, and their text in its tooltip.
                </template>
                <DocsCodeExample eyebrow="Example" title="Kinds and marks" language="vue">{{ codeKinds }}</DocsCodeExample>
                <DataActivityGrid :start="start" :end="end" :kinds="kinds" :marks="marks" legend/>
            </DocsArticleSection>

            <DocsArticleSection id="periods" title="Periods and Summary">
                <template #description>
                    With <b>periods</b> the time can be chosen: a year, or periods of your own. <b>summary</b> shows the totals of the period;
                    streaks count all the values, and today may still be empty without ending one.
                </template>
                <DocsCodeExample eyebrow="Example" title="Periods" language="vue">{{ codePeriods }}</DocsCodeExample>
                <DataActivityGrid :values="values" periods="years" summary/>
            </DocsArticleSection>

            <DocsArticleSection id="picking" title="Picking Days">
                <template #description>
                    With <b>pick-range</b> drag over the days, or hold <b>Shift</b> with a click or the arrow keys; on a touch screen tap the first
                    and the last day. <b>readonly</b> leaves only the tooltips.
                </template>
                <DocsCodeExample eyebrow="Example" title="Picking" language="vue">{{ codePicking }}</DocsCodeExample>
                <DataActivityGrid v-model:range="days" :start="start" :values="values" pick-range/>
            </DocsArticleSection>

            <DocsArticleSection id="live-example" title="Live Example">
                <div class="flex flex-col gap-4">
                    <DocsPanel icon="tabler:test-pipe" eyebrow="Preview" title="Rendered Component" body-class="flex-col-center gap-4 p-4 min-w-0">
                        <DataActivityGrid v-model:selected="selected" v-model:range="range" :values="hasKinds || !hasData ? {} : values" :kinds="hasKinds && hasData ? kinds : []" :marks="hasMarks ? marks : []"
                            :start="start" :end="end" :periods="periods" :loading="loading" :variant="variant" :shape="shape" :vertical="vertical" :month-gap="monthGap" :fit="fit" :slim="slim"
                            :color="color" :steps="ownSteps ? [1, 3, 6, 10] : null" :scale="scale" :scale-reverse="scaleReverse" :summary="summary" :legend="legend" :all-weekdays="allWeekdays"
                            :week-numbers="weekNumbers" :week-totals="weekTotals" :month-totals="monthTotals" :sunday-first="sundayFirst" :readonly="picking === 'readonly'" :pick-range="picking === 'range'"/>
                    </DocsPanel>

                    <DocsPanel icon="tabler:adjustments-horizontal" eyebrow="Playground" title="Controls" body-class="p-4">
                        <div class="grid grid-cols-1 @3xl/article:grid-cols-2 gap-x-8 gap-y-5">
                            <section class="grid grid-cols-2 items-end content-start gap-2">
                                <h3 class="col-span-2 text-2xs uppercase tracking-ultrawide font-semibold opacity-60">Days</h3>
                                <InputsHelpersInputWrapper slim label="Time" class="col-span-2">
                                    <template #input><ButtonsTabs v-model="time" :tabs="tabsOf(['200 days', 'years', 'semesters'])" slim/></template>
                                </InputsHelpersInputWrapper>
                                <InputsHelpersInputWrapper slim label="Picking" class="col-span-2">
                                    <template #input><ButtonsTabs v-model="picking" :tabs="tabsOf(['day', 'range', 'readonly'])" slim/></template>
                                </InputsHelpersInputWrapper>
                                <InputsCheckBox v-model="hasKinds" slim label="Two kinds" name="activityKinds"/>
                                <InputsCheckBox v-model="hasMarks" slim label="Marks" name="activityMarks"/>
                                <InputsCheckBox v-model="hasData" slim label="With values" name="activityData"/>
                                <InputsCheckBox v-model="loading" slim label="Loading" name="activityLoading"/>
                            </section>

                            <section class="grid grid-cols-2 items-end content-start gap-2">
                                <h3 class="col-span-2 text-2xs uppercase tracking-ultrawide font-semibold opacity-60">Look</h3>
                                <InputsHelpersInputWrapper slim label="Variant">
                                    <template #input><ButtonsTabs v-model="variant" :tabs="tabsOf(['weeks', 'months'])" slim/></template>
                                </InputsHelpersInputWrapper>
                                <InputsHelpersInputWrapper slim label="Shape">
                                    <template #input><ButtonsTabs v-model="shape" :tabs="tabsOf(['square', 'circle', 'dot'])" slim/></template>
                                </InputsHelpersInputWrapper>
                                <InputsCheckBox v-model="fit" slim label="Fit the width" name="activityFit"/>
                                <InputsCheckBox v-model="slim" slim label="Slim" name="activitySlim"/>
                                <InputsCheckBox v-if="variant === 'weeks'" v-model="vertical" slim label="Vertical" name="activityVertical"/>
                                <InputsCheckBox v-if="variant === 'weeks'" v-model="monthGap" slim label="Month gap" name="activityMonthGap"/>
                            </section>

                            <section class="grid grid-cols-2 items-end content-start gap-2">
                                <h3 class="col-span-2 text-2xs uppercase tracking-ultrawide font-semibold opacity-60">Colour</h3>
                                <InputsDropdown v-model="color" slim label="Color" name="activityColor" :list="COLORS" :show-items-amount="5"/>
                                <InputsCheckBox v-model="ownSteps" slim inline-align label="Steps 1, 3, 6, 10" name="activitySteps"/>
                                <InputsCheckBox v-model="scale" slim label="Scale (green to red)" name="activityScale"/>
                                <InputsCheckBox v-if="scale" v-model="scaleReverse" slim label="Reverse" name="activityScaleReverse"/>
                            </section>

                            <section class="grid grid-cols-2 items-end content-start gap-2">
                                <h3 class="col-span-2 text-2xs uppercase tracking-ultrawide font-semibold opacity-60">Text</h3>
                                <InputsCheckBox v-model="summary" slim label="Summary" name="activitySummary"/>
                                <InputsCheckBox v-model="legend" slim label="Legend" name="activityLegend"/>
                                <InputsCheckBox v-model="weekNumbers" slim label="Week numbers" name="activityWeekNumbers"/>
                                <InputsCheckBox v-model="weekTotals" slim label="Week totals" name="activityWeekTotals"/>
                                <InputsCheckBox v-model="monthTotals" slim label="Month totals" name="activityMonthTotals"/>
                                <InputsCheckBox v-model="sundayFirst" slim label="Sunday first" name="activitySunday"/>
                                <InputsCheckBox v-if="variant === 'weeks' && !vertical" v-model="allWeekdays" slim label="All weekdays" name="activityWeekdays"/>
                            </section>
                        </div>
                    </DocsPanel>
                </div>
            </DocsArticleSection>

            <DocsArticleSection id="slots" title="Slots">
                <DocsCodeExample eyebrow="Example" title="Slots" language="vue">{{ codeSlots }}</DocsCodeExample>
                <DataActivityGrid :start="activityMove(today, -60)" :values="values" variant="months">
                    <template #day="{ day: shown }"><Icon v-if="shown.value > 8" name="tabler:flame" class="text-sm text-UI-text-light dark:text-UI-text-dark"/></template>
                    <template #tooltip="{ day: shown }"><b>{{ shown.value }}</b> points</template>
                </DataActivityGrid>
                <DocsSlotsTable :rows="documentedSlots"/>
            </DocsArticleSection>

            <DocsArticleSection id="methods" title="Methods">
                <DocsMethodsTable :rows="documentedMethods"/>
            </DocsArticleSection>

            <DocsArticleSection id="props" title="Props">
                <DocsPropsTable :rows="documentedProps"/>
            </DocsArticleSection>
        </DocsArticle>

        <DocsOnThisPage :sections="pageSections"/>
    </div>
</template>
