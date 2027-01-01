<script setup lang="ts">
    const kind = ref('a');
    const kinds = [{ value: 'a', label: 'Key A' }, { value: 'b', label: 'Key B' }];
    const panels = [{ id: 'one', title: 'One' }, { id: 'two', title: 'Two' }];
    const startLayout = panelsSplit('row', [panelsGroup(['one']), panelsGroup(['two'])]);
    const { layout, defaultLayout } = usePanelsLayout(() => `docs-demo-${kind.value}`, () => startLayout);

    const documentedFunctions = [
        { method: 'usePanelsLayout(key, fallback)', description: 'The remembered layout and the one Reset goes back to.', parameters: [{ name: 'key', type: '() => string', description: 'Name of the layout.', required: true, default: '' }, { name: 'fallback', type: '() => PanelsNode', description: 'The layout before the user changes it.', required: true, default: '' }], returns: '{ layout, defaultLayout }' },
    ];

    const pageSections = [
        { id: 'overview', title: 'Overview' },
        { id: 'basic-usage', title: 'Basic Usage' },
        { id: 'functions', title: 'Functions' },
    ];

    const code = `const { layout, defaultLayout } = usePanelsLayout(() => \`task-\${kind.value}\`, () => startLayout);

<ContainersPanels v-model:layout="layout" :panels="panels" :default-layout="defaultLayout"/>`;
</script>

<template>
    <div class="flex gap-4">
        <DocsArticle title="usePanelsLayout" :tag="false">
            <template #header>
                <b>usePanelsLayout</b> remembers the layout of <b>ContainersPanels</b> in this browser under a key that can change, so one page
                can keep a layout for each kind of content.
            </template>
            <template #wip>
                <ul class="list-disc pl-4">
                    <li>All layouts are stored together under panelsLayouts in localStorage.</li>
                </ul>
            </template>

            <DocsArticleSection id="basic-usage" title="Basic Usage">
                <template #description>
                    Pass the key and the layout to start from as functions. For one fixed key the <b>storage-key</b> prop of ContainersPanels is
                    enough.
                </template>
                <DocsCodeExample eyebrow="Example" title="Basic usage" language="typescript">{{ code }}</DocsCodeExample>
                <div class="flex flex-col gap-2 w-full">
                    <ButtonsTabs v-model="kind" :tabs="kinds" slim class="w-fit"/>
                    <div class="h-56">
                        <ContainersPanels v-model:layout="layout" :panels="panels" :default-layout="defaultLayout" slim name="layoutDemo" label="Demo panels">
                            <template #one><p class="p-3 text-xs">Move the panels, then switch the key: each has its own layout.</p></template>
                            <template #two><p class="p-3 text-xs">Second panel</p></template>
                        </ContainersPanels>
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
