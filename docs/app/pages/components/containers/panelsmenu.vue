<script setup lang="ts">
    const panels: PanelDefinition[] = [
        { id: 'one', title: 'One', icon: 'tabler:number-1', closable: true },
        { id: 'two', title: 'Two', icon: 'tabler:number-2', closable: true },
        { id: 'three', title: 'Three', icon: 'tabler:number-3', closable: true },
    ];
    const presets: PanelsPreset[] = [
        { id: 'columns', name: 'Columns', layout: panelsSplit('row', [panelsGroup(['one']), panelsGroup(['two']), panelsGroup(['three'])]) },
        { id: 'tabs', name: 'Tabs', layout: panelsGroup(['one', 'two', 'three']) },
    ];
    const layouts = usePanelsLayout('docs-menu', () => panelsSplit('row', [panelsGroup(['one', 'two']), panelsGroup(['three'])]), { panels, presets });
    const { layout, defaultLayout } = layouts;

    const slim = ref(true);
    const noSaving = ref(false);
    const noExport = ref(false);

    const documentedProps = [
        { property: 'layouts', description: 'What usePanelsLayout returned.', type: 'PanelsLayoutState', default: '', required: true },
        { property: 'panels', description: 'Names and icons of the panels; without them the closed ones are not listed.', type: 'PanelDefinition[]', default: '[]', required: false },
        { property: 'slim', description: 'Compact button.', type: 'boolean', default: false, required: false },
        { property: 'noSaving', description: 'The user can not save layouts.', type: 'boolean', default: false, required: false },
        { property: 'noExport', description: 'No copying, downloading and loading.', type: 'boolean', default: false, required: false },
    ];

    const pageSections = [
        { id: 'overview', title: 'Overview' },
        { id: 'basic-usage', title: 'Basic Usage' },
        { id: 'live-example', title: 'Live Example' },
        { id: 'props', title: 'Props' },
    ];

    const code = `<script setup lang="ts">
    const layouts = usePanelsLayout('editor', () => startLayout, { panels, presets });
    const { layout, defaultLayout } = layouts;
<\/script>

<template>
    <ContainersPanelsMenu :layouts="layouts" :panels="panels"/>
    <ContainersPanels v-model:layout="layout" :panels="panels" :default-layout="defaultLayout"/>
</template>`;
</script>

<template>
    <div class="flex gap-4">
        <DocsArticle title="ContainersPanelsMenu">
            <template #header>
                <b>ContainersPanelsMenu</b> is a button with the layouts of <b>ContainersPanels</b>: ready-made ones, the user's own under a name, undo
                and the default.
            </template>

            <DocsArticleSection id="basic-usage" title="Basic Usage">
                <template #description>It works with what <b>usePanelsLayout</b> returns. Without presets, or with every panel open, those parts are not shown.</template>
                <DocsCodeExample eyebrow="Example" title="Basic usage" language="vue">{{ code }}</DocsCodeExample>
            </DocsArticleSection>

            <DocsArticleSection id="live-example" title="Live Example">
                <div class="grid grid-cols-1 @3xl/article:grid-cols-2 gap-4">
                    <DocsPanel icon="tabler:adjustments-horizontal" eyebrow="Playground" title="Controls" body-class="p-4">
                        <div class="grid grid-cols-2 gap-2">
                            <InputsCheckBox v-model="slim" slim label="Slim" name="panelsMenuSlim"/>
                            <InputsCheckBox v-model="noSaving" slim label="No saving" name="panelsMenuNoSaving"/>
                            <InputsCheckBox v-model="noExport" slim label="No export" name="panelsMenuNoExport"/>
                        </div>
                    </DocsPanel>
                    <DocsPanel icon="tabler:test-pipe" eyebrow="Preview" title="Rendered Component" body-class="p-4">
                        <div class="flex flex-col gap-3">
                            <ContainersPanelsMenu :layouts="layouts" :panels="panels" :slim="slim" :no-saving="noSaving" :no-export="noExport"/>
                            <div class="h-56">
                                <ContainersPanels v-model:layout="layout" :panels="panels" :default-layout="defaultLayout" slim name="menuDemo" label="Demo panels">
                                    <template v-for="panel in panels" :key="panel.id" #[panel.id]><p class="p-3 text-xs">{{ panel.title }}</p></template>
                                </ContainersPanels>
                            </div>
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
