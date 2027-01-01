// Copies a text (a name, an id, an email from a context menu) and says so in a popup
export async function copyText(text: string): Promise<boolean> {
    try {
        await navigator.clipboard.writeText(text);
        pushPopup(getMessage(CLIPBOARD_MSGS.COPY__SUCCESS(text)));
        return true;
    } catch {
        pushPopup(getMessage(CLIPBOARD_MSGS.COPY__ERROR));
        return false;
    }
}
