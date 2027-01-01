<script setup lang="ts">
    // options as tabs
    const tabsOf = (values: readonly string[]) => values.map((value) => ({ value, label: value }));
    const value = ref(40);
    const max = ref(100);
    const color = ref<ProgressColor>('primary');
    const scale = ref(false);
    const marker = ref(true);
    const limits = ref(true);
    const slim = ref(false);

    const documentedProps = [
        { property: 'value', description: 'Where it stands now.', type: 'number', default: undefined, required: true },
        { property: 'max', description: 'The end of the scale.', type: 'number', default: 100, required: false },
        { property: 'decimals', description: 'Decimals of the shown number.', type: 'number', default: 0, required: false },
        { property: 'label', description: 'What it measures (for screen readers)', type: 'string', default: '', required: false },
        { property: 'color', description: 'The fill without scale.', type: 'ProgressColor', default: '\'primary\'', required: false },
        { property: 'scale', description: 'Red to orange to green along the bar.', type: 'boolean', default: false, required: false },
        { property: 'marker', description: 'A pointer with the number at the value.', type: 'boolean', default: false, required: false },
        { property: 'limits', description: '0 and max beside the bar.', type: 'boolean', default: false, required: false },
        { property: 'slim', description: 'Thinner.', type: 'boolean', default: false, required: false },
        { property: 'animated', description: 'Moves to the value.', type: 'boolean', default: true, required: false },
    ];

    const pageSections = [
        { id: 'overview', title: 'Overview' },
        { id: 'basic-usage', title: 'Basic Usage' },
        { id: 'live-example', title: 'Live Example' },
        { id: 'props', title: 'Props' },
    ];

    const code = `<DataProgressBar :value="64" label="Upload"/>
<DataProgressBar :value="7.5" :max="10" :decimals="1" scale marker limits label="Score"/>`;
</script>

<template>
    <div class="flex gap-4">
        <DocsArticle title="DataProgressBar">
            <template #header>
                <b>DataProgressBar</b> shows a value on a horizontal scale: filled in one colour, or uncovering a red to green scale, with
                an optional marker that carries the number.
            </template>
            <template #wip>
                <ul class="list-disc pl-4">
                    <li>New: made from the idea of Educoder's TextHorizontalSlider, with theme colours.</li>
                </ul>
            </template>

            <DocsArticleSection id="basic-usage" title="Basic Usage">
                <template #description>
                    Give <b>value</b> and, when it is not 100, <b>max</b>. It fills up when it appears and moves to each new value.
                </template>
                <DocsCodeExample eyebrow="Example" title="Basic usage" language="vue">{{ code }}</DocsCodeExample>
                <div class="flex flex-col gap-4 w-full">
                    <DataProgressBar :value="64" label="Upload"/>
                    <DataProgressBar :value="7.5" :max="10" :decimals="1" scale marker limits label="Score"/>
                </div>
            </DocsArticleSection>

            <DocsArticleSection id="live-example" title="Live Example">
                <div class="grid grid-cols-1 @3xl/article:grid-cols-2 gap-4">
                    <DocsPanel icon="tabler:adjustments-horizontal" eyebrow="Playground" title="Controls" body-class="p-4">
                        <div class="grid grid-cols-2 gap-2">
                            <InputsNumber v-model="value" slim label="Value" name="barValue" :min="0" :max="200" :increment="10"/>
                            <InputsNumber v-model="max" slim label="Max" name="barMax" :min="1" :max="200" :increment="10"/>
                            <InputsHelpersInputWrapper slim label="Color" class="col-span-2">
                                <template #input><ButtonsTabs v-model="color" :tabs="tabsOf(['primary', 'secondary', 'confirm', 'warning', 'error'])" slim/></template>
                            </InputsHelpersInputWrapper>
                            <InputsCheckBox v-model="scale" slim label="Scale" name="barScale"/>
                            <InputsCheckBox v-model="marker" slim label="Marker" name="barMarker"/>
                            <InputsCheckBox v-model="limits" slim label="Limits" name="barLimits"/>
                            <InputsCheckBox v-model="slim" slim label="Slim" name="barSlim"/>
                        </div>
                    </DocsPanel>

                    <DocsPanel icon="tabler:test-pipe" eyebrow="Preview" title="Rendered Component" body-class="flex-center grow p-4">
                        <DataProgressBar :value="value" :max="max" :color="color" :scale="scale" :marker="marker" :limits="limits" :slim="slim" label="Example"/>
                    </DocsPanel>
                </div>
            </DocsArticleSection>

            <DocsArticleSection id="props" title="Props">
                <DocsPropsTable :rows="documentedProps"/>
            </DocsArticleSection>
        </DocsArticle>

        <DocsOnThisPage :sections="pageSections"/>
    </div>
</template>
