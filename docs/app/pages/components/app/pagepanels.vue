<script setup lang="ts">
    const expanded = ref(false);
    const fullscreen = ref(false);
    const narrow = ref(false);
    const withHandles = ref(true);
    const remember = ref(false);
    const resize = { initial: [1, 2], min: 0.2 };

    const documentedProps = [
        { property: 'expanded', description: 'Fills the area, without padding (v-model:expanded).', type: 'boolean', default: false, required: false },
        { property: 'fullscreen', description: 'Covers the app\'s menu and header too (v-model:fullscreen).', type: 'boolean', default: false, required: false },
        { property: 'paddedClass', description: 'The spacing while not expanded; its container is @container/page.', type: 'string', default: '\'p-4 gap-4 @3xl/page:px-10 …\'', required: false },
        { property: 'stackBelow', description: 'An area narrower than this (px) puts the blocks below each other; 0 = never.', type: 'number', default: 768, required: false },
        { property: 'noFullscreen', description: 'Without covering the whole app.', type: 'boolean', default: false, required: false },
        { property: 'shortcut', description: 'Expands and shrinks, with Shift covers the app; empty = no keys, also no Escape.', type: 'string', default: '\'Alt+Enter\'', required: false },
        { property: 'storageKey', description: 'Remembers expanded in localStorage under this key: the same for all pages, or one each.', type: 'string', default: '\'\'', required: false },
        { property: 'resize', description: 'Sizes of the blocks: the options of useResizeSizes, without orientation.', type: 'ResizeSizesOptions', default: undefined, required: false },
    ];

    const documentedSlots = [
        { name: 'default', description: 'The blocks of the page. Slot props: expanded, fullscreen, stacked, and with resize part(index) and handle(index) for v-bind.' },
    ];

    const pageSections = [
        { id: 'overview', title: 'Overview' },
        { id: 'basic-usage', title: 'Basic Usage' },
        { id: 'resize', title: 'Changing Sizes' },
        { id: 'live-example', title: 'Live Example' },
        { id: 'keyboard', title: 'Keyboard' },
        { id: 'slots', title: 'Slots' },
        { id: 'props', title: 'Props' },
    ];

    const code = `<AppPagePanels storage-key="page-expanded">
    <ContainersBlock class="w-64">…</ContainersBlock>
    <ContainersBlock class="grow">…</ContainersBlock>
</AppPagePanels>`;

    const codeResize = `<AppPagePanels v-slot="{ part, handle }" :resize="{ initial: [1, 2], min: 0.2, storageKey: 'courses-sizes' }">
    <ContainersBlock v-bind="part(0)">…</ContainersBlock>
    <ContainersResizeHandle v-bind="handle(0)"/>
    <ContainersBlock v-bind="part(1)">…</ContainersBlock>
</AppPagePanels>`;
</script>

<template>
    <div class="flex gap-4">
        <DocsArticle title="AppPagePanels">
            <template #header>
                <b>AppPagePanels</b> is the area of a page with its padding. The round buttons in its corner let the blocks fill the
                whole area, or cover the whole app.
            </template>

            <!-- BASIC USAGE -->
            <DocsArticleSection id="basic-usage" title="Basic Usage">
                <template #description>
                    Wrap the blocks of a page. It fills its parent, so the parent needs a height. While expanded, what stands directly in it
                    loses its rounding and shadow and gets a hairline in between. The buttons then hide, and show when the pointer comes near
                    the corner or with Tab; on a touch screen they always stay. In a narrow area the blocks stand below each other.
                </template>
                <DocsCodeExample eyebrow="Example" title="Basic usage" language="vue">{{ code }}</DocsCodeExample>
            </DocsArticleSection>

            <!-- RESIZE -->
            <DocsArticleSection id="resize" title="Changing Sizes">
                <template #description>
                    With <b>resize</b> the slot gets <b>part</b> and <b>handle</b>. The handle stands in the gap, and is the hairline while
                    expanded. More about the options: <NuxtLink to="/components/containers/resizehandle" class="text-link">useResizeSizes</NuxtLink>.
                </template>
                <DocsCodeExample eyebrow="Example" title="Resize" language="vue">{{ codeResize }}</DocsCodeExample>
            </DocsArticleSection>

            <!-- LIVE EXAMPLE -->
            <DocsArticleSection id="live-example" title="Live Example">
                <DocsPanel icon="tabler:adjustments-horizontal" eyebrow="Playground" title="Controls" body-class="p-4">
                    <div class="flex flex-wrap items-center gap-4">
                        <InputsCheckBox v-model="expanded" slim label="Expanded" name="pageExpanded"/>
                        <InputsCheckBox v-model="narrow" slim label="Narrow area" name="pageNarrow"/>
                        <InputsCheckBox v-model="withHandles" slim label="Resize" name="pageResize"/>
                        <InputsCheckBox v-model="remember" slim label="Remember" name="pageRemember"/>
                        <ButtonsButton slim outline @click="fullscreen = true">Full screen</ButtonsButton>
                    </div>
                </DocsPanel>
                <div data-demo="page" class="h-96 overflow-hidden rounded-lg border border-UI-bg-dark/10 dark:border-UI-bg-light/10" :class="narrow ? 'w-80' : 'w-full'">
                    <AppPagePanels v-slot="{ expanded: filled, part, handle }" v-model:expanded="expanded" v-model:fullscreen="fullscreen"
                        :resize="withHandles ? resize : undefined" :stack-below="600" :storage-key="remember ? 'docs-page-expanded' : ''">
                        <ContainersBlock v-bind="withHandles ? part(0) : {}" :class="withHandles ? '' : 'w-1/3'">List</ContainersBlock>
                        <ContainersResizeHandle v-if="withHandles" v-bind="handle(0)"/>
                        <ContainersBlock v-bind="withHandles ? part(1) : {}" :class="withHandles ? '' : 'grow'">
                            <p>{{ filled ? 'Fills the whole space' : 'With the page padding' }}</p>
                            <p v-for="line in 20" :key="line" class="text-xs opacity-60">Line {{ line }}</p>
                        </ContainersBlock>
                    </AppPagePanels>
                </div>
            </DocsArticleSection>

            <!-- KEYBOARD -->
            <DocsArticleSection id="keyboard" title="Keyboard">
                <ul class="flex flex-col gap-1 pl-4 text-xs list-disc">
                    <li><b>Alt+Enter</b> expands and shrinks; <b>Shift+Alt+Enter</b> covers the app and back. Both are also in the search (Ctrl+K).</li>
                    <li><b>Escape</b> goes one step back, unless a field, a list or a dialog needs it.</li>
                    <li>In full screen the page under it can't be reached with Tab. An embedded page (iframe) in a block loads again when it opens or closes.</li>
                </ul>
            </DocsArticleSection>

            <!-- SLOTS -->
            <DocsArticleSection id="slots" title="Slots">
                <DocsSlotsTable :rows="documentedSlots"/>
            </DocsArticleSection>

            <!-- PROPS -->
            <DocsArticleSection id="props" title="Props">
                <DocsPropsTable :rows="documentedProps"/>
            </DocsArticleSection>
        </DocsArticle>

        <DocsOnThisPage :sections="pageSections"/>
    </div>
</template>
