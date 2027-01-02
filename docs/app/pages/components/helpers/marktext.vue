<script setup lang="ts">
    const TEXT = '<p>Škola ima <b>pro</b>gram za svaki razred. Program škole mijenja se svake godine.</p><p>U ŠKOLI su i programi za odrasle.</p>';
    const NAMES = ['Škola stranih jezika', 'Osnovna škola', 'Školska knjižnica', 'Programiranje za škole', 'Glazbeni program'];

    const query = ref('skola');
    const words = ref(false);
    const wholeWord = ref(false);
    const matchCase = ref(false);
    const accents = ref(false);
    const found = ref(0);
    const content = useTemplateRef<HTMLElement>('content');
    let marks: TextMarks | null = null;

    // Marks the text again with the options
    const mark = () => {
        marks?.clear();
        if (!content.value) return;
        marks = markText(content.value, query.value, {
            words: words.value, wholeWord: wholeWord.value, matchCase: matchCase.value, accents: accents.value,
        });
        found.value = marks.count;
    };
    watch([query, words, wholeWord, matchCase, accents], mark);
    onMounted(mark);
    onBeforeUnmount(() => marks?.clear());

    const filter = ref('skol');
    const shownNames = computed(() => NAMES.filter((name) => normalizeSearch(name).includes(normalizeSearch(filter.value))));

    const documentedFunctions = [
        { method: 'markText(root, query, options?)', description: 'Marks each match and gives the marks. Nothing in the element changes.', parameters: [{ name: 'root', type: 'HTMLElement', description: 'Where to search.', required: true, default: '' }, { name: 'query', type: 'string | RegExp', description: 'The text. A RegExp is compared with the text as it is written.', required: true, default: '' }, { name: 'options', type: 'MarkTextOptions', description: 'See the table below.', required: false, default: '{}' }], returns: 'TextMarks' },
        { method: 'findText(root, query, options?)', description: 'Only finds: { ranges, limited, invalid }.', parameters: [{ name: 'root', type: 'HTMLElement', description: 'Where to search.', required: true, default: '' }, { name: 'query', type: 'string | RegExp', description: 'The text.', required: true, default: '' }, { name: 'options', type: 'FindTextOptions', description: 'As for markText, without wrap.', required: false, default: '{}' }], returns: 'FoundText' },
        { method: 'useTextSearch(root, options?, query?)', description: 'The state of a search: query, count, current, limited, invalid, ranges, next(), previous(), show(index), refresh(), clear(). Options can be a getter; active: false marks nothing.', parameters: [{ name: 'root', type: 'Ref<HTMLElement | null>', description: 'Where to search. The field of the search stands outside it.', required: true, default: '' }, { name: 'options', type: 'MaybeRefOrGetter<TextSearchOptions>', description: 'As for markText, and active.', required: false, default: '{}' }, { name: 'query', type: 'Ref<string>', description: 'Your own ref for the query.', required: false, default: "ref('')" }], returns: 'object' },
        { method: 'scrollToRange(range)', description: 'Scrolls everything around a match until it is seen.', parameters: [{ name: 'range', type: 'Range', description: 'The match.', required: true, default: '' }], returns: 'void' },
    ];

    const documentedOptions = [
        { property: 'matchCase', description: 'Capitals have to match.', type: 'boolean', default: false, required: false },
        { property: 'accents', description: 'Letters with accents are others: "skola" does not find "škola".', type: 'boolean', default: false, required: false },
        { property: 'wholeWord', description: 'Not inside a longer word.', type: 'boolean', default: false, required: false },
        { property: 'words', description: 'Every word of the query on its own, wherever it is.', type: 'boolean', default: false, required: false },
        { property: 'regex', description: 'The query is a regular expression. It is compared with accents, and a slow one can hold up the page.', type: 'boolean', default: false, required: false },
        { property: 'limit', description: 'The most matches; limited says that there are more.', type: 'number', default: 1000, required: false },
        { property: 'wrap', description: 'Only for content Vue does not change (v-html): browsers without CSS highlights get <mark> elements (.ui-mark).', type: 'boolean', default: false, required: false },
    ];

    const pageSections = [
        { id: 'overview', title: 'Overview' },
        { id: 'basic-usage', title: 'Basic Usage' },
        { id: 'lists', title: 'In a Filtered List' },
        { id: 'search', title: 'A Whole Search' },
        { id: 'functions', title: 'Functions' },
        { id: 'options', title: 'Options' },
    ];

    const code =
`const marks = markText(element, 'skola');   // also finds Škola and ŠKOLI…
marks.count;
marks.show(0);    // the current one: another colour, scrolled to
marks.clear();    // before the next search, and when the element goes away`;

    const listCode =
`<li v-for="name in shownNames" :key="name" v-mark-text="filter">{{ name }}</li>`;

    const searchCode =
`const area = useTemplateRef<HTMLElement>('area');
const { query, count, current, next, previous } = useTextSearch(area, { words: true });`;
</script>

<template>
    <div class="flex gap-4">
        <DocsArticle title="markText" :tag="false">
            <template #header>
                <b>markText</b> marks every place of a searched text inside an element. Case and accents are ignored, a match can go
                across tags, and hidden text is left out. The browser paints the marks itself, so the elements stay as they are and
                it also works on what Vue renders. For a ready search bar see
                <NuxtLink to="/components/containers/textsearch" class="underline">ContainersTextSearch</NuxtLink>.
            </template>

            <DocsArticleSection id="basic-usage" title="Basic Usage">
                <template #description>
                    Needs Chrome 105, Safari 17.2 or Firefox 140. In an older browser the matches are found and scrolled to, but not
                    coloured, unless <b>wrap</b> is set. Text typed into fields, Monaco editors and embedded pages are not searched.
                </template>

                <DocsCodeExample eyebrow="Example" title="Basic usage" language="typescript">{{ code }}</DocsCodeExample>

                <div class="flex flex-col gap-3 w-full">
                    <div class="flex flex-wrap items-end gap-4">
                        <InputsText v-model="query" slim clearable name="markQuery" icon="tabler:search" label="Search" class="w-56"/>
                        <InputsCheckBox v-model="words" slim name="markWords" label="Words"/>
                        <InputsCheckBox v-model="wholeWord" slim name="markWholeWord" label="Whole word"/>
                        <InputsCheckBox v-model="matchCase" slim name="markCase" label="Match case"/>
                        <InputsCheckBox v-model="accents" slim name="markAccents" label="Accents"/>
                    </div>
                    <div ref="content" lang="hr" v-html="TEXT"/>
                    <p class="text-xs opacity-60">{{ found }} found</p>
                </div>
            </DocsArticleSection>

            <DocsArticleSection id="lists" title="In a Filtered List">
                <template #description>
                    <b>v-mark-text</b> marks a text in the element, and again whenever it is rendered. It takes the query, or an object
                    with the query and the options.
                </template>

                <DocsCodeExample eyebrow="Example" title="v-mark-text">{{ listCode }}</DocsCodeExample>

                <div class="flex flex-col gap-2 w-full">
                    <InputsText v-model="filter" slim clearable name="markFilter" icon="tabler:filter" label="Filter" class="w-56"/>
                    <ul id="mark-list" lang="hr" class="text-sm">
                        <li v-for="item in shownNames" :key="item" v-mark-text="filter">{{ item }}</li>
                    </ul>
                </div>
            </DocsArticleSection>

            <DocsArticleSection id="search" title="A Whole Search">
                <template #description>
                    <b>useTextSearch</b> keeps the query, the current match and the marks. It searches again when the content changes, and
                    stays on the same match.
                </template>

                <DocsCodeExample eyebrow="Example" title="useTextSearch" language="typescript">{{ searchCode }}</DocsCodeExample>
            </DocsArticleSection>

            <DocsArticleSection id="functions" title="Functions">
                <DocsMethodsTable :rows="documentedFunctions" title="Functions"/>
            </DocsArticleSection>

            <DocsArticleSection id="options" title="Options">
                <DocsPropsTable :rows="documentedOptions"/>
            </DocsArticleSection>
        </DocsArticle>

        <DocsOnThisPage :sections="pageSections"/>
    </div>
</template>
