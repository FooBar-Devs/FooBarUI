<script setup lang="ts">
    const text = ref('FooBar UI');

    const documentedFunctions = [
        { method: 'copyText(text)', description: 'Copies and shows a popup.', parameters: [{ name: 'text', type: 'string', description: 'What to copy.', required: true, default: '' }], returns: 'Promise<boolean>' },
    ];

    const pageSections = [
        { id: 'overview', title: 'Overview' },
        { id: 'basic-usage', title: 'Basic Usage' },
        { id: 'functions', title: 'Functions' },
    ];

    const code = `await copyText(user.email);`;
</script>

<template>
    <div class="flex gap-4">
        <DocsArticle title="copyText" :tag="false">
            <template #header>
                <b>copyText</b> copies a text to the clipboard and says so in a popup, or says that the browser did not allow it.
            </template>
            <template #wip>
                <ul class="list-disc pl-4">
                    <li>The runner, the page link command and the Markdown copy button still copy on their own.</li>
                    <li>A long text is shown whole in the popup.</li>
                </ul>
            </template>

            <DocsArticleSection id="basic-usage" title="Basic Usage">
                <template #description>
                    Call it from a click or a context menu. It returns whether the text was copied.
                </template>
                <DocsCodeExample eyebrow="Example" title="Basic usage" language="typescript">{{ code }}</DocsCodeExample>
                <div class="flex items-end gap-2 w-full max-w-sm">
                    <InputsText v-model="text" slim name="copyText" label="Text" class="grow"/>
                    <ButtonsButton slim :disabled="!text" @click="copyText(text)">Copy</ButtonsButton>
                </div>
            </DocsArticleSection>

            <DocsArticleSection id="functions" title="Functions">
                <DocsMethodsTable :rows="documentedFunctions" title="Functions"/>
            </DocsArticleSection>
        </DocsArticle>

        <DocsOnThisPage :sections="pageSections"/>
    </div>
</template>
