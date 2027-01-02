<script setup lang="ts">
    const { available, check, reload } = useAppUpdate();

    const note = ref('');
    keepOnReload('docs-chunk-reload', note);

    const STATUS_TEXTS: Record<AppUpdateStatus, string> = {
        new: 'There is a new version',
        same: 'This is the newest version',
        unknown: 'The server could not say (in development it never can)',
    };
    const checkResult = ref('');

    // Looks for a new version and says what was found
    const runCheck = async () => { checkResult.value = STATUS_TEXTS[await check()]; };

    // #region API

        const documentedSettings = [
            { property: 'enabled', description: 'Off: nothing is checked or reloaded; a page that does not load offers to try again.', type: 'boolean', default: true, required: false },
            { property: 'mode', description: 'auto opens the new version by itself on a change of page and asks when something would be lost; ask always asks; always never does.', type: '\'auto\' | \'ask\' | \'always\'', default: '\'auto\'', required: false },
            { property: 'notice', description: 'A popup when there is a new version.', type: 'boolean', default: true, required: false },
            { property: 'checkEvery', description: 'How often a new version is looked for (ms); 0 = only when a file is missing.', type: 'number', default: 3600000, required: false },
            { property: 'checkOnReturn', description: 'Also when the user comes back to the tab, or the connection does; at most once a minute.', type: 'boolean', default: true, required: false },
            { property: 'restoreScroll', description: 'The same page opens where it was scrolled to.', type: 'boolean', default: true, required: false },
            { property: 'whatsNew', description: 'A popup after the reload, with a button to the release notes when the app has them.', type: 'boolean', default: true, required: false },
        ];

        const documentedFunctions = [
            { method: 'available', description: 'The server has a newer version than this tab (read only).', parameters: [], returns: 'Ref<boolean>' },
            { method: 'check()', description: 'Looks now.', parameters: [], returns: 'Promise<\'new\' | \'same\' | \'unknown\'>' },
            { method: 'reload()', description: 'Loads the app again at the same place; asks first when there are unsaved changes (useLeaveGuard).', parameters: [], returns: 'Promise<void>' },
        ];

        const documentedKeep = [
            { method: 'keepOnReload(key, source)', description: 'Keeps a value of the page over such a reload and puts it back in setup.', parameters: [
                { name: 'key', type: 'string', description: 'Its name, unique on the page.', required: true, default: '' },
                { name: 'source', type: 'Ref<T>', description: 'The value; it has to fit into JSON.', required: true, default: '' },
            ], returns: 'void' },
        ];

    // #endregion

    const pageSections = [
        { id: 'overview', title: 'Overview' },
        { id: 'behaviour', title: 'What Happens' },
        { id: 'same-place', title: 'Same Place' },
        { id: 'check', title: 'Checking' },
        { id: 'settings', title: 'Settings' },
        { id: 'functions', title: 'Functions' },
    ];

    const codeKeep = `const form = ref({ name: '', points: 0 });
keepOnReload('course-form', form);`;

    const codeSettings = `// app/app.config.ts
export default defineAppConfig({
    foobar: {
        chunkReload: { mode: 'ask', checkEvery: 600000 },
    },
});`;
</script>

<template>
    <div class="flex gap-4">
        <DocsArticle title="Chunk Reload" :tag="false">
            <template #header>
                After a deploy, an open tab still has the old version of the app, and the files that version needs are gone. The layer notices that and opens the
                new version, without losing what the user is doing. It is on in every app that uses the layer.
            </template>

            <!-- WHAT HAPPENS -->
            <DocsArticleSection id="behaviour" title="What Happens">
                <ul class="flex flex-col gap-1 pl-4 text-xs list-disc">
                    <li><b>A new version is there</b>: a popup says so, with a button to reload. The user can close it.</li>
                    <li><b>The next change of page</b> opens that page in the new version. Unsaved changes are asked about by <b>useLeaveGuard</b>, as always.</li>
                    <li><b>A part of the open page is missing</b>, such as a dialog: the app asks before it reloads, as the user is in the middle of something.</li>
                    <li><b>There is no new version</b>, the server does not answer, or the reload did not help: nothing is reloaded by itself. A page offers to try again through
                        <NuxtLink to="/components/app/pageloading" class="underline">AppPageLoading</NuxtLink>, and a part of a page through a popup.</li>
                    <li><b>Offline</b>: nothing is reloaded, as the browser would show its own error page.</li>
                </ul>
            </DocsArticleSection>

            <!-- SAME PLACE -->
            <DocsArticleSection id="same-place" title="Same Place">
                <template #description>
                    After a reload the page is scrolled to where it was. <b>keepOnReload</b> also keeps a value, for example a form that is not finished. It waits in
                    sessionStorage until the page is there again, so do not use it for passwords.
                </template>
                <DocsCodeExample eyebrow="Example" title="keepOnReload" language="typescript">{{ codeKeep }}</DocsCodeExample>
                <div class="flex items-end gap-2 w-full max-w-sm">
                    <InputsText v-model="note" slim name="chunkReloadNote" label="Write something and reload" class="grow"/>
                    <ButtonsButton id="chunk-reload" slim @click="reload()">Reload</ButtonsButton>
                </div>
            </DocsArticleSection>

            <!-- CHECKING -->
            <DocsArticleSection id="check" title="Checking">
                <template #description>
                    The version on the server is read from the file Nuxt writes at every build (<b>builds/latest.json</b>). The server must not cache it, nor the
                    app's <b>index.html</b>; otherwise a tab finds out late, or gets the old version again.
                </template>
                <div class="flex flex-wrap items-center gap-2">
                    <ButtonsButton id="chunk-check" slim outline @click="runCheck">Look for a new version</ButtonsButton>
                    <span class="text-xs" role="status">{{ checkResult || (available ? STATUS_TEXTS.new : '') }}</span>
                </div>
            </DocsArticleSection>

            <!-- SETTINGS -->
            <DocsArticleSection id="settings" title="Settings">
                <template #description>An app sets them in its app.config under <b>foobar.chunkReload</b>; what it leaves out keeps the default.</template>
                <DocsCodeExample eyebrow="Example" title="app.config" language="typescript">{{ codeSettings }}</DocsCodeExample>
                <DocsPropsTable :rows="documentedSettings"/>
            </DocsArticleSection>

            <!-- FUNCTIONS -->
            <DocsArticleSection id="functions" title="Functions">
                <DocsMethodsTable :rows="documentedFunctions" title="useAppUpdate"/>
                <DocsMethodsTable :rows="documentedKeep" title="keepOnReload"/>
            </DocsArticleSection>
        </DocsArticle>

        <DocsOnThisPage :sections="pageSections"/>
    </div>
</template>
