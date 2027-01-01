<script setup lang="ts">
    const dirty = ref(false);
    useLeaveGuard(dirty);

    const documentedFunctions = [
        { method: 'useLeaveGuard(hasChanges, options?)', description: 'Guards the page it is called in.', parameters: [{ name: 'hasChanges', type: 'Ref<boolean> | () => boolean', description: 'Whether something would be lost.', required: true, default: '' }, { name: 'options', type: '{ busy, title, message, confirmText, cancelText }', description: 'A save in progress, and the texts of the dialog.', required: false, default: '{}' }], returns: 'void' },
    ];

    const pageSections = [
        { id: 'overview', title: 'Overview' },
        { id: 'basic-usage', title: 'Basic Usage' },
        { id: 'functions', title: 'Functions' },
    ];

    const code = `const hasChanges = computed(() => STRINGIFY(draft.value) !== STRINGIFY(saved.value));
useLeaveGuard(hasChanges, { busy: saving });`;
</script>

<template>
    <div class="flex gap-4">
        <DocsArticle title="useLeaveGuard" :tag="false">
            <template #header>
                <b>useLeaveGuard</b> asks before a page with unsaved changes is left: with a dialog on a change of route, and with the
                browser's own question on closing or reloading the tab.
            </template>
            <template #wip>
                <ul class="list-disc pl-4">
                    <li>Works only in a page (or a component under it), not in the app shell.</li>
                </ul>
            </template>

            <DocsArticleSection id="basic-usage" title="Basic Usage">
                <template #description>
                    Call it in the setup of a page. <b>busy</b> keeps the page while a save is in progress. The texts can be replaced.
                </template>
                <DocsCodeExample eyebrow="Example" title="Basic usage" language="typescript">{{ code }}</DocsCodeExample>
                <div class="flex flex-col gap-2 w-fit">
                    <InputsCheckBox v-model="dirty" slim name="leaveDirty" label="There are unsaved changes"/>
                    <ButtonsButton slim outline to="/components">Leave the page</ButtonsButton>
                </div>
            </DocsArticleSection>

            <DocsArticleSection id="functions" title="Functions">
                <DocsMethodsTable :rows="documentedFunctions" title="Functions"/>
            </DocsArticleSection>
        </DocsArticle>

        <DocsOnThisPage :sections="pageSections"/>
    </div>
</template>
