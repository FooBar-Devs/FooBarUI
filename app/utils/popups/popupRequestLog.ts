// The last requests to the backend, for the popup details of admins: a popup shows the request its error came from (or
// the newest one just before it) and the others of the seconds before it

// how many requests are kept, and how far back a popup looks
const REQUEST_LOG_SIZE = 30;
export const POPUP_REQUEST_WINDOW_MS = 10_000;
const POPUP_REQUESTS_SHOWN = 5;

export type PopupRequestLog = {
    entries: T_PopupRequest[];      // newest first
    start: (method: string, url: string, body: unknown) => T_PopupRequest;
    finish: (entry: T_PopupRequest, status: number | null, response?: unknown) => void;
};

// A log that keeps the newest requests
export function createPopupRequestLog(now: () => number = Date.now): PopupRequestLog {
    const entries: T_PopupRequest[] = [];
    return {
        entries,
        start(method, url, body) {
            const entry: T_PopupRequest = { method: method.toUpperCase(), url: popupSafeUrl(url), status: null, durationMs: 0, at: now(),
                ...(body !== undefined && body !== null ? { body: popupRequestBody(body) } : {}) };
            entries.unshift(entry);
            if (entries.length > REQUEST_LOG_SIZE) entries.length = REQUEST_LOG_SIZE;
            return entry;
        },
        finish(entry, status, response) {
            entry.status = status;
            entry.durationMs = Math.max(0, now() - entry.at);
            if (response !== undefined) entry.response = popupSafeValue(response);
        },
    };
}

// The requests a popup shows: those of the last seconds (newest first), and the one it is about: the failed request of
// its error (same address), else the newest
export function popupRequestsFor(log: PopupRequestLog, at: number, error?: NonNullable<T_PopupDetails['error']>): Pick<T_PopupDetails, 'request' | 'requests'> {
    const recent = log.entries.filter((entry) => at - entry.at <= POPUP_REQUEST_WINDOW_MS && entry.at <= at).slice(0, POPUP_REQUESTS_SHOWN);
    if (!recent.length) return {};
    const matching = error?.url ? recent.find((entry) => entry.url === error.url && (!error.method || entry.method === error.method)) : undefined;
    const request = matching ?? recent[0]!;
    // copies: a request still running is finished later, and the popup keeps what it saw
    return { request: { ...request }, requests: recent.map((entry) => ({ ...entry })) };
}
