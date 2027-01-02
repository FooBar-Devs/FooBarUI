<script setup lang="ts">
    const tabsOf = (values: readonly string[]) => values.map((value) => ({ value, label: value }));

    const TEXT = 'The exam has three parts. The first one is about variables and types, the second about loops, and in the last one you write a whole program. '
        + 'Every part can be solved on its own, and you can go back to it until the time is up. Answers are saved while you write. '
        + 'When you hand the exam in, the tasks with a single answer are graded at once; the others wait for the teacher.';

    // #region EXAMPLES

        const open = ref(false);
        const note = ref('');
        const filterOpen = ref(true);
        const rows = ref(2);

    // #endregion

    // #region LIVE EXAMPLE

        const preview = useTemplateRef('preview');
        const expanded = ref(false);
        const kind = ref<'bare' | 'title' | 'peek'>('title');
        const effect = ref<CollapseEffect>('fade');
        const render = ref<CollapseRender>('lazy');
        const horizontal = ref(false);
        const adapt = ref(true);
        const searchable = ref(false);
        const slim = ref(false);
        const ownDuration = ref(false);
        const duration = ref(1000);
        const lines = ref(3);
        const paragraphs = ref(1);
        const log = ref<string[]>([]);

        // Writes an event down, the last one first
        const write = (event: string) => { log.value = [`${new Date().toLocaleTimeString()} ${event}`, ...log.value].slice(0, 3); };

    // #endregion

    // #region API

        const documentedProps = [
            { property: 'expanded', description: 'Open or closed (v-model:expanded).', type: 'boolean', default: false, required: false },
            { property: 'title', description: 'A button with this text above the content.', type: 'string', default: '', required: false },
            { property: 'icon', description: 'Before the title.', type: 'string', default: '', required: false },
            { property: 'level', description: 'The title is a heading of this level (0: only a button).', type: 'number', default: 0, required: false },
            { property: 'disabled', description: 'The buttons do nothing.', type: 'boolean', default: false, required: false },
            { property: 'slim', description: 'Smaller title.', type: 'boolean', default: false, required: false },
            { property: 'peek', description: 'Closed it still shows this much: lines (3), or a CSS size (\'6rem\').', type: 'number | string', default: '', required: false },
            { property: 'moreText', description: 'Peek: the button while closed (default: "Show more", translated).', type: 'string', default: '', required: false },
            { property: 'lessText', description: 'Peek: the button while open (default: "Show less", translated).', type: 'string', default: '', required: false },
            { property: 'hideMore', description: 'Peek: without that button.', type: 'boolean', default: false, required: false },
            { property: 'horizontal', description: 'The width moves, not the height.', type: 'boolean', default: false, required: false },
            { property: 'effect', description: 'Fade, slide (in with the edge) or none (only uncovered).', type: 'CollapseEffect', default: 'fade', required: false },
            { property: 'duration', description: 'Ms (default: 200 to 500, by the distance).', type: 'number | null', default: null, required: false },
            { property: 'adapt', description: 'The height also follows changes of the content smoothly.', type: 'boolean', default: false, required: false },
            { property: 'appear', description: 'Opens with the animation when it is mounted open.', type: 'boolean', default: false, required: false },
            { property: 'render', description: 'In the page from the first opening on (lazy), always, or only while open.', type: 'CollapseRender', default: 'lazy', required: false },
            { property: 'searchable', description: 'The browser\'s search (Ctrl+F) finds closed content and opens it.', type: 'boolean', default: false, required: false },
            { property: 'linked', description: 'An address with #id of something in it opens it.', type: 'boolean', default: false, required: false },
            { property: 'remember', description: 'A name under which this browser remembers whether it is open.', type: 'string', default: '', required: false },
            { property: 'contentClass', description: 'Classes of the element around the content.', type: 'string', default: '', required: false },
        ];

        const documentedSlots = [
            { name: 'default', description: 'The content that opens and closes.' },
            { name: 'title', description: 'The text of the button, instead of title; gets expanded.' },
            { name: 'trigger', description: 'A button of your own above the content; gets expanded, toggle and attrs (aria-expanded and aria-controls, for v-bind).' },
            { name: 'more', description: 'With peek, instead of "Show more"; gets the same as trigger.' },
        ];

        const documentedEvents = [
            { method: 'opened', description: 'The content is open and the animation is over.', parameters: [], returns: 'void' },
            { method: 'closed', description: 'The content is closed and the animation is over.', parameters: [], returns: 'void' },
        ];

        const documentedMethods = [
            { method: 'open', description: 'Opens the content.', parameters: [], returns: 'void' },
            { method: 'close', description: 'Closes the content.', parameters: [], returns: 'void' },
            { method: 'toggle', description: 'Opens or closes the content.', parameters: [], returns: 'void' },
        ];

        const pageSections = [
            { id: 'overview', title: 'Overview' },
            { id: 'basic-usage', title: 'Basic Usage' },
            { id: 'title', title: 'With a Title' },
            { id: 'show-more', title: 'Show More' },
            { id: 'horizontal', title: 'Horizontal' },
            { id: 'content', title: 'Content That Changes' },
            { id: 'find', title: 'Search, Links and Memory' },
            { id: 'live-example', title: 'Live Example' },
            { id: 'slots', title: 'Slots' },
            { id: 'events', title: 'Events' },
            { id: 'methods', title: 'Methods' },
            { id: 'props', title: 'Props' },
        ];

        const code = `<ButtonsButton slim :aria-expanded="open" @click="open = !open">Details</ButtonsButton>
<MotionCollapse :expanded="open">
    <p>The content</p>
</MotionCollapse>`;
        const codeTitle = `<MotionCollapse title="How is it graded?" icon="tabler:help">…</MotionCollapse>

<!-- a button of your own -->
<MotionCollapse>
    <template #trigger="{ expanded, toggle, attrs }">
        <ButtonsButton slim v-bind="attrs" @click="toggle">{{ expanded ? 'Less' : 'More' }}</ButtonsButton>
    </template>
    …
</MotionCollapse>`;
        const codeMore = `<MotionCollapse :peek="3">…</MotionCollapse>     <!-- lines -->
<MotionCollapse peek="6rem">…</MotionCollapse>  <!-- height -->`;
        const codeHorizontal = `<div class="flex items-center gap-2">
    <ButtonsButton slim @click="open = !open">Filter</ButtonsButton>
    <MotionCollapse :expanded="open" horizontal>…</MotionCollapse>
    <span>12 results</span>
</div>`;
        const codeAdapt = `<MotionCollapse v-model:expanded="open" adapt>
    <p v-for="row in rows" :key="row">…</p>
</MotionCollapse>`;
        const codeFind = `<MotionCollapse title="Late hand-in" searchable linked remember="late-hand-in">
    <p id="late">…</p>
</MotionCollapse>`;

    // #endregion
</script>

<template>
    <div class="flex gap-4">
        <DocsArticle title="MotionCollapse">
            <template #header>
                <b>MotionCollapse</b> opens and closes its content with an animated height or width. Closed, it takes no space and the parent's gap
                does not count; the gap moves together with it, so nothing jumps. For several titles together see <b>MotionAccordion</b>.
            </template>

            <DocsArticleSection id="basic-usage" title="Basic Usage">
                <template #description>
                    Put the content in the slot and bind <b>expanded</b>. The content is rendered on the first opening and then kept, so
                    fields keep what was typed. <b>render</b> can change that: <b>always</b>, or only while it is <b>open</b>.
                </template>
                <DocsCodeExample eyebrow="Example" title="Basic usage" language="vue">{{ code }}</DocsCodeExample>
                <div class="flex flex-col items-start gap-3 w-full">
                    <ButtonsButton slim outline :aria-expanded="open" @click="open = !open">{{ open ? 'Hide details' : 'Show details' }}</ButtonsButton>
                    <MotionCollapse :expanded="open" class="w-full">
                        <ContainersCard icon="tabler:info-circle" title="Details" text="The rows below move smoothly, together with the gap between them."/>
                        <InputsText v-model="note" slim name="collapseNote" label="Note" class="mt-2"/>
                    </MotionCollapse>
                    <p class="text-xs opacity-70">The next row of the column.</p>
                </div>
            </DocsArticleSection>

            <DocsArticleSection id="title" title="With a Title">
                <template #description>
                    With a <b>title</b> it brings its own button, with everything a screen reader needs. The <b>trigger</b> slot takes a button of
                    your own: put <b>attrs</b> on it with v-bind.
                </template>
                <DocsCodeExample eyebrow="Example" title="Title" language="vue">{{ codeTitle }}</DocsCodeExample>
                <div class="flex flex-col gap-3 w-full">
                    <MotionCollapse title="How is it graded?" icon="tabler:help"><p class="text-sm opacity-80">{{ TEXT }}</p></MotionCollapse>
                    <MotionCollapse effect="slide">
                        <template #trigger="{ expanded: isOpen, toggle, attrs }"><ButtonsButton slim outline v-bind="attrs" @click="toggle">{{ isOpen ? 'Less' : 'More' }}</ButtonsButton></template>
                        <p class="pt-2 text-sm opacity-80">{{ TEXT }}</p>
                    </MotionCollapse>
                </div>
            </DocsArticleSection>

            <DocsArticleSection id="show-more" title="Show More">
                <template #description>
                    With <b>peek</b> the closed content still shows its first lines. Content that fits has no button. Reaching something hidden
                    with Tab or with the browser's search opens it.
                </template>
                <DocsCodeExample eyebrow="Example" title="Show more" language="vue">{{ codeMore }}</DocsCodeExample>
                <div class="grid grid-cols-1 @3xl/article:grid-cols-2 gap-6 text-sm">
                    <MotionCollapse :peek="3">{{ TEXT }}</MotionCollapse>
                    <MotionCollapse :peek="3">Short text has no button.</MotionCollapse>
                </div>
            </DocsArticleSection>

            <DocsArticleSection id="horizontal" title="Horizontal">
                <template #description>
                    <b>horizontal</b> moves the width, for something in a row. The lines of the content do not break anew on the way.
                </template>
                <DocsCodeExample eyebrow="Example" title="Horizontal" language="vue">{{ codeHorizontal }}</DocsCodeExample>
                <div class="flex items-center gap-2">
                    <ButtonsButton slim outline :aria-expanded="filterOpen" @click="filterOpen = !filterOpen">Filter</ButtonsButton>
                    <MotionCollapse :expanded="filterOpen" horizontal><div class="w-48"><InputsText slim name="collapseFilter" placeholder="Name" aria-label="Name"/></div></MotionCollapse>
                    <span class="text-xs whitespace-nowrap opacity-70">12 results</span>
                </div>
            </DocsArticleSection>

            <DocsArticleSection id="content" title="Content That Changes">
                <template #description>
                    With <b>adapt</b> the height also moves smoothly when something is added to the open content or taken from it.
                </template>
                <DocsCodeExample eyebrow="Example" title="Adapt" language="vue">{{ codeAdapt }}</DocsCodeExample>
                <div class="flex flex-col gap-2 w-full">
                    <div class="flex gap-2">
                        <ButtonsButton slim outline @click="rows++">Add a row</ButtonsButton>
                        <ButtonsButton slim outline :disabled="rows < 2" @click="rows--">Remove a row</ButtonsButton>
                    </div>
                    <MotionCollapse expanded adapt><p v-for="item in rows" :key="item" class="py-1 text-sm">Row {{ item }}</p></MotionCollapse>
                    <p class="text-xs opacity-70">What is below follows.</p>
                </div>
            </DocsArticleSection>

            <DocsArticleSection id="find" title="Search, Links and Memory">
                <template #description>
                    <b>searchable</b>: Ctrl+F also finds closed content and opens it, in browsers that can do that (elsewhere it just stays closed).
                    <b>linked</b>: an address with the #id of something in it opens it. Both keep the content in the page from the start.
                    <b>remember</b>: this browser remembers under that name whether it was open.
                </template>
                <DocsCodeExample eyebrow="Example" title="Search, links, memory" language="vue">{{ codeFind }}</DocsCodeExample>
                <div class="flex flex-col items-start gap-2 w-full">
                    <NuxtLink to="#late-hand-in" class="text-sm underline">Go to the rule about late hand-ins</NuxtLink>
                    <MotionCollapse title="Late hand-in" searchable linked remember="docs-late-hand-in" class="w-full">
                        <p id="late-hand-in" class="text-sm opacity-80 scroll-mt-32">An exam handed in after the deadline is marked as late.</p>
                    </MotionCollapse>
                </div>
            </DocsArticleSection>

            <DocsArticleSection id="live-example" title="Live Example">
                <div class="grid grid-cols-1 @3xl/article:grid-cols-2 gap-4">
                    <DocsPanel icon="tabler:adjustments-horizontal" eyebrow="Playground" title="Controls" body-class="p-4">
                        <div class="flex flex-col gap-3">
                            <section class="grid grid-cols-2 items-end gap-2">
                                <h3 class="col-span-2 text-2xs uppercase tracking-ultrawide font-semibold opacity-60">Look</h3>
                                <InputsHelpersInputWrapper slim label="Kind" class="col-span-2">
                                    <template #input><ButtonsTabs v-model="kind" :tabs="tabsOf(['title', 'peek', 'bare'])" slim/></template>
                                </InputsHelpersInputWrapper>
                                <InputsNumber v-if="kind === 'peek'" v-model="lines" slim label="Lines" name="collapseLines" :min="1" :max="10"/>
                                <InputsCheckBox v-if="kind === 'title'" v-model="slim" slim label="Slim" name="collapseSlim"/>
                                <div class="col-span-2 flex gap-2">
                                    <ButtonsButton slim @click="preview?.toggle()">{{ expanded ? 'Close' : 'Open' }}</ButtonsButton>
                                    <ButtonsButton slim outline @click="paragraphs++">Add a paragraph</ButtonsButton>
                                    <ButtonsButton slim outline :disabled="paragraphs < 2" @click="paragraphs--">Remove</ButtonsButton>
                                </div>
                            </section>
                            <TextLine slim/>
                            <section class="grid grid-cols-2 items-end gap-2">
                                <h3 class="col-span-2 text-2xs uppercase tracking-ultrawide font-semibold opacity-60">Motion</h3>
                                <InputsHelpersInputWrapper slim label="Effect" class="col-span-2">
                                    <template #input><ButtonsTabs v-model="effect" :tabs="tabsOf(['fade', 'slide', 'none'])" slim/></template>
                                </InputsHelpersInputWrapper>
                                <InputsNumber v-model="duration" slim label="Duration (ms)" name="collapseDuration" :min="0" :max="3000" :increment="100" :disabled="!ownDuration"/>
                                <InputsCheckBox v-model="ownDuration" slim inline-align label="Own duration" name="collapseOwnDuration"/>
                                <InputsCheckBox v-model="horizontal" slim label="Horizontal" name="collapseHorizontal"/>
                                <InputsCheckBox v-model="adapt" slim label="Adapt" name="collapseAdapt"/>
                            </section>
                            <TextLine slim/>
                            <section class="grid grid-cols-2 items-end gap-2">
                                <h3 class="col-span-2 text-2xs uppercase tracking-ultrawide font-semibold opacity-60">Content</h3>
                                <InputsHelpersInputWrapper slim label="Render">
                                    <template #input><ButtonsTabs v-model="render" :tabs="tabsOf(['lazy', 'always', 'open'])" slim/></template>
                                </InputsHelpersInputWrapper>
                                <InputsCheckBox v-model="searchable" slim inline-align label="Searchable" name="collapseSearchable"/>
                            </section>
                        </div>
                    </DocsPanel>

                    <DocsPanel icon="tabler:test-pipe" eyebrow="Preview" title="Rendered Component" body-class="flex flex-col gap-3 p-4">
                        <MotionCollapse ref="preview" v-model:expanded="expanded" :title="kind === 'title' ? 'About the exam' : ''" :peek="kind === 'peek' ? lines : ''" :slim="slim" :effect="effect" :horizontal="horizontal"
                            :duration="ownDuration ? duration : null" :adapt="adapt" :render="render" :searchable="searchable" class="text-sm" @opened="write('opened')" @closed="write('closed')">
                            <p v-for="item in paragraphs" :key="item" class="pb-2">{{ TEXT }}</p>
                        </MotionCollapse>
                        <TextLine slim/>
                        <ul class="min-h-12 text-xs opacity-60 font-mono" aria-label="Events">
                            <li v-for="(line, index) in log" :key="index">{{ line }}</li>
                        </ul>
                    </DocsPanel>
                </div>
            </DocsArticleSection>

            <DocsArticleSection id="slots" title="Slots">
                <DocsSlotsTable :rows="documentedSlots"/>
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
