<script setup lang="ts">
    const TEXT = 'The theme sets the colours, and the colours follow the theme: change the theme and every colour changes.';
    const query = ref('colour');
    const found = ref(0);
    const content = useTemplateRef<HTMLElement>('content');

    // Writes the text again and marks what is searched
    const mark = () => {
        if (!content.value) return;
        content.value.textContent = TEXT;
        found.value = markText(content.value, query.value, 'rounded-xs text-inherit bg-UI-warning-light/40 dark:bg-UI-warning-dark/40').length;
    };
    watch(query, mark);
    onMounted(mark);

    const documentedFunctions = [
        { method: 'markText(root, query, markClass?)', description: 'Wraps each match in a mark element.', parameters: [{ name: 'root', type: 'HTMLElement', description: 'Where to search.', required: true, default: '' }, { name: 'query', type: 'string', description: 'The text.', required: true, default: '' }, { name: 'markClass', type: 'string', description: 'Classes of the marks.', required: false, default: '\'\'' }], returns: 'HTMLElement[]' },
    ];

    const pageSections = [
        { id: 'overview', title: 'Overview' },
        { id: 'basic-usage', title: 'Basic Usage' },
        { id: 'functions', title: 'Functions' },
    ];

    const code = `const marks = markText(element, query, 'bg-UI-warning-light/40 dark:bg-UI-warning-dark/40');
marks[0]?.scrollIntoView({ block: 'center' });`;
</script>

<template>
    <div class="flex gap-4">
        <DocsArticle title="markText" :tag="false">
            <template #header>
                <b>markText</b> marks every place of a searched text inside an element and returns the marks in order, e.g. to scroll to
                them. Case is ignored, and tags stay as they are.
            </template>
            <template #wip>
                <ul class="list-disc pl-4">
                    <li>A match that crosses a tag (half of it bold) is not found.</li>
                </ul>
            </template>

            <DocsArticleSection id="basic-usage" title="Basic Usage">
                <template #description>
                    Call it on rendered content that Vue does not change (<b>v-html</b>, Markdown), and render the content again before the next
                    search.
                </template>
                <DocsCodeExample eyebrow="Example" title="Basic usage" language="typescript">{{ code }}</DocsCodeExample>
                <div class="flex flex-col gap-2 w-full">
                    <InputsText v-model="query" slim clearable name="markQuery" icon="tabler:search" label="Search" class="max-w-xs"/>
                    <p ref="content"/>
                    <p class="text-xs opacity-60">{{ found }} found</p>
                </div>
            </DocsArticleSection>

            <DocsArticleSection id="functions" title="Functions">
                <DocsMethodsTable :rows="documentedFunctions" title="Functions"/>
            </DocsArticleSection>
        </DocsArticle>

        <DocsOnThisPage :sections="pageSections"/>
    </div>
</template>
