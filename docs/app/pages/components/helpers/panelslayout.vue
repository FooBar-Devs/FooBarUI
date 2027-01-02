<script setup lang="ts">
    const tabsOf = (values: readonly string[]) => values.map((value) => ({ value, label: value }));

    // #region LIVE EXAMPLE

        const KINDS = ['task', 'exam'] as const;
        const STORAGES = ['local', 'session', 'none'] as const;

        const kind = ref<typeof KINDS[number]>('task');
        const storage = ref<typeof STORAGES[number]>('local');
        const withHelp = ref(false);
        const version = ref(1);

        const panels = computed<PanelDefinition[]>(() => [
            { id: 'files', title: 'Files', icon: 'tabler:folder', closable: true },
            { id: 'editor', title: 'Editor', icon: 'tabler:code', closable: true },
            { id: 'console', title: 'Console', icon: 'tabler:terminal-2', closable: true },
            ...(withHelp.value ? [{ id: 'help', title: 'Help', icon: 'tabler:help', closable: true }] : []),
        ]);
        const help = computed(() => withHelp.value ? ['help'] : []);

        // one for narrow windows, one for wide ones
        const startLayout = (size: number): PanelsNode => size === 0
            ? panelsGroup(['editor', 'files', 'console', ...help.value])
            : panelsSplit('row', [panelsGroup(['files', ...help.value]), panelsSplit('column', [panelsGroup(['editor']), panelsGroup(['console'])], [0.65, 0.35])], [0.35, 0.65]);

        const presets: PanelsPreset[] = [
            { id: 'columns', name: 'Columns', layout: panelsSplit('row', [panelsGroup(['files']), panelsGroup(['editor']), panelsGroup(['console'])]) },
            { id: 'focus', name: 'Focus', layout: panelsGroup(['editor', 'files', 'console']) },
            { id: 'below', name: 'Below', layout: panelsSplit('column', [panelsGroup(['editor', 'files']), panelsGroup(['console'])], [0.7, 0.3]) },
        ];

        // the place it is kept in is read once, so each has its own
        const states = Object.fromEntries(STORAGES.map((name) => [name, usePanelsLayout(() => `docs-${kind.value}`, startLayout, {
            panels, presets, version, breakpoints: [900], from: 'docs-task', storage: name,
        })])) as Record<typeof STORAGES[number], PanelsLayoutState>;
        const layouts = computed(() => states[storage.value]);
        const layout = computed({ get: () => layouts.value.layout.value, set: (next) => { layouts.value.layout.value = next; } });

    // #endregion

    // #region API

        const documentedParameters = [
            { property: 'key', description: 'Name of the layout. It can change; without one nothing is remembered.', type: 'string | Ref | () => string', default: '', required: true },
            { property: 'fallback', description: 'The layout until the user changes it. Gets the size when there are breakpoints: 0 is the narrowest.', type: '(size: number) => PanelsNode', default: '', required: true },
            { property: 'panels', description: 'The panels that exist now. Needed for those the default layout does not open.', type: '(PanelDefinition | string)[] | Ref', default: 'those of the default layout', required: false },
            { property: 'version', description: 'Layouts remembered with another one no longer count. Raise it when the default changed too much.', type: 'string | number | Ref', default: '', required: false },
            { property: 'from', description: 'Other keys: a key without a layout starts from theirs.', type: 'string | string[] | Ref', default: '', required: false },
            { property: 'presets', description: 'Layouts the app offers: { id, name, icon?, layout }.', type: 'PanelsPreset[] | Ref', default: '[]', required: false },
            { property: 'breakpoints', description: 'Window widths in px. Each range between them remembers its own layout.', type: 'number[]', default: '[]', required: false },
            { property: 'storage', description: 'This browser, this tab, nowhere, or your own { load, save }, e.g. on a server.', type: '\'local\' | \'session\' | \'none\' | PanelsStorage', default: 'local', required: false },
            { property: 'forgetActive', description: 'After a reload the tabs shown are those of the default layout; only the places and sizes are remembered.', type: 'boolean', default: false, required: false },
        ];

        const documentedState = [
            { property: 'layout', description: 'For v-model:layout; null when every panel was closed.', type: 'Ref<PanelsNode | null>', default: '', required: false },
            { property: 'defaultLayout', description: 'For default-layout: what Reset goes back to.', type: 'Ref<PanelsNode>', default: '', required: false },
            { property: 'size', description: 'Which range of the breakpoints the window is in.', type: 'Ref<number>', default: 0, required: false },
            { property: 'isChanged', description: 'The layout differs from the default one. Another shown tab does not count.', type: 'Ref<boolean>', default: false, required: false },
            { property: 'closed', description: 'Ids of the panels that are not open.', type: 'Ref<string[]>', default: '[]', required: false },
            { property: 'presets, saved', description: 'The layouts of the app, and those the user saved.', type: 'Ref<{ id, name, layout }[]>', default: '[]', required: false },
            { property: 'activeId', description: 'The id of the one that is shown, if any.', type: 'Ref<string>', default: '', required: false },
            { property: 'history', description: 'Undo and redo, for ButtonsHistory. Choosing a tab is not a step.', type: 'useDraftHistory()', default: '', required: false },
            { property: 'isLoading', description: 'Your own storage has not answered yet.', type: 'Ref<boolean>', default: false, required: false },
        ];

        const id = { name: 'id', type: 'string', description: 'Of a saved layout.', required: true, default: '' };
        const name = { name: 'name', type: 'string', description: 'Its name.', required: true, default: '' };
        const documentedMethods = [
            { method: 'reset', description: 'Back to the default layout. A later change of it reaches the user again.', parameters: [], returns: 'void' },
            { method: 'open', description: 'Opens a closed panel where the default layout has it.', parameters: [{ name: 'panelId', type: 'string', description: 'The panel.', required: true, default: '' }], returns: 'void' },
            { method: 'apply', description: 'Shows a layout. Panels that do not exist are left out; false when none is left.', parameters: [{ name: 'source', type: 'string | PanelsNode', description: 'The id of a saved one or a preset, or a layout.', required: true, default: '' }], returns: 'boolean' },
            { method: 'saveAs', description: 'Saves the shown layout under a name, in place of one with that name.', parameters: [name], returns: 'string (its id)' },
            { method: 'rename', description: 'Another name for a saved one; false when it is taken or empty.', parameters: [id, name], returns: 'boolean' },
            { method: 'remove', description: 'Deletes a saved one.', parameters: [id], returns: 'void' },
            { method: 'exportText', description: 'The shown layout as text.', parameters: [], returns: 'string' },
            { method: 'importText', description: 'Shows a layout from such a text; false when it is not one of these panels.', parameters: [{ name: 'text', type: 'string', description: 'From exportText.', required: true, default: '' }], returns: 'boolean' },
        ];

        const code = `const layouts = usePanelsLayout(() => \`task-\${kind.value}\`, () => startLayout, { panels: () => panels });
const { layout, defaultLayout } = layouts;

<ContainersPanels v-model:layout="layout" :panels="panels" :default-layout="defaultLayout"/>
<ContainersPanelsMenu :layouts="layouts" :panels="panels"/>`;
        const codeStorage = `usePanelsLayout('editor', () => startLayout, {
    storage: {
        load: (key) => api.get(\`/me/layouts/\${key}\`),
        save: (key, remembered) => api.put(\`/me/layouts/\${key}\`, remembered),
    },
});`;

        const pageSections = [
            { id: 'overview', title: 'Overview' },
            { id: 'basic-usage', title: 'Basic Usage' },
            { id: 'live-example', title: 'Live Example' },
            { id: 'good-to-know', title: 'Good to Know' },
            { id: 'options', title: 'Options' },
            { id: 'state', title: 'State' },
            { id: 'methods', title: 'Methods' },
        ];

    // #endregion
</script>

<template>
    <div class="flex gap-4">
        <DocsArticle title="usePanelsLayout" :tag="false">
            <template #header>
                <b>usePanelsLayout</b> remembers the layout of <b>ContainersPanels</b> under a key that can change, so one page can keep a layout for
                each kind of content. It also keeps layouts under a name, and can undo.
            </template>

            <DocsArticleSection id="basic-usage" title="Basic Usage">
                <template #description>
                    Pass the key and the layout to start from. <b>ContainersPanelsMenu</b> is a ready-made button for the rest. When one fixed key is
                    all you need, the <b>storage-key</b> prop of ContainersPanels is enough.
                </template>
                <DocsCodeExample eyebrow="Example" title="Basic usage" language="typescript">{{ code }}</DocsCodeExample>
                <DocsCodeExample eyebrow="Example" title="Kept on a server" language="typescript">{{ codeStorage }}</DocsCodeExample>
            </DocsArticleSection>

            <DocsArticleSection id="live-example" title="Live Example">
                <template #description>
                    Move the panels, then switch the key or reload the page. <b>Help</b> is a new panel: it opens in its place also in a layout you
                    changed. A window narrower than 900 px has its own layout.
                </template>
                <div class="flex flex-col gap-4">
                    <DocsPanel icon="tabler:adjustments-horizontal" eyebrow="Playground" title="Controls" body-class="p-4">
                        <div class="flex flex-wrap items-end gap-x-6 gap-y-3">
                            <InputsHelpersInputWrapper slim label="Key"><template #input><ButtonsTabs v-model="kind" :tabs="tabsOf(KINDS)" slim/></template></InputsHelpersInputWrapper>
                            <InputsHelpersInputWrapper slim label="Storage"><template #input><ButtonsTabs v-model="storage" :tabs="tabsOf(STORAGES)" slim/></template></InputsHelpersInputWrapper>
                            <InputsCheckBox v-model="withHelp" slim label="Help panel" name="layoutHelp"/>
                            <ButtonsButton slim outline color="neutral" @click="version++">Raise the version ({{ version }})</ButtonsButton>
                        </div>
                    </DocsPanel>

                    <DocsPanel icon="tabler:test-pipe" eyebrow="Preview" title="Rendered Component" body-class="p-4">
                        <div class="flex flex-col gap-3">
                            <div class="flex flex-wrap items-center gap-3">
                                <ContainersPanelsMenu :key="storage" :layouts="layouts" :panels="panels" slim/>
                                <ButtonsHistory :history="layouts.history" slim/>
                                <span class="text-xs opacity-70">{{ layouts.isChanged.value ? 'Changed' : 'Default' }}, closed: {{ layouts.closed.value.join(', ') || 'none' }}</span>
                            </div>
                            <div class="h-80">
                                <ContainersPanels v-model:layout="layout" :panels="panels" :default-layout="layouts.defaultLayout.value" slim name="layoutDemo" label="Demo panels">
                                    <template v-for="panel in panels" :key="panel.id" #[panel.id]><p class="p-3 text-xs">{{ panel.title }}</p></template>
                                </ContainersPanels>
                            </div>
                        </div>
                    </DocsPanel>
                </div>
            </DocsArticleSection>

            <DocsArticleSection id="good-to-know" title="Good to Know">
                <ul class="list-disc pl-5 text-sm">
                    <li>Only a changed layout is kept. Until then, and after a reset, the user gets every change of the default one.</li>
                    <li>A panel the user closed stays closed. Only one that did not exist when the layout was saved opens by itself.</li>
                    <li>Layouts that were not used for 90 days are cleaned up, and at most 50 are kept. Those saved under a name stay.</li>
                    <li>Undo starts fresh when the key or the range of window widths changes.</li>
                    <li>With your own storage the default layout is shown until it answers; what the user changes meanwhile wins.</li>
                </ul>
            </DocsArticleSection>

            <DocsArticleSection id="options" title="Options">
                <template #description>After the key and the default layout, the rest goes into one object.</template>
                <DocsPropsTable :rows="documentedParameters" title="Options"/>
            </DocsArticleSection>

            <DocsArticleSection id="state" title="State">
                <DocsPropsTable :rows="documentedState" title="State"/>
            </DocsArticleSection>

            <DocsArticleSection id="methods" title="Methods">
                <DocsMethodsTable :rows="documentedMethods"/>
            </DocsArticleSection>
        </DocsArticle>

        <DocsOnThisPage :sections="pageSections"/>
    </div>
</template>
