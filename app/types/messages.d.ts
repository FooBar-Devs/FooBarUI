// Popup messages and logged errors
declare global {
    type T_LogMessage = {
        [key: string]: any;
        count?: number;
    };
    type T_ErrorDetails = {
        location: string;
        message: string;
        error?: unknown;    // the error itself: its request, response and stack go into the popup's details
        data?: unknown;     // what the action worked with (the sent fields…), shown to admins in the details
    };

    type T_MessageType = T_Message | T_DynamicMessage;

    type T_DynamicMessage = (...args: any[]) => T_Message;

    type T_Message = {
        type: T_PopupTypes;
        message: string;
    };

    type T_PopupTypes = "success" | "error" | "warning" | "info";

    // one request to the backend as the popup details show it (bodies shortened, secrets masked)
    type T_PopupRequest = {
        method: string;
        url: string;
        status: number | null;      // null: no answer (network error, cancelled)
        durationMs: number;
        at: number;                 // when it started (ms)
        body?: unknown;             // what was sent
        response?: unknown;         // what came back (failed requests)
    };

    // what an admin sees about a popup (the debugger's messages; a short part on the popup itself)
    type T_PopupDetails = {
        location?: string;          // where it was pushed (store - action)
        error?: {
            name: string;
            message: string;
            status?: number;
            method?: string;
            url?: string;
            response?: unknown;     // the backend's answer (detail…)
            stack?: string;
        };
        request?: T_PopupRequest;    // the request the error came from, or the newest one before the popup
        requests?: T_PopupRequest[]; // the requests of the last seconds before it, newest first
        context?: Record<string, unknown>; // page, language, role, time… (filled in by the app)
        data?: unknown;
        stack?: string;             // where pushPopup was called (when there is no error of its own)
    };

    // an undo on a popup (and later in the debugger's messages): run undoes, redo does it again
    type T_PopupUndo = {
        run: () => unknown | Promise<unknown>;
        redo?: () => unknown | Promise<unknown>;
    };
}

export {}
export {
	T_LogMessage,
	T_Message,
	T_ErrorDetails,
	T_DynamicMessage,
	T_MessageType,
	T_PopupTypes,
};
