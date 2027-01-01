<script setup lang="ts">
    // options as tabs
    const tabsOf = (values: readonly string[]) => values.map((value) => ({ value, label: value }));
    const rating = ref<number | null>(3.5);
    const value = ref<number | null>(2.5);
    const max = ref(5);
    const step = ref(0.5);
    const variant = ref<'stars' | 'bars'>('stars');
    const color = ref<'primary' | 'secondary' | 'confirm' | 'warning' | 'error'>('warning');
    const scale = ref(false);
    const clearable = ref(true);
    const slim = ref(false);
    const disabled = ref(false);

    const documentedProps = [
        { property: 'modelValue', description: 'The value (v-model); null is no value.', type: 'number | null', default: null, required: false },
        { property: 'name', description: 'Id of the slider (the label points to it)', type: 'string', default: 'rating', required: false },
        { property: 'label', description: 'Label text.', type: 'string', default: '', required: false },
        { property: 'description', description: 'Helper text under the label.', type: 'string', default: '', required: false },
        { property: 'max', description: 'The top of the scale, may be decimal.', type: 'number', default: 5, required: false },
        { property: 'step', description: '0.5: halves, 1: whole icons.', type: 'number', default: 0.5, required: false },
        { property: 'variant', description: 'Stars, or bars that grow.', type: '\'stars\' | \'bars\'', default: '\'stars\'', required: false },
        { property: 'color', description: 'The fill without scale.', type: 'RatingColor', default: '\'warning\'', required: false },
        { property: 'scale', description: 'The fill turns from green to red along the scale.', type: 'boolean', default: false, required: false },
        { property: 'clearable', description: 'A "none" button before the icons.', type: 'boolean', default: false, required: false },
        { property: 'noneLabel', description: 'The text of no value (default: ui.rating.none)', type: 'string', default: '', required: false },
        { property: 'format', description: 'The text of a value.', type: '(value: number) => string', default: null, required: false },
        { property: 'slim', description: 'Compact size.', type: 'boolean', default: false, required: false },
        { property: 'display', description: 'Small and read-only, icons only.', type: 'boolean', default: false, required: false },
        { property: 'disabled', description: 'Dimmed and can\'t be changed.', type: 'boolean', default: false, required: false },
        { property: 'readonly', description: 'Shows the value, can\'t be changed.', type: 'boolean', default: false, required: false },
    ];

    const pageSections = [
        { id: 'overview', title: 'Overview' },
        { id: 'basic-usage', title: 'Basic Usage' },
        { id: 'live-example', title: 'Live Example' },
        { id: 'props', title: 'Props' },
    ];

    const code = `<InputsRating v-model="rating" name="rating" label="Rating" clearable/>
<InputsRating v-model="rating" name="level" label="Difficulty" variant="bars" scale/>
<InputsRating :model-value="3.5" display/>`;
</script>

<template>
    <div class="flex gap-4">
        <DocsArticle title="InputsRating">
            <template #header>
                <b>InputsRating</b> is a value on a scale, as stars or growing bars. The maximum may be a decimal (6.25 gives seven
                icons, the last a quarter wide), and the value moves in steps.
            </template>
            <template #wip>
                <ul class="list-disc pl-4">
                    <li>Added as it is in Educoder: it does not register with VeeValidate yet (no useField, no error message).</li>
                    <li>A click on the chosen value takes it off only with clearable.</li>
                </ul>
            </template>

            <DocsArticleSection id="basic-usage" title="Basic Usage">
                <template #description>
                    Bind a number or <b>null</b>. A click chooses, the pointer previews, the arrow keys, Home and End move along. With
                    <b>display</b> it is a small read-only mark for a list row.
                </template>
                <DocsCodeExample eyebrow="Example" title="Basic usage" language="vue">{{ code }}</DocsCodeExample>
                <div class="flex flex-col gap-3">
                    <InputsRating v-model="rating" name="ratingBasic" label="Rating" clearable/>
                    <InputsRating v-model="rating" name="ratingBars" label="Difficulty" variant="bars" scale/>
                    <span class="flex items-center gap-2 text-xs">In a list: <InputsRating :model-value="rating" display/> <InputsRating :model-value="rating" display variant="bars" scale/></span>
                </div>
            </DocsArticleSection>

            <DocsArticleSection id="live-example" title="Live Example">
                <div class="grid grid-cols-1 @3xl/article:grid-cols-2 gap-4">
                    <DocsPanel icon="tabler:adjustments-horizontal" eyebrow="Playground" title="Controls" body-class="p-4">
                        <div class="grid grid-cols-2 gap-2">
                            <InputsHelpersInputWrapper slim label="Variant" class="col-span-2">
                                <template #input><ButtonsTabs v-model="variant" :tabs="tabsOf(['stars', 'bars'])" slim/></template>
                            </InputsHelpersInputWrapper>
                            <InputsHelpersInputWrapper slim label="Color" class="col-span-2">
                                <template #input><ButtonsTabs v-model="color" :tabs="tabsOf(['primary', 'secondary', 'confirm', 'warning', 'error'])" slim/></template>
                            </InputsHelpersInputWrapper>
                            <InputsNumber v-model="max" slim label="Max" name="ratingMax" :min="1" :max="10" :increment="0.25"/>
                            <InputsNumber v-model="step" slim label="Step" name="ratingStep" :min="0.25" :max="1" :increment="0.25"/>
                            <InputsCheckBox v-model="scale" slim label="Scale" name="ratingScale"/>
                            <InputsCheckBox v-model="clearable" slim label="Clearable" name="ratingClearable"/>
                            <InputsCheckBox v-model="slim" slim label="Slim" name="ratingSlim"/>
                            <InputsCheckBox v-model="disabled" slim label="Disabled" name="ratingDisabled"/>
                        </div>
                    </DocsPanel>

                    <DocsPanel icon="tabler:test-pipe" eyebrow="Preview" title="Rendered Component" body-class="flex-center grow p-4">
                        <InputsRating v-model="value" name="ratingPreview" label="Rating" :max="max" :step="step" :variant="variant" :color="color" :scale="scale" :clearable="clearable" :slim="slim" :disabled="disabled"/>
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
