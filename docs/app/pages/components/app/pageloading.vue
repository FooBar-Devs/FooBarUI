<script setup lang="ts">
    const { start, track } = usePageLoading();
    const running = ref(false);
    let stopDemo = () => {};

    // Runs one demo at a time
    const run = async (demo: () => Promise<unknown>) => {
        running.value = true;
        await demo();
        running.value = false;
    };

    // Work that does not know how far it is
    const showEstimated = () => run(() => track(wait(4), { title: 'Report' }));

    // Work that knows it
    const showKnown = () => run(async () => {
        const task = start({ title: 'Export', progress: 0 });
        stopDemo = task.finish;
        for (let done = 0; done <= 100; done += 20) {
            task.progress(done);
            await wait(0.6);
        }
        task.finish();
    });

    onBeforeUnmount(() => stopDemo());

    // #region API

        const documentedSettings = [
            { property: 'enabled', description: 'Shows the bar and the note; a menu still marks the page without them.', type: 'boolean', default: true, required: false },
            { property: 'delay', description: 'Faster loading shows nothing (ms).', type: 'number', default: 250, required: false },
            { property: 'noteDelay', description: 'When the note joins the bar (ms).', type: 'number', default: 1500, required: false },
            { property: 'minTime', description: 'A shown bar stays at least this long (ms).', type: 'number', default: 400, required: false },
            { property: 'slowAfter', description: 'When the note says it takes long and offers to retry or cancel (ms).', type: 'number', default: 10000, required: false },
            { property: 'color', description: 'Colour of the bar.', type: '\'primary\' | \'secondary\' | \'confirm\' | \'warning\' | \'error\'', default: '\'primary\'', required: false },
            { property: 'text', description: 'The note, as text or a translation key; empty = the name of the page.', type: 'string', default: '\'\'', required: false },
        ];

        const optionsParameter = { name: 'options', type: '{ title?: string, progress?: number | null }', description: 'Name in the note, and percent when it is known.', required: false, default: '{}' };
        const documentedFunctions = [
            { method: 'track(work, options?)', description: 'Shows the bar while a promise, or a function that gets the task, is running; passes on its result or error.', parameters: [{ name: 'work', type: 'Promise<T> | (task) => Promise<T>', description: 'What to wait for.', required: true, default: '' }, optionsParameter], returns: 'Promise<T>' },
            { method: 'start(options?)', description: 'Shows the bar until finish() is called.', parameters: [optionsParameter], returns: '{ progress(value), finish() }' },
            { method: 'retry()', description: 'Tries the page that failed or is stuck again.', parameters: [], returns: 'void' },
            { method: 'cancel()', description: 'Gives up the change of page.', parameters: [], returns: 'void' },
            { method: 'visible', description: 'The bar is shown (read only).', parameters: [], returns: 'Ref<boolean>' },
            { method: 'target', description: 'Path of the page that is loading (read only).', parameters: [], returns: 'Ref<string | null>' },
            { method: 'title', description: 'Name of what is loading.', parameters: [], returns: 'Ref<string>' },
            { method: 'progress', description: 'Percent of the bar, known or estimated.', parameters: [], returns: 'Ref<number>' },
            { method: 'stage', description: 'What the note says.', parameters: [], returns: 'Ref<\'none\' | \'loading\' | \'slow\' | \'failed\'>' },
        ];

    // #endregion

    const pageSections = [
        { id: 'overview', title: 'Overview' },
        { id: 'basic-usage', title: 'Basic Usage' },
        { id: 'work', title: 'Other Work' },
        { id: 'problems', title: 'Slow or Offline' },
        { id: 'settings', title: 'Settings' },
        { id: 'functions', title: 'usePageLoading' },
    ];

    const code = `definePageMeta({ title: 'Courses' }); // in a page: its name in the note`;

    const codeWork = `const { start, track } = usePageLoading();

await track(saveReport(), { title: 'Report' });

const task = start({ title: 'Export', progress: 0 });
task.progress(40);
task.finish();`;

    const codeSettings = `// app/app.config.ts
export default defineAppConfig({
    foobar: {
        pageLoading: { delay: 400, color: 'secondary' },
    },
});`;
</script>

<template>
    <div class="flex gap-4">
        <DocsArticle title="AppPageLoading">
            <template #header>
                <b>AppPageLoading</b> shows a bar on top while the next page is loading, and a note with its name once that takes longer. A quick
                change shows nothing. For content inside a page see <b>DataLoading</b>.
            </template>

            <!-- BASIC USAGE -->
            <DocsArticleSection id="basic-usage" title="Basic Usage">
                <template #description>
                    The layer's app shell already renders it, so there is nothing to add. The name comes from the page's <b>title</b> in
                    definePageMeta, else from the list of pages in app.config (<b>foobar.pages</b>). How far a page is can't be known, so the bar
                    is an estimate that fills up when the page is there.
                </template>
                <DocsCodeExample eyebrow="Example" title="Name of a page" language="typescript">{{ code }}</DocsCodeExample>
            </DocsArticleSection>

            <!-- OTHER WORK -->
            <DocsArticleSection id="work" title="Other Work">
                <template #description>
                    The same bar can show longer work, such as an export. With several at once it shows the latest, and a page before them.
                </template>
                <DocsCodeExample eyebrow="Example" title="track and start" language="typescript">{{ codeWork }}</DocsCodeExample>
                <div class="flex flex-wrap gap-2">
                    <ButtonsButton slim :disabled="running" @click="showEstimated">Estimated, 4 seconds</ButtonsButton>
                    <ButtonsButton slim outline :disabled="running" @click="showKnown">Known progress</ButtonsButton>
                </div>
            </DocsArticleSection>

            <!-- PROBLEMS -->
            <DocsArticleSection id="problems" title="Slow or Offline">
                <ul class="flex flex-col gap-1 pl-4 text-xs list-disc">
                    <li><b>Slow</b>: after <b>slowAfter</b> the note says so. <b>Try again</b> loads the whole app at that page, <b>Cancel</b> stays on the one before.</li>
                    <li><b>Offline</b>: a page whose code is not here yet does not open, and the open one stays. <b>Try again</b> works once the connection is back.</li>
                    <li><b>Another page</b> chosen meanwhile takes the place of the first. AppNavigation can hold its links instead: <b>blockWhileLoading</b>.</li>
                </ul>
            </DocsArticleSection>

            <!-- SETTINGS -->
            <DocsArticleSection id="settings" title="Settings">
                <template #description>An app sets them in its app.config under <b>foobar.pageLoading</b>; what it leaves out keeps the default.</template>
                <DocsCodeExample eyebrow="Example" title="app.config" language="typescript">{{ codeSettings }}</DocsCodeExample>
                <DocsPropsTable :rows="documentedSettings"/>
            </DocsArticleSection>

            <!-- FUNCTIONS -->
            <DocsArticleSection id="functions" title="usePageLoading">
                <DocsMethodsTable :rows="documentedFunctions" title="Functions and state"/>
            </DocsArticleSection>
        </DocsArticle>

        <DocsOnThisPage :sections="pageSections"/>
    </div>
</template>
