<script setup lang="ts">
    import type { ButtonColor } from '../../../../../app/components/buttons/Button.vue';

    const COLORS: ButtonColor[] = ['primary', 'secondary', 'confirm', 'warning', 'error', 'neutral'];

    const color = ref<ButtonColor>('primary');
    const outline = ref(false);
    const slim = ref(false);
    const icon = ref(false);
    const disabled = ref(false);
    const success = ref(false);
    const unsized = ref(false);
    const refused = ref(false);
    const lastEvent = ref('');

    const source = computed(() => `/api/docs-download${refused.value ? '?status=403' : unsized.value ? '?unsized' : ''}`);

    // Makes a file on the spot, as an app would pack a ZIP
    const makeReport = async ({ signal }: { signal: AbortSignal }) => {
        await wait(1.5);
        return signal.aborted ? null : JSON.stringify({ made: new Date().toISOString() }, null, 4);
    };

    const documentedProps = [
        { property: 'source', description: 'Address of the file, or a function that makes the content: a text, a Blob or a File. null from the function: there is nothing to save, and the button goes back without an error.', type: 'string | DownloadSource', default: '', required: true },
        { property: 'name', description: 'File name with its extension. Left out: the one from the server, the address or the File.', type: 'string', default: "''", required: false },
        { property: 'headers', description: 'Headers of the request to an address, e.g. Authorization.', type: 'Record<string, string>', default: '{}', required: false },
        { property: 'label', description: 'Text, or the name of an icon-only button. Left out: "Download", translated.', type: 'string', default: "''", required: false },
        { property: 'color', description: 'Colour, as in ButtonsButton. The result has its own (confirm, error).', type: 'ButtonColor', default: 'primary', required: false },
        { property: 'outline', description: 'Outline button style.', type: 'boolean', default: false, required: false },
        { property: 'slim', description: 'Compact size.', type: 'boolean', default: false, required: false },
        { property: 'icon', description: 'Only the icon; the label goes into the tooltip.', type: 'boolean', default: false, required: false },
        { property: 'disabled', description: 'Can\'t be started. A running download can still be cancelled.', type: 'boolean', default: false, required: false },
        { property: 'success', description: 'Also a popup when the file is saved.', type: 'boolean', default: false, required: false },
        { property: 'error', description: 'A popup with the reason when it fails.', type: 'boolean', default: true, required: false },
    ];

    const documentedEvents = [
        { method: 'start', description: 'The download begins.', parameters: [], returns: 'void' },
        { method: 'progress', description: 'After every received piece.', parameters: [{ name: 'value', type: 'DownloadProgress', description: '{ loaded, total, ratio }; total and ratio are null when the size is not known.', required: true, default: '' }], returns: 'void' },
        { method: 'done', description: 'The file was saved.', parameters: [], returns: 'void' },
        { method: 'fail', description: 'It failed.', parameters: [], returns: 'void' },
        { method: 'cancel', description: 'The user (or cancel()) stopped it.', parameters: [], returns: 'void' },
    ];

    const documentedMethods = [
        { method: 'start()', description: 'Starts the download, as a click does.', parameters: [], returns: 'Promise<boolean>' },
        { method: 'cancel()', description: 'Stops the running download.', parameters: [], returns: 'void' },
        { method: 'state', description: "How it stands: 'idle', 'busy', 'done' or 'fail'.", parameters: [], returns: 'Ref<string>' },
    ];

    const pageSections = [
        { id: 'overview', title: 'Overview' },
        { id: 'basic-usage', title: 'Basic Usage' },
        { id: 'made-on-the-spot', title: 'Made on the Spot' },
        { id: 'live-example', title: 'Live Example' },
        { id: 'events', title: 'Events' },
        { id: 'methods', title: 'Methods' },
        { id: 'props', title: 'Props' },
    ];

    const basicExample =
`<ButtonsDownload slim source="/api/exams/5/export" label="Export"
    :headers="{ Authorization: \`Bearer \${token}\` }"/>`;

    const functionExample =
`<!-- a function: it runs on the click, and its result is saved -->
<ButtonsDownload slim outline name="project.zip" label="Save as ZIP"
    :source="({ signal, onProgress }) => zipFiles(files, { signal, onProgress })"/>`;
</script>

<template>
    <div class="flex gap-4">
        <DocsArticle title="ButtonsDownload">
            <template #header>
                <b>ButtonsDownload</b> downloads a file from an address, or one made when it is clicked. It shows how far the download
                is, then that it is saved or has failed. A click meanwhile cancels it.
            </template>
            <template #wip>
                <ul class="list-disc pl-4">
                    <li>Leaving the page cancels the download. Call <b>downloadUrl</b> from a store when it should go on.</li>
                </ul>
            </template>

            <DocsArticleSection id="basic-usage" title="Basic Usage">
                <template #description>
                    Give it the address. The name comes from the server or the address, unless <b>name</b> says another one.
                </template>

                <DocsCodeExample eyebrow="Example" title="Basic Template">{{ basicExample }}</DocsCodeExample>
                <ButtonsDownload slim source="/api/docs-download" label="Export" class="w-fit"/>
            </DocsArticleSection>

            <DocsArticleSection id="made-on-the-spot" title="Made on the Spot">
                <template #description>
                    With a function the button waits for the content. Call <b>onProgress</b> to move the line, and stop when
                    <b>signal</b> is aborted.
                </template>

                <DocsCodeExample eyebrow="Example" title="A Function as the Source">{{ functionExample }}</DocsCodeExample>
                <ButtonsDownload slim outline name="report.json" label="Make a report" :source="makeReport" class="w-fit"/>
            </DocsArticleSection>

            <DocsArticleSection id="live-example" title="Live Example">
                <template #description>
                    Change the options and download the example file.
                </template>

                <div class="grid gap-4 grid-cols-1 @3xl/article:grid-cols-2">
                    <DocsPanel icon="tabler:adjustments-horizontal" eyebrow="Playground" title="Controls" body-class="p-4">
                        <div class="grid grid-cols-2 gap-2">
                            <InputsDropdown v-model="color" slim name="downloadColor" label="Color" class="col-span-2"
                                :list="COLORS" :show-items-amount="6"/>
                            <InputsCheckBox v-model="outline" slim name="downloadOutline" label="Outline"/>
                            <InputsCheckBox v-model="slim" slim name="downloadSlim" label="Slim"/>
                            <InputsCheckBox v-model="icon" slim name="downloadIcon" label="Icon only"/>
                            <InputsCheckBox v-model="disabled" slim name="downloadDisabled" label="Disabled"/>
                            <InputsCheckBox v-model="success" slim name="downloadSuccess" label="Success popup"/>
                            <InputsCheckBox v-model="unsized" slim name="downloadUnsized" label="Unknown size"/>
                            <InputsCheckBox v-model="refused" slim name="downloadRefused" label="Server refuses"/>
                        </div>
                    </DocsPanel>

                    <DocsPanel icon="tabler:test-pipe" eyebrow="Preview" title="Rendered Button" body-class="p-5">
                        <div class="flex items-center gap-3">
                            <ButtonsDownload :source="source" :color="color" :outline="outline" :slim="slim" :icon="icon" :disabled="disabled"
                                :success="success" @start="lastEvent = 'start'" @progress="lastEvent = 'progress'" @done="lastEvent = 'done'"
                                @fail="lastEvent = 'fail'" @cancel="lastEvent = 'cancel'"/>
                            <span class="text-xs opacity-70">Last event: {{ lastEvent || 'none' }}</span>
                        </div>
                    </DocsPanel>
                </div>
            </DocsArticleSection>

            <DocsArticleSection id="events" title="Events">
                <DocsMethodsTable :rows="documentedEvents" title="Events"/>
            </DocsArticleSection>

            <DocsArticleSection id="methods" title="Methods">
                <DocsMethodsTable :rows="documentedMethods"/>
            </DocsArticleSection>

            <DocsArticleSection id="props" title="Props">
                <DocsPropsTable :rows="documentedProps"/>
            </DocsArticleSection>
        </DocsArticle>

        <DocsOnThisPage :sections="pageSections"/>
    </div>
</template>
