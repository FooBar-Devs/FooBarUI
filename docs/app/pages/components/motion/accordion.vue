<script setup lang="ts">
    const tabsOf = (values: readonly string[]) => values.map((value) => ({ value, label: value }));

    const ITEMS: AccordionItem[] = [
        { value: 'grading', title: 'How is it graded?',      icon: 'tabler:checks',         text: 'Tasks with a single answer are graded at once, the others by the teacher.' },
        { value: 'time',    title: 'What if the time is up?', icon: 'tabler:clock',          text: 'The exam is handed in by itself, with everything that was saved until then.' },
        { value: 'retry',   title: 'Can I try again?',       icon: 'tabler:refresh',        text: 'As many times as the teacher allows; the best result counts.' },
        { value: 'late',    title: 'Late hand-in',           icon: 'tabler:calendar-event', text: 'Not available for this exam.', disabled: true },
    ];

    const opened = ref<string[]>(['grading']);
    const preview = useTemplateRef('preview');
    const multiple = ref(true);
    const separate = ref(false);
    const slim = ref(false);
    const searchable = ref(true);
    const effect = ref<CollapseEffect>('fade');

    // #region API

        const documentedProps = [
            { property: 'opened', description: 'Values of the open parts (v-model:opened).', type: 'string[]', default: '[]', required: false },
            { property: 'items', description: '{ value, title, icon, text, disabled }; the slot named like the value is its content.', type: 'AccordionItem[]', default: '[]', required: false },
            { property: 'multiple', description: 'More than one can be open.', type: 'boolean', default: false, required: false },
            { property: 'separate', description: 'Every part on its own, with some room between.', type: 'boolean', default: false, required: false },
            { property: 'slim', description: 'Smaller.', type: 'boolean', default: false, required: false },
            { property: 'effect', description: 'Fade, slide or none.', type: 'CollapseEffect', default: 'fade', required: false },
            { property: 'level', description: 'Level of the titles as headings.', type: 'number', default: 3, required: false },
            { property: 'render', description: 'In the page from the first opening on (lazy), always, or only while open.', type: 'CollapseRender', default: 'lazy', required: false },
            { property: 'searchable', description: 'The browser\'s search finds closed content and opens it.', type: 'boolean', default: false, required: false },
            { property: 'linked', description: 'An address with #id of something in a part opens it.', type: 'boolean', default: false, required: false },
        ];

        const documentedSlots = [
            { name: '[value]', description: 'The content of the part with that value; gets item.' },
            { name: 'default', description: 'The content of every part without a slot of its own (default: its text); gets item.' },
            { name: 'title', description: 'The title of every part; gets item and expanded.' },
        ];

        const documentedMethods = [
            { method: 'openAll', description: 'Opens every part that is not disabled (only with multiple).', parameters: [], returns: 'void' },
            { method: 'closeAll', description: 'Closes every part.', parameters: [], returns: 'void' },
        ];

        const pageSections = [
            { id: 'overview', title: 'Overview' },
            { id: 'basic-usage', title: 'Basic Usage' },
            { id: 'live-example', title: 'Live Example' },
            { id: 'slots', title: 'Slots' },
            { id: 'methods', title: 'Methods' },
            { id: 'props', title: 'Props' },
        ];

        const code = `<MotionAccordion v-model:opened="opened" :items="[
    { value: 'grading', title: 'How is it graded?', icon: 'tabler:checks', text: '…' },
    { value: 'time', title: 'What if the time is up?', icon: 'tabler:clock' },
]">
    <template #time>Any content, for the part with the value <b>time</b>.</template>
</MotionAccordion>`;

    // #endregion
</script>

<template>
    <div class="flex gap-4">
        <DocsArticle title="MotionAccordion">
            <template #header>
                <b>MotionAccordion</b> is several titles below each other, each opening its own content with <b>MotionCollapse</b>. One is open at a
                time, or more with <b>multiple</b>.
            </template>

            <DocsArticleSection id="basic-usage" title="Basic Usage">
                <template #description>
                    A part shows its <b>text</b>, or the slot named like its <b>value</b>. The arrow keys, Home and End go from title to title.
                </template>
                <DocsCodeExample eyebrow="Example" title="Basic usage" language="vue">{{ code }}</DocsCodeExample>
                <MotionAccordion :items="ITEMS">
                    <template #time>Any content, for the part with the value <b>time</b>.</template>
                </MotionAccordion>
            </DocsArticleSection>

            <DocsArticleSection id="live-example" title="Live Example">
                <div class="grid grid-cols-1 @3xl/article:grid-cols-2 gap-4">
                    <DocsPanel icon="tabler:adjustments-horizontal" eyebrow="Playground" title="Controls" body-class="p-4">
                        <div class="grid grid-cols-2 items-end gap-2">
                            <InputsHelpersInputWrapper slim label="Effect" class="col-span-2">
                                <template #input><ButtonsTabs v-model="effect" :tabs="tabsOf(['fade', 'slide', 'none'])" slim/></template>
                            </InputsHelpersInputWrapper>
                            <InputsCheckBox v-model="multiple" slim label="Multiple" name="accordionMultiple"/>
                            <InputsCheckBox v-model="separate" slim label="Separate" name="accordionSeparate"/>
                            <InputsCheckBox v-model="slim" slim label="Slim" name="accordionSlim"/>
                            <InputsCheckBox v-model="searchable" slim label="Searchable" name="accordionSearchable"/>
                            <div class="col-span-2 flex gap-2">
                                <ButtonsButton slim outline :disabled="!multiple" @click="preview?.openAll()">Open all</ButtonsButton>
                                <ButtonsButton slim outline @click="preview?.closeAll()">Close all</ButtonsButton>
                            </div>
                        </div>
                    </DocsPanel>

                    <DocsPanel icon="tabler:test-pipe" eyebrow="Preview" title="Rendered Component" body-class="flex flex-col gap-3 p-4">
                        <MotionAccordion ref="preview" v-model:opened="opened" :items="ITEMS" :multiple="multiple" :separate="separate" :slim="slim" :searchable="searchable" :effect="effect"/>
                        <p class="text-xs opacity-60 font-mono">opened: {{ opened }}</p>
                    </DocsPanel>
                </div>
            </DocsArticleSection>

            <DocsArticleSection id="slots" title="Slots">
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
