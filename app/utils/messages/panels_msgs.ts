export const PANELS_MSGS = {
    LAYOUT_IMPORT__ERROR: {
        type: popupType.error,
        get message() { return translate('messages.panels.importError'); },
    },
} satisfies Record<string, T_MessageType>;
