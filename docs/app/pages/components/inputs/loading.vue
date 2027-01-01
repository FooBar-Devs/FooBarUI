<script setup lang="ts">
    const saving = ref(false);

    // Stands for a request
    const save = async () => {
        saving.value = true;
        await wait(2);
        saving.value = false;
    };

    const documentedProps = [
        { property: 'updating', description: 'Shows the spinner instead of the content.', type: 'boolean', default: undefined, required: true },
    ];

    const documentedSlots = [
        { name: 'default', description: 'What the spinner replaces, usually a button.' },
    ];

    const pageSections = [
        { id: 'overview', title: 'Overview' },
        { id: 'basic-usage', title: 'Basic Usage' },
        { id: 'slots', title: 'Slots' },
        { id: 'props', title: 'Props' },
    ];

    const code = `<InputsLoading :updating="saving">
    <ButtonsButton @click="save">Save</ButtonsButton>
</InputsLoading>`;
</script>

<template>
    <div class="flex gap-4">
        <DocsArticle title="InputsLoading">
            <template #header>
                <b>InputsLoading</b> shows a spinner in place of its content while something is being saved or loaded, without moving what is
                around it.
            </template>
            <template #wip>
                <ul class="list-disc pl-4">
                    <li>Overlaps with the loading prop of ButtonsButton: decide whether both are needed.</li>
                    <li>The hidden content can still take the focus, and screen readers are not told about the change.</li>
                </ul>
            </template>

            <DocsArticleSection id="basic-usage" title="Basic Usage">
                <template #description>
                    Wrap a button and bind <b>updating</b>. For a single button, <b>ButtonsButton</b> has its own <b>loading</b> prop,
                    which also disables it and sets aria-busy.
                </template>
                <DocsCodeExample eyebrow="Example" title="Basic usage" language="vue">{{ code }}</DocsCodeExample>
                <div class="flex items-center gap-4">
                    <InputsLoading :updating="saving"><ButtonsButton slim @click="save">Save</ButtonsButton></InputsLoading>
                    <ButtonsButton slim outline :loading="saving" @click="save">ButtonsButton loading</ButtonsButton>
                </div>
            </DocsArticleSection>

            <DocsArticleSection id="slots" title="Slots">
                <DocsSlotsTable :rows="documentedSlots"/>
            </DocsArticleSection>

            <DocsArticleSection id="props" title="Props">
                <DocsPropsTable :rows="documentedProps"/>
            </DocsArticleSection>
        </DocsArticle>

        <DocsOnThisPage :sections="pageSections"/>
    </div>
</template>
