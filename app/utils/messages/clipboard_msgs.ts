export const CLIPBOARD_MSGS = {
    COPY__SUCCESS: (text: string) => ({
        type: popupType.success,
        message: translate('messages.clipboard.copied', { text }),
    }),
    COPY__ERROR: {
        type: popupType.error,
        get message() { return translate('messages.clipboard.copyError'); },
    },
} satisfies Record<string, T_MessageType>;
