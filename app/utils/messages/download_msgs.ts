export const DOWNLOAD_MSGS = {
    DOWNLOAD__SUCCESS: (name: string) => ({
        type: popupType.success,
        message: translate('messages.download.saved', { name }),
    }),
    DOWNLOAD__ERROR: {
        type: popupType.error,
        get message() { return translate('messages.download.failed'); },
    },
    NO_ANSWER__ERROR: {
        type: popupType.error,
        get message() { return translate('messages.download.noAnswer'); },
    },
    NOT_ALLOWED__ERROR: {
        type: popupType.error,
        get message() { return translate('messages.download.notAllowed'); },
    },
    NOT_FOUND__ERROR: {
        type: popupType.error,
        get message() { return translate('messages.download.notFound'); },
    },
    SERVER__ERROR: {
        type: popupType.error,
        get message() { return translate('messages.download.server'); },
    },
} satisfies Record<string, T_MessageType>;
