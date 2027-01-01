<script setup lang="ts">
    const open = ref(false);
    const note = ref('');

    const documentedProps = [
        { property: 'expanded', description: 'Open or closed.', type: 'boolean', default: false, required: false },
    ];

    const documentedSlots = [
        { name: 'default', description: 'The content that opens and closes.' },
    ];

    const pageSections = [
        { id: 'overview', title: 'Overview' },
        { id: 'basic-usage', title: 'Basic Usage' },
        { id: 'slots', title: 'Slots' },
        { id: 'props', title: 'Props' },
    ];

    const code = `<ButtonsButton slim :aria-expanded="open" @click="open = !open">Details</ButtonsButton>
<MotionCollapse :expanded="open">
    <p>The content</p>
</MotionCollapse>`;
</script>

<template>
    <div class="flex gap-4">
        <DocsArticle title="MotionCollapse">
            <template #header>
                <b>MotionCollapse</b> opens and closes its content with an animated height. Closed, it is <b>display: none</b>, so it
                takes no space and the parent's gap does not count; the gap moves together with it, so nothing jumps.
            </template>
            <template #wip>
                <ul class="list-disc pl-4">
                    <li>Input hints and the version history animate their height on their own; they could use this component.</li>
                </ul>
            </template>

            <DocsArticleSection id="basic-usage" title="Basic Usage">
                <template #description>
                    Put the content in the slot and bind <b>expanded</b>. The content is rendered on the first opening and then kept, so
                    fields keep what was typed.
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
