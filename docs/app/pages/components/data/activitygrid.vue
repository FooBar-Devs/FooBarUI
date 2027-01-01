<script setup lang="ts">
    const today = activityDay();
    const start = activityMove(today, -200);
    const end = activityMove(today, 30);
    // repeatable example values
    const values = Object.fromEntries(Array.from({ length: 201 }, (_, index) => [activityMove(start, index), Math.max(0, (index * 7919) % 23 - 12)]));
    const day = ref<string | null>(null);

    const documentedProps = [
        { property: 'selected', description: 'The picked day (v-model:selected).', type: 'string | null', default: null, required: false },
        { property: 'values', description: 'Value per day: { \'2027-01-31\': 3 }.', type: 'Record<string, number>', default: '{}', required: false },
        { property: 'start', description: 'First day, \'YYYY-MM-DD\'.', type: 'string', default: undefined, required: true },
        { property: 'end', description: 'Last day (up to two years)', type: 'string', default: undefined, required: true },
        { property: 'today', description: 'Later days are future (default: this device\'s day)', type: 'string', default: '', required: false },
        { property: 'steps', description: 'Least value of each of the four levels.', type: 'number[]', default: '[1, 2, 3, 4]', required: false },
        { property: 'format', description: 'A day\'s text (tooltip)', type: '(day: ActivityDay) => string', default: null, required: false },
        { property: 'legend', description: 'Less to more under the calendar.', type: 'boolean', default: false, required: false },
    ];

    const documentedSlots = [
        { name: 'default', description: 'Under the calendar; gets total and activeDays.' },
    ];

    const pageSections = [
        { id: 'overview', title: 'Overview' },
        { id: 'basic-usage', title: 'Basic Usage' },
        { id: 'slots', title: 'Slots' },
        { id: 'props', title: 'Props' },
    ];

    const code = `<DataActivityGrid v-model:selected="day" start="2026-10-01" end="2027-02-15"
    :values="{ '2026-12-24': 3, '2026-12-28': 1 }" legend/>`;
</script>

<template>
    <div class="flex gap-4">
        <DocsArticle title="DataActivityGrid">
            <template #header>
                <b>DataActivityGrid</b> is a calendar of days as small squares, darker where there was more activity. Columns are weeks
                from Monday, and a day can be picked with a click or the arrow keys.
            </template>
            <template #wip>
                <ul class="list-disc pl-4">
                    <li>The square size is fixed (0.75rem), and a range longer than two years shows nothing.</li>
                </ul>
            </template>

            <DocsArticleSection id="basic-usage" title="Basic Usage">
                <template #description>
                    Give the first and the last day and the <b>values</b> by day (<b>YYYY-MM-DD</b>). <b>steps</b> are the least values of
                    the four levels. Days after <b>today</b> are shown, but can't be picked.
                </template>
                <DocsCodeExample eyebrow="Example" title="Basic usage" language="vue">{{ code }}</DocsCodeExample>
                <DataActivityGrid v-model:selected="day" :start="start" :end="end" :values="values" :steps="[1, 3, 5, 8]" legend>
                    <template #default="{ total, activeDays }">
                        <span class="text-xs opacity-70">{{ day ? `${day}: ${values[day] ?? 0}` : `${total} in ${activeDays} days` }}</span>
                    </template>
                </DataActivityGrid>
            </DocsArticleSection>

            <DocsArticleSection id="slots" title="Slots">
                <DocsSlotsTable :rows="documentedSlots"/>
            </DocsArticleSection>

            <DocsArticleSection id="props" title="Props">
                <DocsPropsTable :rows="documentedProps"/>
            </DocsArticleSection>
        </DocsArticle>

        <DocsOnThisPage :sections="pageSections"/>
    </div>
</template>
