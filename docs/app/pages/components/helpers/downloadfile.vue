<script setup lang="ts">
    // Saves a small JSON file
    const save = () => downloadFile(JSON.stringify({ name: 'FooBar UI' }, null, 4), 'example', 'json');

    const documentedFunctions = [
        { method: 'downloadFile(content, name, extension, type?)', description: 'Starts the download.', parameters: [{ name: 'content', type: 'string | Blob', description: 'What the file holds.', required: true, default: '' }, { name: 'name', type: 'string', description: 'Name without the extension.', required: true, default: '' }, { name: 'extension', type: 'string', description: 'json, md, zip, csv, txt…', required: true, default: '' }, { name: 'type', type: 'string', description: 'MIME type.', required: false, default: 'by extension' }], returns: 'void' },
    ];

    const pageSections = [
        { id: 'overview', title: 'Overview' },
        { id: 'basic-usage', title: 'Basic Usage' },
        { id: 'functions', title: 'Functions' },
    ];

    const code = `downloadFile(JSON.stringify(data, null, 4), 'my data', 'json');`;
</script>

<template>
    <div class="flex gap-4">
        <DocsArticle title="downloadFile" :tag="false">
            <template #header>
                <b>downloadFile</b> saves a text or a blob as a file on the user's computer.
            </template>
            <template #wip>
                <ul class="list-disc pl-4">
                    <li>Exporting a theme still has its own code for this.</li>
                </ul>
            </template>

            <DocsArticleSection id="basic-usage" title="Basic Usage">
                <template #description>
                    Give the content, a name and the extension. Characters a file name can't have become dashes. The usual types are known;
                    another one is the fourth parameter.
                </template>
                <DocsCodeExample eyebrow="Example" title="Basic usage" language="typescript">{{ code }}</DocsCodeExample>
                <ButtonsButton slim outline class="w-fit" @click="save">Download example.json</ButtonsButton>
            </DocsArticleSection>

            <DocsArticleSection id="functions" title="Functions">
                <DocsMethodsTable :rows="documentedFunctions" title="Functions"/>
            </DocsArticleSection>
        </DocsArticle>

        <DocsOnThisPage :sections="pageSections"/>
    </div>
</template>
