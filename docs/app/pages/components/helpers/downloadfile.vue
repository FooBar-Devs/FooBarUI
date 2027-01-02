<script setup lang="ts">
    const name = ref('Završni ispit: grupa A/B');
    const savedName = computed(() => downloadFileName(name.value, 'json'));

    // Saves a small JSON file under the written name
    const save = () => downloadFile(JSON.stringify({ name: 'FooBar UI' }, null, 4), name.value, 'json');

    const progress = ref<DownloadProgress | null>(null);
    const percent = computed(() => progress.value?.ratio == null ? null : progress.value.ratio * 100);
    const controller = shallowRef<AbortController | null>(null);

    // Downloads the example file, or one the server refuses
    const fetchFile = async (query = '') => {
        controller.value = new AbortController();
        progress.value = null;
        await downloadUrl(`/api/docs-download${query}`, {
            signal: controller.value.signal,
            onProgress: (value) => { progress.value = value; },
        });
        controller.value = null;
    };

    onBeforeUnmount(() => controller.value?.abort());

    const documentedFunctions = [
        { method: 'downloadFile(content, name, options?)', description: 'Saves a text or a blob. The name carries the extension; without one it follows the type of the blob (a text: txt).', parameters: [{ name: 'content', type: 'string | Blob', description: 'What the file holds. A string is always the content, never an address.', required: true, default: '' }, { name: 'name', type: 'string', description: 'File name with its extension.', required: true, default: '' }, { name: 'options.type', type: 'string', description: 'MIME type of a text.', required: false, default: 'by extension' }], returns: 'void' },
        { method: 'downloadFile(content, name, extension, type?)', description: 'The same with the extension on its own, for a name the user wrote. It is not added twice.', parameters: [{ name: 'content', type: 'string | Blob', description: 'What the file holds.', required: true, default: '' }, { name: 'name', type: 'string', description: 'Name without the extension.', required: true, default: '' }, { name: 'extension', type: 'string', description: 'json, md, zip, csv, txt…', required: true, default: '' }, { name: 'type', type: 'string', description: 'MIME type of a text.', required: false, default: 'by extension' }], returns: 'void' },
        { method: 'downloadUrl(url, options?)', description: 'Fetches a file and saves it. Gives true when it was saved, false when it failed or was stopped.', parameters: [{ name: 'url', type: 'string', description: 'Address of the file.', required: true, default: '' }, { name: 'options', type: 'DownloadUrlOptions', description: 'See the table below.', required: false, default: '{}' }], returns: 'Promise<boolean>' },
        { method: 'downloadFileName(name, extension?)', description: 'The name a file would get.', parameters: [{ name: 'name', type: 'string', description: 'Any text.', required: true, default: '' }, { name: 'extension', type: 'string', description: 'Added unless the name ends with it.', required: false, default: "''" }], returns: 'string' },
        { method: 'downloadErrorMessage(error)', description: 'The popup message for an error of a download.', parameters: [{ name: 'error', type: 'unknown', description: 'What was thrown.', required: true, default: '' }], returns: 'T_Message' },
    ];

    const documentedOptions = [
        { property: 'name', description: 'File name. Left out: the one the server gives (Content-Disposition), else the one in the address.', type: 'string', default: "''", required: false },
        { property: 'headers', description: 'Headers of the request, e.g. Authorization.', type: 'HeadersInit', default: 'undefined', required: false },
        { property: 'credentials', description: "'include' sends cookies to another domain too.", type: 'RequestCredentials', default: 'undefined', required: false },
        { property: 'signal', description: 'Stops the download. Nothing is saved and no popup shows.', type: 'AbortSignal', default: 'undefined', required: false },
        { property: 'onProgress', description: 'Called after every received piece with { loaded, total, ratio }. total and ratio are null when the server does not say the size.', type: '(progress: DownloadProgress) => void', default: 'undefined', required: false },
        { property: 'success', description: 'A popup when the file is saved.', type: 'boolean', default: true, required: false },
        { property: 'error', description: 'A popup with the reason when it fails.', type: 'boolean', default: true, required: false },
    ];

    const pageSections = [
        { id: 'overview', title: 'Overview' },
        { id: 'basic-usage', title: 'Basic Usage' },
        { id: 'from-address', title: 'From an Address' },
        { id: 'functions', title: 'Functions' },
        { id: 'options', title: 'Options of downloadUrl' },
    ];

    const fileCode =
`downloadFile(JSON.stringify(exam), 'exam.json');
downloadFile(zip, \`\${exam.title}\`, 'zip');   // a name the user wrote`;

    const urlCode =
`const controller = new AbortController();

const saved = await downloadUrl('/api/exams/5/export', {
    headers: { Authorization: \`Bearer \${token}\` },
    signal: controller.signal,
    onProgress: ({ ratio }) => percent.value = ratio === null ? null : ratio * 100,
});`;
</script>

<template>
    <div class="flex gap-4">
        <DocsArticle title="downloadFile" :tag="false">
            <template #header>
                <b>downloadFile</b> saves a text or a blob as a file on the user's computer. <b>downloadUrl</b> does it with a file
                from an address, with progress, cancelling and a popup that says how it went. For a ready button see
                <NuxtLink to="/components/buttons/download" class="underline">ButtonsDownload</NuxtLink>.
            </template>

            <DocsArticleSection id="basic-usage" title="Basic Usage">
                <template #description>
                    Spaces and letters with accents stay in the name. Characters a system does not allow become dashes, names
                    Windows keeps for itself get an underscore, and very long ones are cut.
                </template>

                <DocsCodeExample eyebrow="Example" title="Basic usage" language="typescript">{{ fileCode }}</DocsCodeExample>

                <div class="flex flex-wrap items-end gap-3">
                    <InputsText v-model="name" slim name="downloadName" label="Name" class="w-72"/>
                    <ButtonsButton slim outline @click="save">Save</ButtonsButton>
                    <span class="text-xs opacity-70">{{ savedName }}</span>
                </div>
            </DocsArticleSection>

            <DocsArticleSection id="from-address" title="From an Address">
                <template #description>
                    Use it when a plain link can't: the request needs a header, the file is on another domain, or the user should see
                    the progress. The whole file is in memory until it is saved, so a link is better for files of several hundred MB.
                    Another domain has to allow the request (CORS), and also show its file name
                    (<b>Access-Control-Expose-Headers: Content-Disposition</b>).
                </template>

                <DocsCodeExample eyebrow="Example" title="With sign-in, progress and cancelling" language="typescript">{{ urlCode }}</DocsCodeExample>

                <div class="flex flex-wrap items-center gap-3">
                    <ButtonsButton slim outline :disabled="!!controller" @click="fetchFile()">Download</ButtonsButton>
                    <ButtonsButton slim outline :disabled="!!controller" @click="fetchFile('?unsized')">Unknown size</ButtonsButton>
                    <ButtonsButton slim outline :disabled="!!controller" @click="fetchFile('?status=403')">Refused</ButtonsButton>
                    <ButtonsButton slim outline color="neutral" :disabled="!controller" @click="controller?.abort()">Cancel</ButtonsButton>
                </div>
                <DataProgressBar v-if="controller" slim :value="percent" label="Downloading" value-position="side" class="max-w-md"/>
            </DocsArticleSection>

            <DocsArticleSection id="functions" title="Functions">
                <DocsMethodsTable :rows="documentedFunctions" title="Functions"/>
            </DocsArticleSection>

            <DocsArticleSection id="options" title="Options of downloadUrl">
                <DocsPropsTable :rows="documentedOptions"/>
            </DocsArticleSection>
        </DocsArticle>

        <DocsOnThisPage :sections="pageSections"/>
    </div>
</template>
