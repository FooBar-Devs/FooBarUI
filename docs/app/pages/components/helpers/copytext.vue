<script setup lang="ts">
    const text = ref('A longer text with [brackets], which the popup shortens to its beginning');

    const TABLE_HTML = '<table><tr><th>Name</th><th>Points</th></tr><tr><td>Ana</td><td>12</td></tr></table>';

    // A text that arrives after a while, as from the server
    const loadInvite = async () => {
        await wait(1);
        return 'https://example.com/invite/4821';
    };

    // #region API

        const documentedFunctions = [
            { method: 'copyText(source, options?)', description: 'Copies a text and shows a popup; true when it was copied.', parameters: [
                { name: 'source', type: 'string | Promise<string> | () => string | Promise<string>', description: 'The text, or one that is still arriving.', required: true, default: '' },
                { name: 'label', type: 'string', description: 'What the text is, shown instead of it: E-mail.', required: false, default: '' },
                { name: 'secret', type: 'boolean', description: 'A password or a token: the text is never shown.', required: false, default: 'false' },
                { name: 'html', type: 'same as source', description: 'The same text formatted, for editors that take it.', required: false, default: '' },
                { name: 'message', type: 'string', description: 'The whole popup message, with [highlights].', required: false, default: '' },
                { name: 'manual', type: 'boolean', description: 'The dialog for Ctrl+C when the browser allows nothing else.', required: false, default: 'true' },
            ], returns: 'Promise<boolean>' },
            { method: 'copyImage(src, options?)', description: 'Copies an image as PNG (also SVG, JPEG and WebP) and shows a popup.', parameters: [
                { name: 'src', type: 'string', description: 'The address of the image. From another site only if that site allows it (CORS).', required: true, default: '' },
                { name: 'label', type: 'string', description: 'What the image is.', required: false, default: '' },
                { name: 'message', type: 'string', description: 'The whole popup message, with [highlights].', required: false, default: '' },
            ], returns: 'Promise<boolean>' },
            { method: 'copyQuietly(source, options?)', description: 'As copyText without a popup; tells how it went: copied, empty, blocked or failed.', parameters: [
                { name: 'source', type: 'string | Promise<string> | () => string | Promise<string>', description: 'The text, or one that is still arriving.', required: true, default: '' },
                { name: 'options', type: 'CopyOptions', description: 'label, secret, html and manual, as above.', required: false, default: '' },
            ], returns: 'Promise<CopyResult>' },
        ];

        const code = `await copyText(user.name);                        // Copied: [Ana Anić]
await copyText(user.email, { label: 'E-mail' });  // Copied: [E-mail]
await copyText(token, { secret: true });          // Copied`;

        const moreCode = `await copyText(() => $fetch<string>('/api/invite'), { label: 'Invite' });
await copyText(plainTable, { html: tableHtml, label: 'Table' });
await copyImage('/logo.svg', { label: 'Logo' });`;

        const pageSections = [
            { id: 'overview', title: 'Overview' },
            { id: 'basic-usage', title: 'Basic Usage' },
            { id: 'more', title: 'Later, Formatted, Images' },
            { id: 'not-allowed', title: 'When It Is Not Allowed' },
            { id: 'functions', title: 'Functions' },
        ];

    // #endregion
</script>

<template>
    <div class="flex gap-4">
        <DocsArticle title="copyText" :tag="false">
            <template #header>
                <b>copyText</b> copies a text and says so in a popup. It is for menus and commands; a button that stays on the screen can say it itself:
                <NuxtLink to="/components/buttons/copy" class="underline">ButtonsCopyButton</NuxtLink>.
            </template>

            <DocsArticleSection id="basic-usage" title="Basic Usage">
                <template #description>
                    The popup shows the beginning of the text, up to 40 characters in one line. Give a <b>label</b> to name the text instead. Use <b>secret</b> for
                    passwords and tokens: popups are kept in the debugger's history, and a secret must not be there.
                </template>
                <DocsCodeExample eyebrow="Example" title="Basic usage" language="typescript">{{ code }}</DocsCodeExample>
                <div class="flex flex-col gap-2 w-full max-w-xl">
                    <InputsText v-model="text" slim name="copyText" label="Text" :maxlength="200"/>
                    <div id="copytext-basic" class="flex flex-wrap gap-2">
                        <ButtonsButton slim @click="copyText(text)">Copy</ButtonsButton>
                        <ButtonsButton slim outline @click="copyText(text, { label: 'E-mail' })">With a label</ButtonsButton>
                        <ButtonsButton slim outline @click="copyText(text, { secret: true })">Secret</ButtonsButton>
                    </div>
                </div>
            </DocsArticleSection>

            <DocsArticleSection id="more" title="Later, Formatted, Images">
                <template #description>
                    Give the function that loads the text instead of awaiting it first: Safari only allows copying right at the click. With <b>html</b>, Word or an
                    e-mail gets the formatted text, and everything else the plain one.
                </template>
                <DocsCodeExample eyebrow="Example" title="More sources" language="typescript">{{ moreCode }}</DocsCodeExample>
                <div id="copytext-more" class="flex flex-wrap gap-2">
                    <ButtonsButton slim outline @click="copyText(loadInvite, { label: 'Invite' })">Arrives later</ButtonsButton>
                    <ButtonsButton slim outline @click="copyText('Name\tPoints\nAna\t12', { html: TABLE_HTML, label: 'Table' })">A table</ButtonsButton>
                    <ButtonsButton slim outline @click="copyImage('/favicon.ico', { label: 'Logo' })">An image</ButtonsButton>
                </div>
            </DocsArticleSection>

            <DocsArticleSection id="not-allowed" title="When It Is Not Allowed">
                <template #description>
                    A page without HTTPS has no clipboard access, so an older way of copying is tried next. If that is refused too, a dialog shows the text already
                    selected for Ctrl+C. <b>manual: false</b> shows only an error.
                </template>
                <ButtonsButton id="copytext-manual" slim outline class="w-fit" @click="copyText(text, { manual: false })">Copy without the dialog</ButtonsButton>
            </DocsArticleSection>

            <DocsArticleSection id="functions" title="Functions">
                <DocsMethodsTable :rows="documentedFunctions" title="Functions"/>
            </DocsArticleSection>
        </DocsArticle>

        <DocsOnThisPage :sections="pageSections"/>
    </div>
</template>
