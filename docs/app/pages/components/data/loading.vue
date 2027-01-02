<script setup lang="ts">
    const tabsOf = (values: readonly string[]) => values.map((value) => ({ value, label: value }));

    // #region EXAMPLES

        const PEOPLE = ['Ada', 'Grace', 'Linus', 'Margaret'];

        // Stands for a request; ends with what the button asked for
        const people = ref<string[]>([]);
        const loading = ref(false);
        const error = ref('');
        const load = async (outcome: 'ok' | 'error' | 'empty' = 'ok', seconds = 1.5) => {
            loading.value = true;
            error.value = '';
            await wait(seconds);
            if (outcome === 'error') error.value = 'The server does not answer.';
            else people.value = outcome === 'empty' ? [] : PEOPLE;
            loading.value = false;
        };
        onMounted(() => { void load(); });

    // #endregion

    // #region LIVE EXAMPLE

        const variant = ref<'spinner' | 'overlay' | 'skeleton' | 'inline'>('spinner');
        const skeleton = ref<LoadingSkeleton>('list');
        const state = ref<'loading' | 'content' | 'error' | 'empty'>('loading');
        const withProgress = ref(false);
        const progress = ref(40);
        const rows = ref(4);
        const slim = ref(false);
        const hideText = ref(false);
        const noRetry = ref(false);
        const retries = ref(0);

    // #endregion

    // #region CODE

        const code = `<DataLoading :loading="loading" :error="error" :empty="!people.length" @retry="load">
    <ul>
        <li v-for="person in people" :key="person">{{ person }}</li>
    </ul>
</DataLoading>`;

        const variantsCode = `<DataLoading :loading="loading">…</DataLoading>
<DataLoading :loading="loading" variant="overlay">…</DataLoading>
<DataLoading :loading="loading" variant="skeleton" skeleton="list" :rows="4">…</DataLoading>
<DataLoading :loading="loading" variant="inline" slim>…</DataLoading>`;

        const skeletonsCode = `<DataLoading :loading="loading" variant="skeleton" skeleton="article">…</DataLoading>
<DataLoading :loading="loading" variant="skeleton" skeleton="form" :rows="4" slim>…</DataLoading>`;

        const customCode = `<DataLoading :loading="loading" variant="skeleton" :rows="3">
    <template #skeleton="{ rows }">
        <div class="flex flex-col gap-3">
            <div v-for="row in rows" :key="row" class="flex items-center gap-3">
                <DataLoadingBone box class="size-12"/>
                <DataLoadingBone class="h-3 w-1/3"/>
                <DataLoadingBone circle class="size-6 ml-auto"/>
            </div>
        </div>
    </template>

    <MyPlaylist :songs="songs"/>
</DataLoading>`;

    // #endregion

    // #region API TABLES

        const documentedProps = [
            { property: 'loading', description: 'It is being fetched.', type: 'boolean', default: false, required: false },
            { property: 'error', description: 'It failed: true, or a text to show.', type: 'string | boolean', default: false, required: false },
            { property: 'empty', description: 'Fetched, but there is nothing. Ignored while it loads.', type: 'boolean', default: false, required: false },
            { property: 'progress', description: '0 to 100, when it is known: a ring in place of the spinner, or a bar beside it.', type: 'number | null', default: null, required: false },
            { property: 'variant', description: 'What shows while it loads. An overlay keeps the old content in sight, and its error lies over it too.', type: "'spinner' | 'overlay' | 'skeleton' | 'inline'", default: "'spinner'", required: false },
            { property: 'skeleton', description: 'Shape of the skeleton. For your own use the skeleton slot.', type: "'text' | 'article' | 'list' | 'cards' | 'tiles' | 'table' | 'form' | 'profile' | 'media' | 'chat' | 'chart'", default: "'text'", required: false },
            { property: 'rows', description: 'Lines, rows, cards, fields or messages of the skeleton; a chart has four columns for each.', type: 'number', default: 3, required: false },
            { property: 'slim', description: 'Compact size.', type: 'boolean', default: false, required: false },
            { property: 'text', description: 'Text while it loads. Default: "Loading…", translated.', type: 'string', default: '', required: false },
            { property: 'hideText', description: 'Only the spinner; screen readers still get the text.', type: 'boolean', default: false, required: false },
            { property: 'emptyText', description: 'Text when there is nothing. Default translated.', type: 'string', default: '', required: false },
            { property: 'emptyIcon', description: 'Icon above that text. Empty: none.', type: 'string', default: 'tabler:inbox', required: false },
            { property: 'noRetry', description: 'An error without the retry button.', type: 'boolean', default: false, required: false },
            { property: 'delay', description: 'Milliseconds before the spinner shows; a faster fetch shows none.', type: 'number', default: 200, required: false },
            { property: 'minTime', description: 'Milliseconds a shown spinner stays at least.', type: 'number', default: 400, required: false },
        ];

        const documentedSlots = [
            { name: 'default', description: 'The content.' },
            { name: 'loading', description: 'Replaces the spinner, overlay, skeleton or line; gets progress and text.' },
            { name: 'skeleton', description: 'Your own skeleton, made of DataLoadingBone; it pulses by itself. Gets rows and slim.' },
            { name: 'error', description: 'Replaces the error; gets text and retry, the function for your button.' },
            { name: 'empty', description: 'Replaces the icon and text when there is nothing.' },
        ];

        const documentedBoneProps = [
            { property: 'circle', description: 'Round, e.g. for a picture of a person.', type: 'boolean', default: false, required: false },
            { property: 'box', description: 'Rounder corners, for pictures, inputs and buttons.', type: 'boolean', default: false, required: false },
        ];

        const documentedEvents = [
            { method: 'retry', description: 'The retry button was pressed: fetch again.', parameters: [], returns: 'void' },
        ];

        const pageSections = [
            { id: 'overview', title: 'Overview' },
            { id: 'basic-usage', title: 'Basic Usage' },
            { id: 'variants', title: 'Variants' },
            { id: 'skeletons', title: 'Skeletons' },
            { id: 'custom-skeleton', title: 'Custom Skeleton' },
            { id: 'live-example', title: 'Live Example' },
            { id: 'slots', title: 'Slots' },
            { id: 'events', title: 'Events' },
            { id: 'props', title: 'Props' },
        ];

    // #endregion
</script>

<template>
    <div class="flex gap-4">
        <DocsArticle title="DataLoading">
            <template #header>
                <b>DataLoading</b> wraps content that is fetched. It shows that something is loading, then the content, an error with a retry
                button, or a note that there is nothing. For a button that saves something use the <b>loading</b> prop of <b>ButtonsButton</b>.
            </template>

            <DocsArticleSection id="basic-usage" title="Basic Usage">
                <template #description>
                    Bind the state of your request. The spinner waits 0.2 s before it shows and then stays at least 0.4 s, so fast requests
                    do not flicker.
                </template>
                <DocsCodeExample eyebrow="Example" title="Basic usage" language="vue">{{ code }}</DocsCodeExample>
                <div class="flex flex-wrap gap-2">
                    <ButtonsButton slim :disabled="loading" @click="load()">Load</ButtonsButton>
                    <ButtonsButton slim outline :disabled="loading" @click="load('ok', 0.1)">Load fast (0.1 s)</ButtonsButton>
                    <ButtonsButton slim outline color="error" :disabled="loading" @click="load('error')">Fail</ButtonsButton>
                    <ButtonsButton slim outline color="neutral" :disabled="loading" @click="load('empty')">Nothing found</ButtonsButton>
                </div>
                <DataLoading :loading="loading" :error="error" :empty="!people.length" @retry="load()">
                    <ul class="flex flex-col gap-1 text-sm">
                        <li v-for="person in people" :key="person" class="px-3 py-2 rounded-lg bg-UI-bg-dark/5 dark:bg-UI-bg-light/5">{{ person }}</li>
                    </ul>
                </DataLoading>
            </DocsArticleSection>

            <DocsArticleSection id="variants" title="Variants">
                <template #description>
                    Shown here as always loading. <b>spinner</b> and <b>skeleton</b> take the place of the content, <b>overlay</b> leaves it in
                    sight for a refresh, and <b>inline</b> is one line for small lists.
                </template>
                <DocsCodeExample eyebrow="Example" title="Variants" language="vue">{{ variantsCode }}</DocsCodeExample>
                <div class="grid grid-cols-1 @3xl/article:grid-cols-2 gap-4">
                    <DocsPanel v-for="name in (['spinner', 'overlay', 'skeleton', 'inline'] as const)" :key="name" icon="tabler:loader-2" eyebrow="Variant" :title="name" body-class="p-4">
                        <DataLoading loading :delay="0" :variant="name" skeleton="list" :rows="4">
                            <ul class="flex flex-col gap-1 text-sm">
                                <li v-for="person in PEOPLE" :key="person" class="px-3 py-2 rounded-lg bg-UI-bg-dark/5 dark:bg-UI-bg-light/5">{{ person }}</li>
                            </ul>
                        </DataLoading>
                    </DocsPanel>
                </div>
            </DocsArticleSection>

            <DocsArticleSection id="skeletons" title="Skeletons">
                <template #description>
                    Choose the <b>skeleton</b> that looks most like the content, and how many <b>rows</b> it has. Shown here as always
                    loading.
                </template>
                <DocsCodeExample eyebrow="Example" title="Skeletons" language="vue">{{ skeletonsCode }}</DocsCodeExample>
                <div class="grid grid-cols-1 @xl/article:grid-cols-2 @3xl/article:grid-cols-3 gap-4">
                    <DocsPanel v-for="name in LOADING_SKELETONS" :key="name" icon="tabler:layout-dashboard" eyebrow="Skeleton" :title="name" body-class="p-4">
                        <DataLoading loading :delay="0" variant="skeleton" :skeleton="name" :rows="name === 'tiles' ? 8 : name === 'cards' ? 2 : 3"/>
                    </DocsPanel>
                </div>
            </DocsArticleSection>

            <DocsArticleSection id="custom-skeleton" title="Custom Skeleton">
                <template #description>
                    When none fits, build your own in the <b>skeleton</b> slot from <b>DataLoadingBone</b>, a single grey shape. Classes give
                    it its size; the slot pulses by itself and gets <b>rows</b> and <b>slim</b>.
                </template>
                <DocsCodeExample eyebrow="Example" title="Your own skeleton" language="vue">{{ customCode }}</DocsCodeExample>
                <DataLoading loading :delay="0" variant="skeleton" :rows="3">
                    <template #skeleton="{ rows: count }">
                        <div class="flex flex-col gap-3">
                            <div v-for="row in count" :key="row" class="flex items-center gap-3">
                                <DataLoadingBone box class="size-12"/>
                                <DataLoadingBone class="h-3 w-1/3"/>
                                <DataLoadingBone circle class="size-6 ml-auto"/>
                            </div>
                        </div>
                    </template>
                </DataLoading>
                <DocsPropsTable :rows="documentedBoneProps" title="DataLoadingBone"/>
            </DocsArticleSection>

            <DocsArticleSection id="live-example" title="Live Example">
                <div class="grid grid-cols-1 @3xl/article:grid-cols-2 gap-4">
                    <DocsPanel icon="tabler:adjustments-horizontal" eyebrow="Playground" title="Controls" body-class="p-4">
                        <div class="grid grid-cols-2 gap-2">
                            <InputsHelpersInputWrapper slim label="State" class="col-span-2">
                                <template #input><ButtonsTabs v-model="state" :tabs="tabsOf(['loading', 'content', 'error', 'empty'])" slim/></template>
                            </InputsHelpersInputWrapper>
                            <InputsHelpersInputWrapper slim label="Variant" class="col-span-2">
                                <template #input><ButtonsTabs v-model="variant" :tabs="tabsOf(['spinner', 'overlay', 'skeleton', 'inline'])" slim/></template>
                            </InputsHelpersInputWrapper>
                            <InputsHelpersInputWrapper slim label="Skeleton" class="col-span-2">
                                <template #input><ButtonsTabs v-model="skeleton" :tabs="tabsOf(LOADING_SKELETONS)" slim :disabled="variant !== 'skeleton'"/></template>
                            </InputsHelpersInputWrapper>
                            <InputsNumber v-model="rows" slim label="Rows" name="loadingRows" :min="1" :max="8"/>
                            <InputsNumber v-model="progress" slim label="Progress" name="loadingProgress" :min="0" :max="100" :disabled="!withProgress"/>
                            <InputsCheckBox v-model="withProgress" slim label="Known progress" name="loadingWithProgress"/>
                            <InputsCheckBox v-model="slim" slim label="Slim" name="loadingSlim"/>
                            <InputsCheckBox v-model="hideText" slim label="Hide text" name="loadingHideText"/>
                            <InputsCheckBox v-model="noRetry" slim label="No retry" name="loadingNoRetry"/>
                        </div>
                    </DocsPanel>

                    <DocsPanel icon="tabler:test-pipe" eyebrow="Preview" title="Rendered Component" body-class="flex flex-col justify-center gap-4 grow p-4">
                        <DataLoading :loading="state === 'loading'" :error="state === 'error'" :empty="state === 'empty'" :variant="variant" :skeleton="skeleton" :rows="rows"
                            :progress="withProgress ? progress : null" :slim="slim" :hide-text="hideText" :no-retry="noRetry" @retry="retries++">
                            <p class="text-sm">The content. While it loads it keeps its place, but it can not be clicked or reached with the keyboard.</p>
                            <ButtonsButton slim class="mt-3">A button in the content</ButtonsButton>
                        </DataLoading>
                        <p class="text-xs opacity-60 font-mono">retry: {{ retries }}</p>
                    </DocsPanel>
                </div>
            </DocsArticleSection>

            <DocsArticleSection id="slots" title="Slots">
                <DocsSlotsTable :rows="documentedSlots"/>
            </DocsArticleSection>

            <DocsArticleSection id="events" title="Events">
                <DocsMethodsTable :rows="documentedEvents" title="Events"/>
            </DocsArticleSection>

            <DocsArticleSection id="props" title="Props">
                <DocsPropsTable :rows="documentedProps"/>
            </DocsArticleSection>
        </DocsArticle>

        <DocsOnThisPage :sections="pageSections"/>
    </div>
</template>
