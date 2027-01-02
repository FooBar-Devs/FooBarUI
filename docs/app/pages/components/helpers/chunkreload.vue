<script setup lang="ts">
    const pageSections = [
        { id: 'overview', title: 'Overview' },
        { id: 'basic-usage', title: 'Basic Usage' },
    ];

    const code = `// app/plugins/chunkReload.client.ts
nuxtApp.hook('app:chunkError', reload);
// and a Vue error that says a module could not be fetched`;
</script>

<template>
    <div class="flex gap-4">
        <DocsArticle title="Chunk Reload" :tag="false">
            <template #header>
                After a new deploy an open tab can ask for files that are no longer there. This plugin then reloads the page once, so the
                browser gets the new version.
            </template>
            <template #wip>
                <ul class="list-disc pl-4">
                    <li>It is on in every app that uses the layer.</li>
                    <li>The reload does not ask first, so unsaved changes on the page are lost.</li>
                </ul>
            </template>

            <DocsArticleSection id="basic-usage" title="Basic Usage">
                <template #description>
                    It is part of the layer and needs nothing. A mark in <b>sessionStorage</b> stops it from reloading again and again; it is
                    removed a few seconds after the page has loaded. Offline it does nothing: <b>AppPageLoading</b> says
                    that there is no connection.
                </template>
                <DocsCodeExample eyebrow="Example" title="Basic usage" language="typescript">{{ code }}</DocsCodeExample>
            </DocsArticleSection>
        </DocsArticle>

        <DocsOnThisPage :sections="pageSections"/>
    </div>
</template>
