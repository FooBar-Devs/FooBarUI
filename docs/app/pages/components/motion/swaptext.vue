<script setup lang="ts">
    const tabsOf = (values: readonly string[]) => values.map((value) => ({ value, label: value }));

    const saved = ref(false);
    const count = ref(8);
    const isPlaying = ref(false);

    const text = ref('Change me');
    const icon = ref('');
    const effect = ref<SwapEffect>('slide');

    // #region API

        const documentedProps = [
            { property: 'text', description: 'A new text moves in.', type: 'string | number', default: '', required: false },
            { property: 'icon', description: 'Before the text.', type: 'string', default: '', required: false },
            { property: 'iconClass', description: 'Classes of the icon, e.g. its size: text-base.', type: 'string', default: '', required: false },
            { property: 'effect', description: 'Slide, fade, zoom, flip or none.', type: 'SwapEffect', default: 'slide', required: false },
            { property: 'direction', description: 'Forward (upwards) or back; auto: a smaller number goes back.', type: 'SwapDirection', default: 'auto', required: false },
            { property: 'duration', description: 'Ms.', type: 'number', default: 250, required: false },
            { property: 'live', description: 'Screen readers say the new text.', type: 'boolean', default: false, required: false },
        ];

        const documentedSlots = [
            { name: 'default', description: 'Instead of the text, drawn again for every new text or icon; gets text.' },
        ];

        const code = `<ButtonsButton @click="save">
    <MotionSwapText :text="saved ? 'Saved' : 'Save'" :icon="saved ? 'tabler:check' : 'tabler:device-floppy'"/>
</ButtonsButton>

<p><MotionSwapText :text="count"/> new messages</p>`;

        const pageSections = [
            { id: 'overview', title: 'Overview' },
            { id: 'basic-usage', title: 'Basic Usage' },
            { id: 'live-example', title: 'Live Example' },
            { id: 'slots', title: 'Slots' },
            { id: 'props', title: 'Props' },
        ];

    // #endregion
</script>

<template>
    <div class="flex gap-4">
        <DocsArticle title="MotionSwapText">
            <template #header>
                <b>MotionSwapText</b> is a word, a number or an icon in a line or a button that changes smoothly, and its width moves with it. It is
                <b>MotionSwap</b> for small things.
            </template>

            <DocsArticleSection id="basic-usage" title="Basic Usage">
                <template #description>
                    Change <b>text</b> or <b>icon</b>. A larger number comes from below, a smaller one from above.
                </template>
                <DocsCodeExample eyebrow="Example" title="Basic usage" language="vue">{{ code }}</DocsCodeExample>
                <div class="flex flex-wrap items-center gap-4">
                    <ButtonsButton slim @click="saved = !saved"><MotionSwapText :text="saved ? 'Saved' : 'Save'" :icon="saved ? 'tabler:check' : 'tabler:device-floppy'"/></ButtonsButton>
                    <ButtonsButton icon slim outline :aria-label="isPlaying ? 'Pause' : 'Play'" v-tip="isPlaying ? 'Pause' : 'Play'" @click="isPlaying = !isPlaying">
                        <MotionSwapText :icon="isPlaying ? 'tabler:player-pause' : 'tabler:player-play'" effect="zoom" class="text-base"/>
                    </ButtonsButton>
                    <div class="flex items-center gap-2 text-sm">
                        <ButtonsButton slim icon outline aria-label="One less" v-tip="'One less'" @click="count--"><Icon name="tabler:minus" class="text-base"/></ButtonsButton>
                        <p>You have <MotionSwapText :text="count" class="font-semibold"/> new messages.</p>
                        <ButtonsButton slim icon outline aria-label="One more" v-tip="'One more'" @click="count++"><Icon name="tabler:plus" class="text-base"/></ButtonsButton>
                    </div>
                </div>
            </DocsArticleSection>

            <DocsArticleSection id="live-example" title="Live Example">
                <div class="grid grid-cols-1 @3xl/article:grid-cols-2 gap-4">
                    <DocsPanel icon="tabler:adjustments-horizontal" eyebrow="Playground" title="Controls" body-class="p-4">
                        <div class="flex flex-col gap-2">
                            <InputsText v-model="text" slim label="Text" name="swapTextText"/>
                            <InputsText v-model="icon" slim label="Icon" name="swapTextIcon" placeholder="tabler:check"/>
                            <InputsHelpersInputWrapper slim label="Effect">
                                <template #input><ButtonsTabs v-model="effect" :tabs="tabsOf(['slide', 'fade', 'zoom', 'flip', 'none'])" slim/></template>
                            </InputsHelpersInputWrapper>
                        </div>
                    </DocsPanel>
                    <DocsPanel icon="tabler:test-pipe" eyebrow="Preview" title="Rendered Component" body-class="flex-col-center gap-3 grow p-4">
                        <ButtonsButton outline><MotionSwapText :text="text" :icon="icon" :effect="effect"/></ButtonsButton>
                    </DocsPanel>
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
