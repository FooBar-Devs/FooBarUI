<script setup lang="ts">
    const { visible } = usePageLoading();

    // Shows it as if a page were loading
    const show = async () => {
        visible.value = true;
        await wait(3);
        visible.value = false;
    };
    onBeforeUnmount(() => { visible.value = false; });

    const documentedFunctions = [
        { method: 'usePageLoading()', description: 'The shared state of the loading page.', parameters: [], returns: '{ visible: Ref<boolean>, target: Ref<string | null> }' },
    ];

    const pageSections = [
        { id: 'overview', title: 'Overview' },
        { id: 'basic-usage', title: 'Basic Usage' },
        { id: 'functions', title: 'Functions' },
    ];

    const code = `const { visible, target } = usePageLoading();
// visible: the note is shown; target: path of the page that is loading`;
</script>

<template>
    <div class="flex gap-4">
        <DocsArticle title="AppPageLoading">
            <template #header>
                <b>AppPageLoading</b> shows a bar on top and a short note while the code of the next page is loading. A change faster than a
                quarter of a second shows nothing.
            </template>
            <template #wip>
                <ul class="list-disc pl-4">
                    <li>It is on in every app that uses the layer; decide whether it should be optional.</li>
                    <li>It lies on z-9000, as in Educoder: above the dialogs, below popups.</li>
                </ul>
            </template>

            <DocsArticleSection id="basic-usage" title="Basic Usage">
                <template #description>
                    The layer's app shell already renders it, so there is nothing to add. <b>usePageLoading()</b> tells where the change goes, so
                    a menu can mark that link.
                </template>
                <DocsCodeExample eyebrow="Example" title="Basic usage" language="typescript">{{ code }}</DocsCodeExample>
                <ButtonsButton slim class="w-fit" :disabled="visible" @click="show">Show it for 3 seconds</ButtonsButton>
            </DocsArticleSection>

            <DocsArticleSection id="functions" title="Functions">
                <DocsMethodsTable :rows="documentedFunctions" title="Functions"/>
            </DocsArticleSection>
        </DocsArticle>

        <DocsOnThisPage :sections="pageSections"/>
    </div>
</template>
