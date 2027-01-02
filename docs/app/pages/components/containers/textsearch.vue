<script setup lang="ts">
    const MARKDOWN = ['# Petlje', 'Petlja ponavlja dio programa. Petlja **for** zna koliko puta, a petlja **while** ponavlja dok uvjet vrijedi.',
        ...['Petlja for', 'Petlja while', 'Ugniježđene petlje', 'Prekid petlje', 'Zadaci'].flatMap((title, index) => [
            `## ${title}`,
            `Ovo je ${index + 1}. dio skripte. Svaka **pet**lja ima uvjet i tijelo, a škola programiranja počinje jednostavnim primjerima.`,
            '```python\nfor broj in range(10):\n    print(broj)   # petlja ispisuje brojeve\n```',
            'Vježbajte: napišite petlju koja zbraja brojeve. Koliko se puta izvršila?',
        ])].join('\n\n');

    const open = ref(false);
    const button = ref(true);
    const hideOptions = ref(false);
    const hideLines = ref(false);
    const words = ref(false);
    const pageSearch = ref(false);
    const search = useTemplateRef<{ open: () => Promise<void> }>('search');

    const documentedProps = [
        { property: 'v-model:open', description: 'Whether the bar is open.', type: 'boolean', default: false, required: false },
        { property: 'v-model:query', description: 'The searched text.', type: 'string', default: "''", required: false },
        { property: 'label', description: 'What the area holds, for screen readers.', type: 'string', default: "''", required: false },
        { property: 'page', description: 'For the content of a whole page: the area does not scroll itself, Ctrl+F works anywhere on the page, and the bar stands at the top of the window.', type: 'boolean', default: false, required: false },
        { property: 'options', description: 'Options of findText. matchCase, wholeWord and regex are where the switches begin; accents, words and limit hold all the time.', type: 'FindTextOptions', default: '{}', required: false },
        { property: 'wrap', description: 'Only for content Vue does not change (v-html): older browsers get <mark> elements.', type: 'boolean', default: false, required: false },
        { property: 'placeholder', description: 'Of the field. Left out: "Search in the text", translated.', type: 'string', default: "''", required: false },
        { property: 'button', description: 'A button that opens the bar while it is closed.', type: 'boolean', default: false, required: false },
        { property: 'hideOptions', description: 'No switches for case, whole words and expressions.', type: 'boolean', default: false, required: false },
        { property: 'hideLines', description: 'No lines at the scrollbar.', type: 'boolean', default: false, required: false },
        { property: 'shortcut', description: "Opens the bar. Pressed again in its field it is left to the browser, which opens its own search. '' = none.", type: 'string', default: 'Ctrl+F', required: false },
    ];

    const documentedSlots = [
        { method: 'default', description: 'The content that is searched.', parameters: [], returns: '' },
    ];

    const documentedMethods = [
        { method: 'open()', description: 'Opens the bar and goes to its field; text selected in the area becomes the query.', parameters: [], returns: 'Promise<void>' },
        { method: 'close()', description: 'Closes it; the focus goes back to where it was.', parameters: [], returns: 'void' },
        { method: 'next() / previous()', description: 'Goes to another match.', parameters: [], returns: 'void' },
        { method: 'refresh()', description: 'Searches now. Changes of the content are noticed on their own.', parameters: [], returns: 'void' },
    ];

    const pageSections = [
        { id: 'overview', title: 'Overview' },
        { id: 'basic-usage', title: 'Basic Usage' },
        { id: 'live-example', title: 'Live Example' },
        { id: 'whole-page', title: 'A Whole Page' },
        { id: 'slots', title: 'Slots' },
        { id: 'methods', title: 'Methods' },
        { id: 'props', title: 'Props' },
    ];

    const basicExample =
`<ContainersTextSearch class="h-96" label="Script" button>
    <InputsMarkdown :content="script"/>
</ContainersTextSearch>`;

    const pageExample =
`<!-- around the content of a page -->
<ContainersTextSearch page>
    <article>…</article>
</ContainersTextSearch>`;
</script>

<template>
    <div class="flex gap-4">
        <ContainersTextSearch page :shortcut="pageSearch ? 'Ctrl+F' : ''" class="grow min-w-0">
        <DocsArticle title="ContainersTextSearch">
            <template #header>
                <b>ContainersTextSearch</b> is an area whose text can be searched. <b>Ctrl+F</b> in it opens a bar that marks the matches
                and goes from one to the next (<b>Enter</b>, <b>Shift+Enter</b>), and lines at the scrollbar show where they are. A second
                Ctrl+F opens the browser's own search.
            </template>

            <DocsArticleSection id="basic-usage" title="Basic Usage">
                <template #description>
                    Give the area a height; what is inside can also scroll itself, like InputsMarkdown. How matches are found is described
                    under <NuxtLink to="/components/helpers/marktext" class="underline">markText</NuxtLink>. Text typed into
                    fields, Monaco editors and embedded pages are not searched.
                </template>

                <DocsCodeExample eyebrow="Example" title="Basic Template">{{ basicExample }}</DocsCodeExample>
            </DocsArticleSection>

            <DocsArticleSection id="live-example" title="Live Example">
                <template #description>
                    Click into the text and press <b>Ctrl+F</b>, or use the button. Try "petlja", "skola" or the expression "\d+".
                </template>

                <div class="grid gap-4 grid-cols-1 @3xl/article:grid-cols-[1fr_2fr]">
                    <DocsPanel icon="tabler:adjustments-horizontal" eyebrow="Playground" title="Controls" body-class="p-4">
                        <div class="flex flex-col gap-2">
                            <InputsCheckBox v-model="open" slim name="searchOpen" label="Open"/>
                            <InputsCheckBox v-model="button" slim name="searchButton" label="Button"/>
                            <InputsCheckBox v-model="words" slim name="searchWords" label="Words on their own"/>
                            <InputsCheckBox v-model="hideOptions" slim name="searchHideOptions" label="Hide options"/>
                            <InputsCheckBox v-model="hideLines" slim name="searchHideLines" label="Hide lines"/>
                            <ButtonsButton slim outline class="w-fit mt-2" @click="search?.open()">open()</ButtonsButton>
                        </div>
                    </DocsPanel>

                    <DocsPanel icon="tabler:test-pipe" eyebrow="Preview" title="Rendered Area" body-class="p-0">
                        <ContainersTextSearch id="search-example" ref="search" v-model:open="open" class="h-96" label="Script" lang="hr" :button="button"
                            :hide-options="hideOptions" :hide-lines="hideLines" :options="{ words }">
                            <InputsMarkdown :content="MARKDOWN"/>
                        </ContainersTextSearch>
                    </DocsPanel>
                </div>
            </DocsArticleSection>

            <DocsArticleSection id="whole-page" title="A Whole Page">
                <template #description>
                    With <b>page</b> the shortcut works anywhere on the page. This page is in such an area; turn it on and press Ctrl+F
                    outside the example.
                </template>

                <DocsCodeExample eyebrow="Example" title="page">{{ pageExample }}</DocsCodeExample>
                <InputsCheckBox v-model="pageSearch" slim toggle name="searchPage" label="Search this page with Ctrl+F"/>
            </DocsArticleSection>

            <DocsArticleSection id="slots" title="Slots">
                <DocsMethodsTable :rows="documentedSlots" title="Slots"/>
            </DocsArticleSection>

            <DocsArticleSection id="methods" title="Methods">
                <DocsMethodsTable :rows="documentedMethods"/>
            </DocsArticleSection>

            <DocsArticleSection id="props" title="Props">
                <DocsPropsTable :rows="documentedProps"/>
            </DocsArticleSection>
        </DocsArticle>
        </ContainersTextSearch>

        <DocsOnThisPage :sections="pageSections"/>
    </div>
</template>
