<script setup lang="ts">
    // options as tabs
    const tabsOf = (values: readonly string[]) => values.map((value) => ({ value, label: value }));
    const color = ref<'primary' | 'secondary' | 'confirm' | 'warning' | 'error'>('primary');
    const position = ref<'top-right' | 'top-left' | 'bottom-right' | 'bottom-left' | 'inline'>('top-right');
    const content = ref<'dot' | 'count' | 'icon' | 'text'>('count');
    const count = ref(3);
    const pulse = ref<'always' | '3 times' | 'never'>('always');
    const slim = ref(false);
    const strong = ref(false);
    const outline = ref(false);
    const border = ref(false);
    const tip = ref(true);
    const show = ref(true);
    const clicks = ref(0);

    const PULSES = { 'always': true, '3 times': 3, 'never': false };

    // The mark of the preview, the same on a corner and inside the button
    const previewProps = computed(() => ({
        label: 'New messages',
        color: color.value,
        position: position.value,
        outline: outline.value,
        slim: slim.value,
        border: border.value,
        tip: tip.value,
        show: show.value,
        pulse: PULSES[pulse.value],
        strong: strong.value,
        count: content.value === 'count' ? count.value : null,
        text: content.value === 'text' ? 'NEW' : '',
        icon: content.value === 'icon' ? 'tabler:bell' : '',
    }));

    const documentedProps = [
        { property: 'count', description: 'A number in the mark. At 0 the mark is hidden.', type: 'number | null', default: null, required: false },
        { property: 'max', description: 'A greater count shows as the max with a plus (99+).', type: 'number', default: 99, required: false },
        { property: 'icon', description: 'Icon in the mark, before the number or text.', type: 'string', default: '', required: false },
        { property: 'text', description: 'A short text (NEW), shown when there is no count.', type: 'string', default: '', required: false },
        { property: 'color', description: 'Theme colour.', type: "'primary' | 'secondary' | 'confirm' | 'warning' | 'error'", default: "'primary'", required: false },
        { property: 'outline', description: 'Hollow look: a coloured edge and content instead of a fill. Calmer, for less important marks.', type: 'boolean', default: false, required: false },
        { property: 'position', description: 'Corner of the wrapped content or of the parent, or inline in a text.', type: "'top-right' | 'top-left' | 'bottom-right' | 'bottom-left' | 'inline'", default: "'top-right'", required: false },
        { property: 'slim', description: 'Compact size.', type: 'boolean', default: false, required: false },
        { property: 'border', description: 'Thin edge in the background colour, so the mark stands out on a fill.', type: 'boolean', default: false, required: false },
        { property: 'pulse', description: 'The ring: always (true), never (false), or this many times (a number). A limited ring starts again when the content changes.', type: 'boolean | number', default: 'true', required: false },
        { property: 'strong', description: 'A stronger signal: the ring goes further and is more visible, in two waves. For what should not be missed.', type: 'boolean', default: false, required: false },
        { property: 'show', description: 'Shows or hides the mark with a short animation.', type: 'boolean', default: true, required: false },
        { property: 'label', description: 'What the mark means, for screen readers; the number or text is added to it. Empty: decorative.', type: 'string', default: '', required: false },
        { property: 'tip', description: 'Shows the label as a tooltip on the mark.', type: 'boolean', default: false, required: false },
    ];

    const documentedSlots = [
        { name: 'default', description: 'What the mark points to. The mark wraps it and sits on its corner (inline: beside it, outside). Without it the mark stands alone.' },
    ];

    const pageSections = [
        { id: 'overview', title: 'Overview' },
        { id: 'basic-usage', title: 'Basic Usage' },
        { id: 'live-example', title: 'Live Example' },
        { id: 'slots', title: 'Slots' },
        { id: 'props', title: 'Props' },
    ];

    const code = `<!-- around the content -->
<TextPing :count="unread" label="New messages">
    <ButtonsButton slim outline>Messages</ButtonsButton>
</TextPing>

<!-- on its own: the parent is relative -->
<div class="relative">
    …
    <TextPing color="error" icon="tabler:exclamation-mark" label="Needs attention"/>
</div>

<!-- a stronger signal -->
<TextPing strong color="error">…</TextPing>

<!-- hollow -->
<TextPing outline :count="3" color="error">…</TextPing>

<!-- in a text -->
<p>Live <TextPing position="inline" color="confirm"/></p>

<!-- inside a button: in the button's slot -->
<ButtonsButton outline text-class="gap-2">
    Messages
    <TextPing position="inline" :count="3"/>
</ButtonsButton>`;
</script>

<template>
    <div class="flex gap-4">
        <DocsArticle title="TextPing">
            <template #header>
                <b>TextPing</b> points to something new or important: a dot, a number, an icon or a short text with an expanding ring.
                There is no ring when motion is reduced.
            </template>

            <DocsArticleSection id="basic-usage" title="Basic Usage">
                <template #description>
                    Put the content in the slot and the mark sits on its corner. Without a slot, place it in a parent with
                    <b>relative</b>, or use <b>position="inline"</b> in a text or inside a button's own slot. Give it a <b>label</b> when nothing else says what it
                    means. In long lists prefer <b>:pulse="3"</b>, so the rings stop.
                </template>
                <DocsCodeExample eyebrow="Example" title="Basic usage" language="vue">{{ code }}</DocsCodeExample>
                <div class="flex flex-wrap items-center gap-6">
                    <TextPing label="New messages"><ButtonsButton slim outline>Dot</ButtonsButton></TextPing>
                    <TextPing :count="3" label="New messages"><ButtonsButton slim outline>Count</ButtonsButton></TextPing>
                    <TextPing :count="128" color="error" label="New messages"><ButtonsButton slim outline>Over the max</ButtonsButton></TextPing>
                    <TextPing color="warning" icon="tabler:exclamation-mark" label="Needs attention"><ButtonsButton slim outline>Icon</ButtonsButton></TextPing>
                    <TextPing color="confirm" text="NEW" :pulse="3"><ButtonsButton slim outline>Text</ButtonsButton></TextPing>
                    <TextPing border :pulse="false" label="New messages"><ButtonsButton slim>Border, no ring</ButtonsButton></TextPing>
                    <TextPing strong color="error" label="Needs attention"><ButtonsButton slim outline>Strong</ButtonsButton></TextPing>
                    <TextPing outline label="New messages"><ButtonsButton slim outline>Outline dot</ButtonsButton></TextPing>
                    <TextPing outline :count="3" color="error" label="New messages"><ButtonsButton slim outline>Outline count</ButtonsButton></TextPing>
                    <TextPing outline color="confirm" text="NEW"><ButtonsButton slim outline>Outline text</ButtonsButton></TextPing>
                    <ButtonsButton slim outline text-class="gap-2">Inside <TextPing position="inline" slim :count="3" label="New messages"/></ButtonsButton>
                    <p class="flex items-center gap-2">Live <TextPing position="inline" color="confirm"/></p>
                </div>
            </DocsArticleSection>

            <DocsArticleSection id="live-example" title="Live Example">
                <div class="grid grid-cols-1 @3xl/article:grid-cols-2 gap-4">
                    <DocsPanel icon="tabler:adjustments-horizontal" eyebrow="Playground" title="Controls" body-class="p-4">
                        <div class="grid grid-cols-2 gap-2">
                            <InputsHelpersInputWrapper slim label="Content" class="col-span-2">
                                <template #input><ButtonsTabs v-model="content" :tabs="tabsOf(['dot', 'count', 'icon', 'text'])" slim/></template>
                            </InputsHelpersInputWrapper>
                            <InputsHelpersInputWrapper slim label="Color" class="col-span-2">
                                <template #input><ButtonsTabs v-model="color" :tabs="tabsOf(['primary', 'secondary', 'confirm', 'warning', 'error'])" slim/></template>
                            </InputsHelpersInputWrapper>
                            <InputsHelpersInputWrapper slim label="Position" class="col-span-2">
                                <template #input><ButtonsTabs v-model="position" :tabs="tabsOf(['top-right', 'top-left', 'bottom-right', 'bottom-left', 'inline'])" slim/></template>
                            </InputsHelpersInputWrapper>
                            <InputsHelpersInputWrapper slim label="Pulse">
                                <template #input><ButtonsTabs v-model="pulse" :tabs="tabsOf(['always', '3 times', 'never'])" slim/></template>
                            </InputsHelpersInputWrapper>
                            <InputsNumber v-model="count" slim label="Count" name="pingCount" :min="0" :max="200" :disabled="content !== 'count'"/>
                            <InputsCheckBox v-model="strong" slim label="Strong" name="pingStrong" :disabled="pulse === 'never'"/>
                            <InputsCheckBox v-model="slim" slim label="Slim" name="pingSlim"/>
                            <InputsCheckBox v-model="outline" slim label="Outline" name="pingOutline"/>
                            <InputsCheckBox v-model="border" slim label="Border" name="pingBorder"/>
                            <InputsCheckBox v-model="tip" slim label="Tooltip" name="pingTip"/>
                            <InputsCheckBox v-model="show" slim label="Show" name="pingShow"/>
                        </div>
                    </DocsPanel>

                    <DocsPanel icon="tabler:test-pipe" eyebrow="Preview" title="Rendered Component" body-class="flex-col-center gap-4 grow p-4">
                        <!-- inline: in the button itself, after its text -->
                        <ButtonsButton v-if="position === 'inline'" outline text-class="gap-2" @click="clicks++">
                            Messages
                            <TextPing v-bind="previewProps"/>
                        </ButtonsButton>
                        <TextPing v-else v-bind="previewProps">
                            <ButtonsButton @click="clicks++">Messages</ButtonsButton>
                        </TextPing>
                        <p class="text-xs opacity-60 font-mono">clicks: {{ clicks }}</p>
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
