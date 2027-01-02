<script setup lang="ts">
    const draft = ref({ title: 'Untitled', visible: true });
    const history = useDraftHistory(draft);
    const slim = ref(true);
    const steps = ref(true);
    const disabled = ref(false);

    const describe = (step: DraftHistoryStep) => `Changed ${step.paths.join(', ')}`;

    const documentedProps = [
        { property: 'history', description: 'From useDraftHistory, or a store with the same names.', type: 'DraftHistoryControls', default: '', required: true },
        { property: 'steps', description: 'A third button opens the list of steps.', type: 'boolean', default: false, required: false },
        { property: 'slim', description: 'Compact size.', type: 'boolean', default: false, required: false },
        { property: 'disabled', description: 'E.g. while saving.', type: 'boolean', default: false, required: false },
        { property: 'describe', description: 'Names a step that has no label, e.g. from its paths.', type: '(step: DraftHistoryStep) => string', default: 'null', required: false },
    ];

    const pageSections = [
        { id: 'overview', title: 'Overview' },
        { id: 'basic-usage', title: 'Basic Usage' },
        { id: 'live-example', title: 'Live Example' },
        { id: 'props', title: 'Props' },
    ];

    const code = '<ButtonsHistory :history="history" steps slim :describe="(step) => `Changed ${step.paths.join(\', \')}`"/>';
</script>

<template>
    <div class="flex gap-4">
        <DocsArticle title="ButtonsHistory">
            <template #header>
                <b>ButtonsHistory</b> is undo and redo for a draft of <b>useDraftHistory</b>. The tooltips name the step, and a list goes straight to any
                of them.
            </template>

            <DocsArticleSection id="basic-usage" title="Basic Usage">
                <template #description>In the list ⇑ and ⇓ go through the steps, Enter goes to one and Escape closes it. Undone steps are paler.</template>
                <DocsCodeExample eyebrow="Example" title="Basic usage" language="vue">{{ code }}</DocsCodeExample>
            </DocsArticleSection>

            <DocsArticleSection id="live-example" title="Live Example">
                <div class="grid grid-cols-1 @3xl/article:grid-cols-2 gap-4">
                    <DocsPanel icon="tabler:adjustments-horizontal" eyebrow="Playground" title="Controls" body-class="p-4">
                        <div class="grid grid-cols-2 gap-2">
                            <InputsCheckBox v-model="steps" slim label="Steps" name="buttonsHistorySteps"/>
                            <InputsCheckBox v-model="slim" slim label="Slim" name="buttonsHistorySlim"/>
                            <InputsCheckBox v-model="disabled" slim label="Disabled" name="buttonsHistoryDisabled"/>
                        </div>
                    </DocsPanel>
                    <DocsPanel icon="tabler:test-pipe" eyebrow="Preview" title="Rendered Component" body-class="p-4">
                        <div class="flex flex-col gap-3">
                            <ButtonsHistory :history="history" :steps="steps" :slim="slim" :disabled="disabled" :describe="describe"/>
                            <InputsText v-model="draft.title" slim name="buttonsHistoryTitle" label="Title"/>
                            <InputsCheckBox v-model="draft.visible" slim name="buttonsHistoryVisible" label="Visible"/>
                        </div>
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
