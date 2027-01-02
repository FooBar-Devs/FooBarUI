// @version 1.0.0 (copyText, see utils/componentVersions.ts)
// Copying to the clipboard. Exports are global (auto-imported).
//
//     await copyText(user.name);                              // popup: Kopirano: [Ana Anić] (a long text is shortened)
//     await copyText(user.email, { label: 'E-mail' });        // popup: Kopirano: [E-mail]
//     await copyText(token, { secret: true });                // the text is never shown, nor kept in the popup history
//     await copyText(() => $fetch<string>('/api/invite'));    // a text that is still arriving
//     await copyText(table, { html: tableHtml });             // formatted in Word or an e-mail, plain elsewhere
//     await copyImage(src);
//
// A button that says so on itself: ButtonsCopyButton (or useCopy for an own button). When the browser allows none of the
// ways to copy, a dialog shows the selected text for Ctrl+C.

// #region TYPES

    // a text, or one that is still arriving. Give the function or the promise itself instead of awaiting it first: Safari
    // only allows copying right at the click
    export type CopySource = string | Promise<string> | (() => string | Promise<string>);

    // copied; empty: there was nothing to copy; blocked: the browser did not allow it; failed: the text or image did not arrive
    export type CopyStatus = 'copied' | 'empty' | 'blocked' | 'failed';

    export type CopyResult = { status: CopyStatus; text: string; error?: unknown };

    export type CopyOptions = {
        html?: CopySource;      // the same text formatted (HTML), for editors that take it; the others get the plain text
        label?: string;         // what the text is ("E-mail"): shown instead of the text
        secret?: boolean;       // a password or a token: the text is never shown
        manual?: boolean;       // the dialog for Ctrl+C when the browser allows nothing else (default true)
    };

    export type CopyTextOptions = CopyOptions & {
        message?: string;       // the whole popup message, with [highlights]
    };

// #endregion

// #region HELPERS

    // characters of a copied text shown in the popup
    const PREVIEW_LENGTH = 40;

    // Starts a source right away; a function that throws is a promise that failed
    function startSource(source: CopySource): string | Promise<string> {
        if (typeof source !== 'function') return source;
        try {
            return source();
        } catch (error) {
            return Promise.reject(error);
        }
    }

    // The beginning of a text in one line
    function copyPreview(text: string): string {
        const line = Array.from(text.trimStart().slice(0, PREVIEW_LENGTH * 10).replace(/\s+/g, ' ').trimEnd());
        return line.length > PREVIEW_LENGTH ? `${line.slice(0, PREVIEW_LENGTH).join('').trimEnd()}…` : line.join('');
    }

    // The older way, for pages without HTTPS and browsers that refuse the newer one. The selection moves for a moment, the
    // focus does not
    function copyWithCommand(text: string, html?: string): boolean {
        const selection = document.getSelection();
        if (!selection) return false;
        const ranges = Array.from({ length: selection.rangeCount }, (_, index) => selection.getRangeAt(index));
        let written = false;

        // Writes the text itself, so it does not depend on what the page has selected
        const onCopy = (event: ClipboardEvent) => {
            event.preventDefault();
            event.stopImmediatePropagation();
            event.clipboardData?.setData('text/plain', text);
            if (html) event.clipboardData?.setData('text/html', html);
            written = !!event.clipboardData;
        };

        // something must be selected for the command to run; inside an open dialog, as the page behind it can be inert
        const holder = document.createElement('span');
        holder.textContent = '.';
        holder.setAttribute('aria-hidden', 'true');
        holder.style.cssText = 'position: fixed; top: 0; left: 0; opacity: 0; pointer-events: none; user-select: text; -webkit-user-select: text;';
        (document.activeElement?.closest('dialog, [role="dialog"], [role="alertdialog"]') ?? document.body).append(holder);

        document.addEventListener('copy', onCopy, true);
        try {
            selection.removeAllRanges();
            const range = document.createRange();
            range.selectNodeContents(holder);
            selection.addRange(range);
            return document.execCommand('copy') && written;
        } catch {
            return false;
        } finally {
            document.removeEventListener('copy', onCopy, true);
            holder.remove();
            selection.removeAllRanges();
            ranges.forEach((range) => selection.addRange(range));
        }
    }

    // Shows the text selected in a dialog, to copy with the keyboard; true once it was copied
    async function copyByHand(text: string, options: CopyOptions, html?: string): Promise<boolean> {
        const { default: component } = await import('../components/buttons/copy-button/CopyButtonManual.vue');
        for (;;) {
            const answer = await formDialog<{ copied: boolean }>({
                title: translate('ui.copy.manualTitle'),
                message: translate('ui.copy.manualMessage'),
                confirmText: translate('ui.copy.manualRetry'),
                icon: 'tabler:copy',
                size: 'md',
                fields: [{ name: 'copied', kind: 'component', component, label: options.label, defaultValue: false, props: { text, html, secret: options.secret } }],
            });
            if (!answer) return false;
            if (answer.copied) return true;
            // a new click: a browser that only refused a late copy allows it now
            if ((await writeClipboard(text, html)).status === 'copied') return true;
        }
    }

// #endregion

// #region API

    // Copies without saying anything, and tells how it went
    export async function writeClipboard(source: CopySource, htmlSource?: CopySource): Promise<CopyResult & { html?: string }> {
        const started = startSource(source);
        const startedHtml = htmlSource === undefined ? undefined : startSource(htmlSource);
        if (started === '') return { status: 'empty', text: '' };

        const text = Promise.resolve(started);
        const html = Promise.resolve(startedHtml);
        // their errors are read below; until then they are not unhandled
        text.catch(() => {});
        html.catch(() => {});

        // the browser gets the promises right at the click and waits for them itself
        let written = false;
        if (typeof started !== 'string' || startedHtml !== undefined) {
            try {
                const blobOf = async (value: Promise<string | undefined>, type: string) => {
                    const content = await value;
                    if (!content) throw new Error('Nothing to copy');   // keeps what is in the clipboard
                    return new Blob([content], { type });
                };
                const parts: Record<string, Promise<Blob>> = { 'text/plain': blobOf(text, 'text/plain') };
                if (startedHtml !== undefined) parts['text/html'] = blobOf(html, 'text/html');
                Object.values(parts).forEach((part) => part.catch(() => {}));
                await navigator.clipboard.write([new ClipboardItem(parts)]);
                written = true;
            } catch {
                // not supported, not allowed, or a source failed: found out below
            }
        }

        let plain = typeof started === 'string' ? started : '';
        let formatted: string | undefined;
        try {
            if (typeof started !== 'string') plain = await text;
            if (startedHtml !== undefined) formatted = typeof startedHtml === 'string' ? startedHtml : await html;
        } catch (error) {
            return { status: 'failed', text: '', error };
        }
        if (!plain) return { status: 'empty', text: '' };
        if (written) return { status: 'copied', text: plain, html: formatted };

        // the formatted text goes first through the command, as writeText would lose it
        if (formatted && copyWithCommand(plain, formatted)) return { status: 'copied', text: plain, html: formatted };
        // without HTTPS there is no navigator.clipboard, and the command has to run before anything is awaited
        if (navigator.clipboard) {
            try {
                await navigator.clipboard.writeText(plain);
                return { status: 'copied', text: plain, html: formatted };
            } catch {
                // not allowed: the command may still be
            }
        }
        return { status: copyWithCommand(plain) ? 'copied' : 'blocked', text: plain, html: formatted };
    }

    // Copies without a popup (the button says it itself); the dialog for Ctrl+C is the last way
    export async function copyQuietly(source: CopySource, options: CopyOptions = {}): Promise<CopyResult> {
        const { html, ...result } = await writeClipboard(source, options.html);
        if (result.status !== 'blocked' || options.manual === false) return result;
        return { ...result, status: await copyByHand(result.text, options, html) ? 'copied' : 'blocked' };
    }

    // Copies a text (a name, an id, an email from a context menu) and says so in a popup
    export async function copyText(source: CopySource, options: CopyTextOptions = {}): Promise<boolean> {
        const { status, text, error } = await copyQuietly(source, options);
        if (status === 'copied') {
            const shown = options.label || (options.secret ? '' : copyPreview(text));
            pushPopup(options.message ? { type: popupType.success, message: options.message } : getMessage(CLIPBOARD_MSGS.COPY__SUCCESS(shown)));
        } else if (status === 'empty') {
            pushPopup(getMessage(CLIPBOARD_MSGS.COPY__EMPTY));
        } else if (status === 'failed') {
            pushPopup(getMessage(CLIPBOARD_MSGS.COPY__FAILED), { log: { location: 'copyText()', message: String(error), error } });
        } else if (options.manual === false) {
            // with the dialog, the person closed it themselves
            pushPopup(getMessage(CLIPBOARD_MSGS.COPY__ERROR));
        }
        return status === 'copied';
    }

    // Copies an image (as PNG, the format every program takes) without a popup
    export async function writeImageClipboard(src: string): Promise<CopyResult> {
        if (!src) return { status: 'empty', text: '' };
        const png = imageAsPng(src);
        png.catch(() => {});
        try {
            await navigator.clipboard.write([new ClipboardItem({ 'image/png': png })]);
            return { status: 'copied', text: '' };
        } catch (blocked) {
            // the image's own error, when it has one, says more
            return png.then(
                (): CopyResult => ({ status: 'blocked', text: '', error: blocked }),
                (error): CopyResult => ({ status: 'failed', text: '', error }),
            );
        }
    }

    // Copies an image and says so in a popup; label: what it is ("Logo")
    export async function copyImage(src: string, options: { label?: string; message?: string } = {}): Promise<boolean> {
        const { status, error } = await writeImageClipboard(src);
        if (status === 'copied') {
            pushPopup(options.message ? { type: popupType.success, message: options.message } : getMessage(CLIPBOARD_MSGS.IMAGE__SUCCESS(options.label ?? '')));
        } else if (status === 'empty') {
            pushPopup(getMessage(CLIPBOARD_MSGS.COPY__EMPTY));
        } else if (status === 'failed') {
            pushPopup(getMessage(CLIPBOARD_MSGS.IMAGE__FAILED), { log: { location: 'copyImage()', message: String(error), error } });
        } else {
            pushPopup(getMessage(CLIPBOARD_MSGS.COPY__ERROR));
        }
        return status === 'copied';
    }

// #endregion
