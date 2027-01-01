<script setup lang="ts">
    // options as tabs
    const tabsOf = (values: readonly string[]) => values.map((value) => ({ value, label: value }));
    const color = ref<'primary' | 'secondary' | 'confirm' | 'warning' | 'error'>('primary');
    const position = ref<'top-right' | 'top-left' | 'bottom-right' | 'bottom-left' | 'inline'>('top-right');

    const documentedProps = [
        { property: 'color', description: 'Theme colour.', type: 'PingColor', default: '\'primary\'', required: false },
        { property: 'position', description: 'Corner of the parent, or inline.', type: 'PingPosition', default: '\'top-right\'', required: false },
        { property: 'label', description: 'Text for screen readers (\'\' = decorative)', type: 'string', default: '', required: false },
    ];

    const pageSections = [
        { id: 'overview', title: 'Overview' },
        { id: 'basic-usage', title: 'Basic Usage' },
        { id: 'live-example', title: 'Live Example' },
        { id: 'props', title: 'Props' },
    ];

    const code = `<span class="relative">
    <ButtonsButton slim outline>Messages</ButtonsButton>
    <TextPing label="New messages"/>
</span>

<p>Live <TextPing position="inline" color="confirm"/></p>`;
</script>

<template>
    <div class="flex gap-4">
        <DocsArticle title="TextPing">
            <template #header>
                <b>TextPing</b> is a dot with an expanding ring that points to something new. The ring stands still when motion is
                reduced.
            </template>

            <DocsArticleSection id="basic-usage" title="Basic Usage">
                <template #description>
                    Place it in a parent with <b>relative</b>; it sits on the chosen corner. In a text use <b>position="inline"</b>. Give it a
                    <b>label</b> when nothing else says what is new.
                </template>
                <DocsCodeExample eyebrow="Example" title="Basic usage" language="vue">{{ code }}</DocsCodeExample>
                <div class="flex items-center gap-6">
                    <span class="relative"><ButtonsButton slim outline>Messages</ButtonsButton><TextPing label="New messages"/></span>
                    <p class="flex items-center gap-2">Live <TextPing position="inline" color="confirm"/></p>
                </div>
            </DocsArticleSection>

            <DocsArticleSection id="live-example" title="Live Example">
                <div class="grid grid-cols-1 @3xl/article:grid-cols-2 gap-4">
                    <DocsPanel icon="tabler:adjustments-horizontal" eyebrow="Playground" title="Controls" body-class="p-4">
                        <div class="grid grid-cols-2 gap-2">
                            <InputsHelpersInputWrapper slim label="Color" class="col-span-2">
                                <template #input><ButtonsTabs v-model="color" :tabs="tabsOf(['primary', 'secondary', 'confirm', 'warning', 'error'])" slim/></template>
                            </InputsHelpersInputWrapper>
                            <InputsHelpersInputWrapper slim label="Position" class="col-span-2">
                                <template #input><ButtonsTabs v-model="position" :tabs="tabsOf(['top-right', 'top-left', 'bottom-right', 'bottom-left', 'inline'])" slim/></template>
                            </InputsHelpersInputWrapper>
                        </div>
                    </DocsPanel>

                    <DocsPanel icon="tabler:test-pipe" eyebrow="Preview" title="Rendered Component" body-class="flex-center grow p-4">
                        <span class="relative flex items-center gap-2 px-4 py-2 rounded-md bg-UI-bg-dark/10 dark:bg-UI-bg-light/10">Something new <TextPing :color="color" :position="position" label="New"/></span>
                    </DocsPanel>
                </div>
            </DocsArticleSection>

            <DocsArticleSection id="props" title="Props">
                <DocsPropsTable :rows="documentedProps"/>
            </DocsArticleSection>
        </DocsArticle>

        <DocsOnThisPage :sections="pageSections"/>
    </div>
</template>
