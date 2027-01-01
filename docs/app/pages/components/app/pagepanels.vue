<script setup lang="ts">
    const expanded = ref(false);

    const documentedProps = [
        { property: 'expanded', description: 'Fills the whole space (v-model:expanded).', type: 'boolean', default: false, required: false },
        { property: 'paddedClass', description: 'The spacing while not expanded.', type: 'string', default: 'px-20 py-12 gap-4', required: false },
    ];

    const documentedSlots = [
        { name: 'default', description: 'The blocks of the page.' },
    ];

    const pageSections = [
        { id: 'overview', title: 'Overview' },
        { id: 'basic-usage', title: 'Basic Usage' },
        { id: 'slots', title: 'Slots' },
        { id: 'props', title: 'Props' },
    ];

    const code = `<AppPagePanels>
    <ContainersBlock class="w-64">…</ContainersBlock>
    <ContainersBlock class="grow">…</ContainersBlock>
</AppPagePanels>`;
</script>

<template>
    <div class="flex gap-4">
        <DocsArticle title="AppPagePanels">
            <template #header>
                <b>AppPagePanels</b> is the area of a page with its padding, and a button in the corner that lets the content fill the whole
                space. Blocks inside then lose their rounding and shadow.
            </template>
            <template #wip>
                <ul class="list-disc pl-4">
                    <li>The default padding suits wide screens; it does not shrink on phones.</li>
                    <li>While expanded, the corner button covers a little of the first block.</li>
                </ul>
            </template>

            <DocsArticleSection id="basic-usage" title="Basic Usage">
                <template #description>
                    Wrap the blocks of a page. It fills its parent, so the parent needs a height. <b>ContainersBlock</b> reads the state by
                    itself; another component can inject <b>pageExpanded</b>.
                </template>
                <DocsCodeExample eyebrow="Example" title="Basic usage" language="vue">{{ code }}</DocsCodeExample>
                <div class="w-full h-72 overflow-hidden rounded-lg border border-UI-bg-dark/10 dark:border-UI-bg-light/10">
                    <AppPagePanels v-model:expanded="expanded" padded-class="px-10 py-8 gap-4">
                        <ContainersBlock class="w-1/3">List</ContainersBlock>
                        <ContainersBlock class="grow">{{ expanded ? 'Fills the whole space' : 'With the page padding' }}</ContainersBlock>
                    </AppPagePanels>
                </div>
            </DocsArticleSection>

            <DocsArticleSection id="slots" title="Slots">
                <DocsSlotsTable :rows="documentedSlots"/>
            </DocsArticleSection>

            <DocsArticleSection id="props" title="Props">
                <DocsPropsTable :rows="documentedProps"/>
            </DocsArticleSection>
        </DocsArticle>

        <DocsOnThisPage :sections="pageSections"/>
    </div>
</template>
