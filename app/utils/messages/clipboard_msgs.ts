export const CLIPBOARD_MSGS = {
    // shown: the beginning of the text or its name; nothing for a secret
    COPY__SUCCESS: (shown: string) => ({
        type: popupType.success,
        message: shown ? translate('messages.clipboard.copied', { text: escapePopupText(shown) }) : translate('messages.clipboard.copiedOnly'),
    }),
    COPY__ERROR: {
        type: popupType.error,
        get message() { return translate('messages.clipboard.copyError'); },
    },
    COPY__EMPTY: {
        type: popupType.info,
        get message() { return translate('messages.clipboard.empty'); },
    },
    COPY__FAILED: {
        type: popupType.error,
        get message() { return translate('messages.clipboard.failed'); },
    },
    IMAGE__SUCCESS: (label: string) => ({
        type: popupType.success,
        message: label ? translate('messages.clipboard.copied', { text: escapePopupText(label) }) : translate('messages.clipboard.imageCopied'),
    }),
    IMAGE__FAILED: {
        type: popupType.error,
        get message() { return translate('messages.clipboard.imageFailed'); },
    },
} satisfies Record<string, T_MessageType>;
