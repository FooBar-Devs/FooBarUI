<script setup lang="ts">
    const step = ref('1');
    const steps = ['1', '2', '3'].map((value) => ({ value, label: `Step ${value}` }));
    const texts: Record<string, string> = {
        1: 'A short text.',
        2: 'A longer text, so the height has somewhere to go. '.repeat(6),
        3: 'Something in between, two or three lines on a usual screen. '.repeat(3),
    };

    const documentedProps = [
        { property: 'swapKey', description: 'A new value means new content.', type: 'string | number', default: undefined, required: true },
    ];

    const documentedSlots = [
        { name: 'default', description: 'The content; it is rendered again for every new key.' },
    ];

    const pageSections = [
        { id: 'overview', title: 'Overview' },
        { id: 'basic-usage', title: 'Basic Usage' },
        { id: 'slots', title: 'Slots' },
        { id: 'props', title: 'Props' },
    ];

    const code = `<MotionSwap :swap-key="step">
    <StepOne v-if="step === 1"/>
    <StepTwo v-else/>
</MotionSwap>`;
</script>

<template>
    <div class="flex gap-4">
        <DocsArticle title="MotionSwap">
            <template #header>
                <b>MotionSwap</b> replaces one content with another: the old one fades out, the new one fades in, and the height moves
                between them.
            </template>
            <template #wip>
                <ul class="list-disc pl-4">
                    <li>While the contents change, what sticks out of the box (focus rings, shadows) is cut off.</li>
                </ul>
            </template>

            <DocsArticleSection id="basic-usage" title="Basic Usage">
                <template #description>
                    Change <b>swap-key</b> whenever the content is a different one (a step, a tab, an id).
                </template>
                <DocsCodeExample eyebrow="Example" title="Basic usage" language="vue">{{ code }}</DocsCodeExample>
                <div class="flex flex-col gap-3 w-full">
                    <ButtonsTabs v-model="step" :tabs="steps" slim class="w-fit"/>
                    <MotionSwap :swap-key="step">
                        <ContainersCard :title="`Step ${step}`" :text="texts[step]!"/>
                    </MotionSwap>
                    <p class="text-xs opacity-70">This line follows the height.</p>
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
