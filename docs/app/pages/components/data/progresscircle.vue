<script setup lang="ts">
    // options as tabs
    const tabsOf = (values: readonly string[]) => values.map((value) => ({ value, label: value }));
    const grades: ProgressSegment[] = [
        { to: 50, color: 'error' }, { to: 75, color: 'warning' }, { to: 90, color: 'confirm' }, { to: 100, color: 'primary' },
    ];
    const value = ref(60);
    const size = ref(10);
    const color = ref<ProgressColor>('primary');
    const withSegments = ref(true);

    const documentedProps = [
        { property: 'value', description: 'Where it stands now.', type: 'number', default: undefined, required: true },
        { property: 'max', description: 'A full ring (a value above it stays full, the number shows it)', type: 'number', default: 100, required: false },
        { property: 'decimals', description: 'Decimals of the number.', type: 'number', default: 0, required: false },
        { property: 'suffix', description: 'After the number.', type: 'string', default: '%', required: false },
        { property: 'label', description: 'What it measures (for screen readers)', type: 'string', default: '', required: false },
        { property: 'size', description: 'Width and height (CSS)', type: 'string', default: '8rem', required: false },
        { property: 'color', description: 'The ring.', type: 'ProgressColor', default: '\'primary\'', required: false },
        { property: 'segments', description: 'Parts of the scale: { to, color }.', type: 'ProgressSegment[]', default: '[]', required: false },
        { property: 'animated', description: 'Fills up to the value.', type: 'boolean', default: true, required: false },
    ];

    const documentedSlots = [
        { name: 'default', description: 'Replaces the number; gets value, the one shown now while it moves.' },
        { name: 'caption', description: 'Under the number.' },
    ];

    const pageSections = [
        { id: 'overview', title: 'Overview' },
        { id: 'basic-usage', title: 'Basic Usage' },
        { id: 'live-example', title: 'Live Example' },
        { id: 'slots', title: 'Slots' },
        { id: 'props', title: 'Props' },
    ];

    const code = `<DataProgressCircle :value="72" label="Result" :segments="[
    { to: 50, color: 'error' },
    { to: 75, color: 'warning' },
    { to: 100, color: 'confirm' },
]"/>`;
</script>

<template>
    <div class="flex gap-4">
        <DocsArticle title="DataProgressCircle">
            <template #header>
                <b>DataProgressCircle</b> shows a value as a ring with the number in the middle. With <b>segments</b> a thin inner ring shows
                the parts of the scale, and the number takes the colour of its part.
            </template>
            <template #wip>
                <ul class="list-disc pl-4">
                    <li>New: made from the idea of Educoder's TextCircularSlider; its grade limits are now the segments prop.</li>
                </ul>
            </template>

            <DocsArticleSection id="basic-usage" title="Basic Usage">
                <template #description>
                    Give <b>value</b>; <b>segments</b> are the ends of the parts in growing order, with a colour each. The <b>caption</b>
                    slot adds a line under the number.
                </template>
                <DocsCodeExample eyebrow="Example" title="Basic usage" language="vue">{{ code }}</DocsCodeExample>
                <div class="flex flex-wrap items-center gap-6">
                    <DataProgressCircle :value="72" label="Storage"/>
                    <DataProgressCircle :value="72" label="Result" :segments="grades"><template #caption><span class="text-xs">Good</span></template></DataProgressCircle>
                </div>
            </DocsArticleSection>

            <DocsArticleSection id="live-example" title="Live Example">
                <div class="grid grid-cols-1 @3xl/article:grid-cols-2 gap-4">
                    <DocsPanel icon="tabler:adjustments-horizontal" eyebrow="Playground" title="Controls" body-class="p-4">
                        <div class="grid grid-cols-2 gap-2">
                            <InputsNumber v-model="value" slim label="Value" name="circleValue" :min="0" :max="120" :increment="10"/>
                            <InputsNumber v-model="size" slim label="Size (rem)" name="circleSize" :min="4" :max="16"/>
                            <InputsHelpersInputWrapper slim label="Color" class="col-span-2">
                                <template #input><ButtonsTabs v-model="color" :tabs="tabsOf(['primary', 'secondary', 'confirm', 'warning', 'error'])" slim/></template>
                            </InputsHelpersInputWrapper>
                            <InputsCheckBox v-model="withSegments" slim label="Segments" name="circleSegments"/>
                        </div>
                    </DocsPanel>

                    <DocsPanel icon="tabler:test-pipe" eyebrow="Preview" title="Rendered Component" body-class="flex-center grow p-4">
                        <DataProgressCircle :value="value" :size="`${size}rem`" :color="color" :segments="withSegments ? grades : []" label="Example"/>
                    </DocsPanel>
                </div>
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
