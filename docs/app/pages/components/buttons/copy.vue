<script setup lang="ts">
    const text = ref('FooBar UI');
    const label = ref('');
    const color = ref<'primary' | 'secondary' | 'neutral'>('primary');
    const slim = ref(true);
    const outline = ref(true);
    const icon = ref(false);
    const bare = ref(false);
    const stateColor = ref(false);

    const COLORS = ['primary', 'secondary', 'neutral'].map((value) => ({ value, label: value }));
    const TABLE_HTML = '<table><tr><th>Name</th><th>Points</th></tr><tr><td>Ana</td><td>12</td></tr></table>';

    // #region API

        // A text that arrives after a while, as from the server
        const loadInvite = async () => {
            await wait(1.5);
            return 'https://example.com/invite/4821';
        };

        // A text that never arrives
        const loadNothing = async (): Promise<string> => {
            await wait(0.6);
            throw new Error('The example never arrives');
        };

        const documentedProps = [
            { property: 'text', description: 'The text, or a function that gives it at the click (also later: a promise).', type: 'string | () => string | Promise<string>', default: '', required: false },
            { property: 'html', description: 'The same text formatted, for Word or an e-mail; other programs get the text.', type: 'string | () => string | Promise<string>', default: '', required: false },
            { property: 'image', description: 'The address of an image to copy instead of a text.', type: 'string', default: '', required: false },
            { property: 'secret', description: 'A password or a token: the dialog for Ctrl+C shows dots.', type: 'boolean', default: false, required: false },
            { property: 'label', description: 'Copy by default; the tooltip of an icon-only button.', type: 'string', default: '', required: false },
            { property: 'copiedLabel', description: 'Copied by default.', type: 'string', default: '', required: false },
            { property: 'tip', description: 'Tooltip (icon-only: the label).', type: 'string', default: '', required: false },
            { property: 'icon', description: 'Only the icon, in a square button.', type: 'boolean', default: false, required: false },
            { property: 'bare', description: 'Only the icon, without a button around it.', type: 'boolean', default: false, required: false },
            { property: 'color', description: 'As on ButtonsButton.', type: 'ButtonColor', default: 'primary', required: false },
            { property: 'stateColor', description: 'Green once copied, red when it did not work.', type: 'boolean', default: false, required: false },
            { property: 'outline', description: 'Outline button style.', type: 'boolean', default: false, required: false },
            { property: 'slim', description: 'Compact size.', type: 'boolean', default: false, required: false },
            { property: 'disabled', description: 'Also disabled while there is nothing to copy.', type: 'boolean', default: false, required: false },
        ];

        const documentedEvents = [
            { method: 'copied', description: 'It was copied; the text is empty for an image.', parameters: [
                { name: 'text', type: 'string', description: 'The copied text.', required: true, default: '' },
            ], returns: 'void' },
            { method: 'failed', description: 'It was not copied.', parameters: [
                { name: 'result', type: 'CopyResult', description: 'status is empty, blocked or failed (then with its error).', required: true, default: '' },
            ], returns: 'void' },
        ];

        const code = `<ButtonsCopyButton slim outline :text="inviteLink"/>
<ButtonsCopyButton icon slim outline :text="inviteLink" label="Copy the link"/>
<span>{{ course.id }} <ButtonsCopyButton bare :text="course.id" label="Copy the id"/></span>`;

        const sourcesCode = `<ButtonsCopyButton :text="() => JSON.stringify(settings, null, 2)"/>
<ButtonsCopyButton :text="() => $fetch('/api/invite')"/>
<ButtonsCopyButton :text="plainTable" :html="tableHtml"/>
<ButtonsCopyButton image="/logo.svg"/>`;

        const ownCode = `const { copy, copied } = useCopy();

<MenuRow @click="copy(link)">{{ copied ? 'Copied' : 'Copy the link' }}</MenuRow>`;

        const pageSections = [
            { id: 'overview', title: 'Overview' },
            { id: 'basic-usage', title: 'Basic Usage' },
            { id: 'live-example', title: 'Live Example' },
            { id: 'sources', title: 'What It Copies' },
            { id: 'own-button', title: 'Own Button' },
            { id: 'props', title: 'Props' },
            { id: 'events', title: 'Events' },
        ];

    // #endregion
</script>

<template>
    <div class="flex gap-4">
        <DocsArticle title="ButtonsCopyButton">
            <template #header>
                <b>ButtonsCopyButton</b> copies a text or an image and says so on itself, with no popup. From a menu or a command, where no button stays on
                the screen, use <NuxtLink to="/components/helpers/copytext" class="underline">copyText</NuxtLink>.
            </template>

            <DocsArticleSection id="basic-usage" title="Basic Usage">
                <template #description>
                    With a label, as only an icon, or <b>bare</b> next to a value.
                </template>
                <DocsCodeExample eyebrow="Example" title="Basic usage" language="vue">{{ code }}</DocsCodeExample>
                <div id="copy-basic" class="flex flex-wrap items-center gap-4">
                    <ButtonsCopyButton slim outline text="https://example.com/invite/4821"/>
                    <ButtonsCopyButton icon slim outline text="https://example.com/invite/4821" label="Copy the link"/>
                    <span class="flex items-center gap-2 font-mono text-sm">course-4821 <ButtonsCopyButton bare text="course-4821" label="Copy the id"/></span>
                </div>
            </DocsArticleSection>

            <DocsArticleSection id="live-example" title="Live Example">
                <div class="grid grid-cols-1 @3xl/article:grid-cols-2 gap-4">
                    <DocsPanel icon="tabler:adjustments-horizontal" eyebrow="Playground" title="Controls" body-class="p-4">
                        <div class="flex flex-col gap-2">
                            <InputsText v-model="text" slim label="Text" name="copyButtonText"/>
                            <InputsText v-model="label" slim label="Label" name="copyButtonLabel" placeholder="Copy"/>
                            <InputsHelpersInputWrapper slim label="Color">
                                <template #input><ButtonsTabs v-model="color" :tabs="COLORS" slim/></template>
                            </InputsHelpersInputWrapper>
                            <div class="grid grid-cols-2 gap-2">
                                <InputsCheckBox v-model="slim" toggle slim name="copyButtonSlim" label="slim"/>
                                <InputsCheckBox v-model="outline" toggle slim name="copyButtonOutline" label="outline"/>
                                <InputsCheckBox v-model="icon" toggle slim name="copyButtonIcon" label="icon"/>
                                <InputsCheckBox v-model="bare" toggle slim name="copyButtonBare" label="bare"/>
                                <InputsCheckBox v-model="stateColor" toggle slim name="copyButtonStateColor" label="stateColor"/>
                            </div>
                        </div>
                    </DocsPanel>
                    <DocsPanel icon="tabler:test-pipe" eyebrow="Preview" title="Rendered Component" body-class="flex-col-center gap-3 grow p-4">
                        <ButtonsCopyButton :text="text" :label="label" :color="color" :slim="slim" :outline="outline" :icon="icon" :bare="bare" :state-color="stateColor"/>
                    </DocsPanel>
                </div>
            </DocsArticleSection>

            <DocsArticleSection id="sources" title="What It Copies">
                <template #description>
                    A function is called at the click, so a large text is not prepared in advance. It can also give a promise: the icon turns while the text is
                    arriving. Give the function itself instead of awaiting the text first, as Safari only allows copying right at the click.
                </template>
                <DocsCodeExample eyebrow="Example" title="Sources" language="vue">{{ sourcesCode }}</DocsCodeExample>
                <div id="copy-sources" class="flex flex-wrap items-center gap-2">
                    <ButtonsCopyButton slim outline :text="loadInvite" label="Arrives later"/>
                    <ButtonsCopyButton slim outline :text="'Name\tPoints\nAna\t12'" :html="TABLE_HTML" label="A table"/>
                    <ButtonsCopyButton slim outline image="/favicon.ico" label="An image"/>
                    <ButtonsCopyButton slim outline state-color :text="loadNothing" label="Never arrives"/>
                </div>
            </DocsArticleSection>

            <DocsArticleSection id="own-button" title="Own Button">
                <template #description>
                    <b>useCopy</b> is the same without the button: <b>copy</b> and <b>copyImage</b>, and <b>state</b> (idle, busy, copied or failed), <b>copied</b> and
                    <b>failed</b>, which last 1.5 s.
                </template>
                <DocsCodeExample eyebrow="Example" title="useCopy" language="vue">{{ ownCode }}</DocsCodeExample>
            </DocsArticleSection>

            <DocsArticleSection id="props" title="Props">
                <DocsPropsTable :rows="documentedProps"/>
            </DocsArticleSection>

            <DocsArticleSection id="events" title="Events">
                <DocsMethodsTable :rows="documentedEvents"/>
            </DocsArticleSection>
        </DocsArticle>

        <DocsOnThisPage :sections="pageSections"/>
    </div>
</template>
