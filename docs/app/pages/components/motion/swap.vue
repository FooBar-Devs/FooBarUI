<script setup lang="ts">
    const tabsOf = (values: readonly string[]) => values.map((value) => ({ value, label: value }));

    const TEXTS: Record<string, string> = {
        1: 'A short text.',
        2: 'A longer text, so the height has somewhere to go. '.repeat(6),
        3: 'Something in between, two or three lines on a usual screen. '.repeat(3),
    };
    const ORDER = ['1', '2', '3'];
    const steps = ORDER.map((value) => ({ value, label: `Step ${value}` }));

    // #region EXAMPLES

        const step = ref('1');
        const slideStep = ref('1');
        const keptStep = ref('name');
        const name = ref('');
        const swipeStep = ref('1');

    // #endregion

    // #region LIVE EXAMPLE

        const EFFECTS: SwapEffect[] = ['fade', 'slide', 'zoom', 'flip', 'none'];

        const live = ref<SwapKey>('1');
        const effect = ref<SwapEffect>('slide');
        const direction = ref<SwapDirection>('auto');
        const duration = ref(300);
        const vertical = ref(false);
        const together = ref(false);
        const keepHeight = ref(false);
        const swipe = ref(true);
        const log = ref<string[]>([]);

        // Writes an event down, the last one first
        const write = (event: string) => { log.value = [`${new Date().toLocaleTimeString()} ${event}`, ...log.value].slice(0, 3); };

    // #endregion

    // #region API

        const documentedProps = [
            { property: 'swapKey', description: 'A new value means new content. With v-model:swap-key swipe can change it.', type: 'SwapKey (string | number)', default: undefined, required: true },
            { property: 'effect', description: 'Fade, slide, zoom, flip or none (only the size moves).', type: 'SwapEffect', default: 'fade', required: false },
            { property: 'direction', description: 'Forward or back; auto: by order, or numbers by their size.', type: 'SwapDirection', default: 'auto', required: false },
            { property: 'order', description: 'All keys in their order, for the direction and for swipe.', type: 'SwapKey[]', default: '[]', required: false },
            { property: 'vertical', description: 'Slide and flip go up and down.', type: 'boolean', default: false, required: false },
            { property: 'together', description: 'The new one comes while the old one leaves (not with flip).', type: 'boolean', default: false, required: false },
            { property: 'duration', description: 'Ms the new one takes to come; the old one leaves in half of it.', type: 'number', default: 300, required: false },
            { property: 'inline', description: 'In a line of text or a button: as wide as the content, and the width moves too.', type: 'boolean', default: false, required: false },
            { property: 'keep', description: 'Contents that were shown stay in memory with their fields and scroll position.', type: 'boolean', default: false, required: false },
            { property: 'keepMax', description: 'How many of them at most (0: all).', type: 'number', default: 0, required: false },
            { property: 'keepHeight', description: 'Never lower than the highest one so far.', type: 'boolean', default: false, required: false },
            { property: 'toTop', description: 'Scrolls to the start of the new content when it is out of sight.', type: 'boolean', default: false, required: false },
            { property: 'contentClass', description: 'Classes of the element around the content.', type: 'string', default: '', required: false },
            { property: 'swipe', description: 'A finger moved left or right goes to the next or the previous key of order.', type: 'boolean', default: false, required: false },
            { property: 'focus', description: 'The new content gets the focus: auto (the old one had it), always or never.', type: 'SwapFocus', default: 'auto', required: false },
            { property: 'announce', description: 'What screen readers say when it changes, e.g. "Step 2 of 3".', type: 'string', default: '', required: false },
        ];

        const documentedSlots = [
            { name: 'default', description: 'The content; it is rendered again for every new key. Gets current (the key it belongs to).' },
            { name: '[key]', description: 'The content of the key with that name, instead of v-if in the default slot; gets current.' },
        ];

        const documentedEvents = [
            { method: 'change', description: 'The swap begins.', parameters: [{ name: 'key', type: 'SwapKey', description: 'The new key.', required: true, default: '' }, { name: 'previous', type: 'SwapKey', description: 'The old key.', required: true, default: '' }], returns: 'void' },
            { method: 'swapped', description: 'The swap is over and the new content is in its place.', parameters: [{ name: 'key', type: 'SwapKey', description: 'The new key.', required: true, default: '' }], returns: 'void' },
            { method: 'swipe', description: 'With swipe: a finger went left (forward) or right (back).', parameters: [{ name: 'direction', type: '"forward" | "back"', description: 'Where to.', required: true, default: '' }], returns: 'void' },
        ];

        const code = `<MotionSwap :swap-key="step">
    <StepOne v-if="step === 1"/>
    <StepTwo v-else/>
</MotionSwap>`;
        const codeSlide = `<MotionSwap :swap-key="step" effect="slide" :order="['1', '2', '3']">
    <template #1>…</template>
    <template #2>…</template>
    <template #3>…</template>
</MotionSwap>`;
        const codeKeep = `<MotionSwap :swap-key="tab" keep>
    <template #name><InputsText … /></template>
    <template #about>…</template>
</MotionSwap>`;
        const codeSwipe = `<MotionSwap v-model:swap-key="step" swipe effect="slide" together :order="order">…</MotionSwap>`;

        const pageSections = [
            { id: 'overview', title: 'Overview' },
            { id: 'basic-usage', title: 'Basic Usage' },
            { id: 'slide', title: 'Direction and Named Slots' },
            { id: 'keep', title: 'Keeping the Contents' },
            { id: 'swipe', title: 'Swipe' },
            { id: 'live-example', title: 'Live Example' },
            { id: 'slots', title: 'Slots' },
            { id: 'events', title: 'Events' },
            { id: 'props', title: 'Props' },
        ];

    // #endregion
</script>

<template>
    <div class="flex gap-4">
        <DocsArticle title="MotionSwap">
            <template #header>
                <b>MotionSwap</b> replaces one content with another: the old one leaves, the new one comes, and the height moves between them. For a
                word in a line see <b>MotionSwapText</b>, for a task in steps <b>MotionSteps</b>.
            </template>

            <DocsArticleSection id="basic-usage" title="Basic Usage">
                <template #description>
                    Change <b>swap-key</b> whenever the content is a different one (a step, a tab, an id). Screen readers can be told about it with
                    <b>announce</b>, and the focus moves to the new content when the old one had it.
                </template>
                <DocsCodeExample eyebrow="Example" title="Basic usage" language="vue">{{ code }}</DocsCodeExample>
                <div class="flex flex-col gap-3 w-full">
                    <ButtonsTabs v-model="step" :tabs="steps" slim class="w-fit"/>
                    <MotionSwap :swap-key="step"><ContainersCard :title="`Step ${step}`" :text="TEXTS[step]!"/></MotionSwap>
                    <p class="text-xs opacity-70">This line follows the height.</p>
                </div>
            </DocsArticleSection>

            <DocsArticleSection id="slide" title="Direction and Named Slots">
                <template #description>
                    <b>slide</b> and <b>flip</b> go forward or back by the place of the key in <b>order</b>, and numbers by their size. A slot named
                    like the key saves the v-if.
                </template>
                <DocsCodeExample eyebrow="Example" title="Slide" language="vue">{{ codeSlide }}</DocsCodeExample>
                <div class="flex flex-col gap-3 w-full">
                    <ButtonsTabs v-model="slideStep" :tabs="steps" slim class="w-fit"/>
                    <MotionSwap :swap-key="slideStep" effect="slide" :order="ORDER">
                        <template v-for="item in ORDER" :key="item" #[item]><ContainersCard :title="`Step ${item}`" :text="TEXTS[item]!"/></template>
                    </MotionSwap>
                </div>
            </DocsArticleSection>

            <DocsArticleSection id="keep" title="Keeping the Contents">
                <template #description>
                    With <b>keep</b> contents that were shown stay in memory: fields keep what was typed, and lists their scroll position. Use named
                    slots, or <b>current</b> from the slot and not your own variable, because every content is then drawn for its own key.
                </template>
                <DocsCodeExample eyebrow="Example" title="Keep" language="vue">{{ codeKeep }}</DocsCodeExample>
                <div class="flex flex-col gap-3 w-full">
                    <ButtonsTabs v-model="keptStep" :tabs="tabsOf(['name', 'list'])" slim class="w-fit"/>
                    <MotionSwap :swap-key="keptStep" keep effect="slide" :order="['name', 'list']">
                        <template #name><InputsText v-model="name" slim name="swapName" label="Type something and go to the list and back"/></template>
                        <template #list><ul class="h-28 overflow-y-auto text-sm" tabindex="0" aria-label="Rows"><li v-for="item in 30" :key="item" class="py-1">Row {{ item }}</li></ul></template>
                    </MotionSwap>
                </div>
            </DocsArticleSection>

            <DocsArticleSection id="swipe" title="Swipe">
                <template #description>
                    With <b>swipe</b>, <b>order</b> and v-model a finger moved to the left shows the next content, to the right the previous one.
                    <b>together</b> lets both move at once.
                </template>
                <DocsCodeExample eyebrow="Example" title="Swipe" language="vue">{{ codeSwipe }}</DocsCodeExample>
                <div class="flex flex-col gap-3 w-full">
                    <ButtonsTabs v-model="swipeStep" :tabs="steps" slim class="w-fit"/>
                    <MotionSwap v-model:swap-key="swipeStep" swipe effect="slide" together :order="ORDER"><template #default="{ current }"><ContainersCard :title="`Step ${current}`" :text="TEXTS[current]!"/></template></MotionSwap>
                </div>
            </DocsArticleSection>

            <DocsArticleSection id="live-example" title="Live Example">
                <div class="grid grid-cols-1 @3xl/article:grid-cols-2 gap-4">
                    <DocsPanel icon="tabler:adjustments-horizontal" eyebrow="Playground" title="Controls" body-class="p-4">
                        <div class="flex flex-col gap-3">
                            <section class="grid grid-cols-2 items-end gap-2">
                                <h3 class="col-span-2 text-2xs uppercase tracking-ultrawide font-semibold opacity-60">Motion</h3>
                                <InputsHelpersInputWrapper slim label="Effect" class="col-span-2">
                                    <template #input><ButtonsTabs v-model="effect" :tabs="tabsOf(EFFECTS)" slim/></template>
                                </InputsHelpersInputWrapper>
                                <InputsHelpersInputWrapper slim label="Direction" class="col-span-2">
                                    <template #input><ButtonsTabs v-model="direction" :tabs="tabsOf(['auto', 'forward', 'back'])" slim/></template>
                                </InputsHelpersInputWrapper>
                                <InputsNumber v-model="duration" slim label="Duration (ms)" name="swapDuration" :min="0" :max="3000" :increment="100" class="col-span-2"/>
                                <InputsCheckBox v-model="vertical" slim label="Vertical" name="swapVertical"/>
                                <InputsCheckBox v-model="together" slim label="Together" name="swapTogether" :disabled="effect === 'flip'"/>
                            </section>
                            <TextLine slim/>
                            <section class="grid grid-cols-2 items-end gap-2">
                                <h3 class="col-span-2 text-2xs uppercase tracking-ultrawide font-semibold opacity-60">Content</h3>
                                <InputsCheckBox v-model="keepHeight" slim label="Keep the height" name="swapKeepHeight"/>
                                <InputsCheckBox v-model="swipe" slim label="Swipe" name="swapSwipe"/>
                            </section>
                        </div>
                    </DocsPanel>

                    <DocsPanel icon="tabler:test-pipe" eyebrow="Preview" title="Rendered Component" body-class="flex flex-col gap-3 p-4">
                        <ButtonsTabs v-model="live" :tabs="steps" slim class="w-fit"/>
                        <MotionSwap v-model:swap-key="live" :effect="effect" :direction="direction" :order="ORDER" :duration="duration" :vertical="vertical" :together="together" :keep-height="keepHeight" :swipe="swipe"
                            @change="(key, previous) => write(`change ${previous} ⇒ ${key}`)" @swapped="write(`swapped ${$event}`)">
                            <template #default="{ current }"><ContainersCard :title="`Step ${current}`" :text="TEXTS[current]!"/></template>
                        </MotionSwap>
                        <TextLine slim/>
                        <ul class="min-h-12 text-xs opacity-60 font-mono" aria-label="Events"><li v-for="(line, index) in log" :key="index">{{ line }}</li></ul>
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
