<script setup lang="ts">
    const draft = ref({ title: 'Untitled', visible: true });
    const history = useDraftHistory(draft);
    useDraftHistoryKeys(history, () => true);
    history.reset();

    const documentedFunctions = [
        { method: 'useDraftHistory(draft)', description: 'Undo and redo of a draft.', parameters: [{ name: 'draft', type: 'Ref<T | null>', description: 'What is edited; must survive JSON.', required: true, default: '' }], returns: '{ canUndo, canRedo, undo, redo, record, reset }' },
        { method: 'useDraftHistoryKeys(history, enabled)', description: 'The keyboard for it.', parameters: [{ name: 'history', type: '{ undo, redo }', description: 'From useDraftHistory.', required: true, default: '' }, { name: 'enabled', type: '() => boolean', description: 'Whether the keys work now.', required: true, default: '' }], returns: 'void' },
    ];

    const pageSections = [
        { id: 'overview', title: 'Overview' },
        { id: 'basic-usage', title: 'Basic Usage' },
        { id: 'functions', title: 'Functions' },
    ];

    const code = `const draft = ref<Draft | null>(null);
const history = useDraftHistory(draft);
useDraftHistoryKeys(history, () => !!draft.value);

draft.value = await load();
history.reset();`;
</script>

<template>
    <div class="flex gap-4">
        <DocsArticle title="useDraftHistory" :tag="false">
            <template #header>
                <b>useDraftHistory</b> gives undo and redo to anything that is edited in place. Changes become one step once typing pauses,
                and the last hundred steps are kept.
            </template>
            <template #wip>
                <ul class="list-disc pl-4">
                    <li>Every step is a JSON copy of the whole draft, so very large drafts cost memory.</li>
                    <li>The visual image editor has its own history.</li>
                </ul>
            </template>

            <DocsArticleSection id="basic-usage" title="Basic Usage">
                <template #description>
                    Pass the draft's ref and call <b>reset</b> when another draft is opened or this one is saved. <b>useDraftHistoryKeys</b> adds
                    Ctrl+Z and Ctrl+Shift+Z / Ctrl+Y; text fields keep their own undo.
                </template>
                <DocsCodeExample eyebrow="Example" title="Basic usage" language="typescript">{{ code }}</DocsCodeExample>
                <div class="flex flex-col gap-3 w-full max-w-sm">
                    <InputsText v-model="draft.title" slim name="draftTitle" label="Title"/>
                    <InputsCheckBox v-model="draft.visible" slim name="draftVisible" label="Visible"/>
                    <div class="flex gap-2">
                        <ButtonsButton slim outline :disabled="!history.canUndo.value" @click="history.undo()">Undo</ButtonsButton>
                        <ButtonsButton slim outline :disabled="!history.canRedo.value" @click="history.redo()">Redo</ButtonsButton>
                    </div>
                </div>
            </DocsArticleSection>

            <DocsArticleSection id="functions" title="Functions">
                <DocsMethodsTable :rows="documentedFunctions" title="Functions"/>
            </DocsArticleSection>
        </DocsArticle>

        <DocsOnThisPage :sections="pageSections"/>
    </div>
</template>
