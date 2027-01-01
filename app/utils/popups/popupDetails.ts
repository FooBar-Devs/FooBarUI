// The details of a popup for admins (AppDebugger's messages, the short part on a popup): an error read into plain data
// (its request, the backend's answer, the stack), any value shortened and with its secrets masked, so it can be shown,
// kept in sessionStorage and copied without leaking a password or a token

// keys whose values are never shown (passwords, tokens, keys, cookies)
const SECRET_KEY = /pass(word)?|token|secret|authori[sz]ation|api[-_]?key|cookie|credential/i;
export const POPUP_SECRET_MASK = '••••••';
// longest text kept (longer ones end with …[+n]); a data URL keeps only its start
export const POPUP_TEXT_MAX = 2000;
const DATA_URL_KEEP = 64;
// deepest nesting and most entries kept in a list or an object
const DEPTH_MAX = 6;
const ENTRIES_MAX = 50;

// secrets written into a text: key=value (an address's query, a form), "key": "value" (JSON) and a Bearer token
const SECRET_PAIR = /(^|[^\w.-])([\w.-]+)=([^&#\s"',;)]*)/g;
const SECRET_JSON = /"([\w.-]+)"(\s*:\s*)"((?:[^"\\]|\\.)*)"/g;
const SECRET_BEARER = /\b(Bearer\s+)[\w.~+/=-]+/gi;

// A text with its secrets masked (an error's message, like [PUT] "/api/a?token=…": 500, keeps its address)
export function popupSafeText(text: string): string {
    return text
        .replace(SECRET_PAIR, (whole, lead: string, key: string) => SECRET_KEY.test(safeDecode(key)) ? `${lead}${key}=${POPUP_SECRET_MASK}` : whole)
        .replace(SECRET_JSON, (whole, key: string, colon: string) => SECRET_KEY.test(key) ? `"${key}"${colon}"${POPUP_SECRET_MASK}"` : whole)
        .replace(SECRET_BEARER, `$1${POPUP_SECRET_MASK}`);
}

// A key as written in an address, decoded (a broken escape stays as it is)
function safeDecode(key: string): string {
    try {
        return decodeURIComponent(key);
    } catch {
        return key;
    }
}

// A text no longer than the limit (the cut says how much is left out), with its secrets masked
function shortText(value: string, limit = POPUP_TEXT_MAX): string {
    const text = popupSafeText(value);
    if (text.startsWith('data:') && text.length > DATA_URL_KEEP) return `${text.slice(0, DATA_URL_KEEP)}…[+${text.length - DATA_URL_KEEP}]`;
    return text.length > limit ? `${text.slice(0, limit)}…[+${text.length - limit}]` : text;
}

// A value as plain, shown data: texts shortened, secrets masked, deep or long parts cut, no functions or cycles
export function popupSafeValue(value: unknown, depth = 0, seen = new WeakSet<object>()): unknown {
    if (value === null || value === undefined) return value;
    if (typeof value === 'string') return shortText(value);
    if (typeof value === 'number' || typeof value === 'boolean') return value;
    if (typeof value === 'bigint') return String(value);
    if (typeof value === 'function' || typeof value === 'symbol') return undefined;
    if (value instanceof Date) return value.toISOString();
    if (typeof FormData !== 'undefined' && value instanceof FormData) {
        return popupSafeValue(Object.fromEntries([...value.entries()].map(([key, entry]) => [key, typeof entry === 'string' ? entry : `[file ${entry.name}]`])), depth, seen);
    }
    if (typeof Blob !== 'undefined' && value instanceof Blob) return `[${value.type || 'blob'}, ${value.size} B]`;
    if (typeof value !== 'object') return String(value);
    if (seen.has(value)) return '[circular]';
    if (depth >= DEPTH_MAX) return Array.isArray(value) ? `[${value.length} items]` : '[…]';
    seen.add(value);
    if (Array.isArray(value)) {
        const items = value.slice(0, ENTRIES_MAX).map((item) => popupSafeValue(item, depth + 1, seen));
        return value.length > ENTRIES_MAX ? [...items, `…[+${value.length - ENTRIES_MAX}]`] : items;
    }
    const entries = Object.entries(value as Record<string, unknown>);
    const kept = entries.slice(0, ENTRIES_MAX).map(([key, entry]) => [key, SECRET_KEY.test(key) ? POPUP_SECRET_MASK : popupSafeValue(entry, depth + 1, seen)]);
    if (entries.length > ENTRIES_MAX) kept.push(['…', `+${entries.length - ENTRIES_MAX}`]);
    return Object.fromEntries(kept.filter(([, entry]) => entry !== undefined));
}

// A request body as sent (JSON text is read back into data, so its fields can be masked and browsed)
export function popupRequestBody(body: unknown): unknown {
    if (typeof body !== 'string') return popupSafeValue(body);
    try {
        return popupSafeValue(JSON.parse(body));
    } catch {
        return shortText(body);
    }
}

// The address without secrets in its query (?token=…)
export function popupSafeUrl(url: string): string {
    return url.replace(/([?&])([^=&#]+)=([^&#]*)/g, (whole, lead: string, key: string) => SECRET_KEY.test(safeDecode(key)) ? `${lead}${key}=${POPUP_SECRET_MASK}` : whole);
}

// An error as plain details: its name and message, and for a failed request ($fetch) its method, address, status and
// the backend's answer
export function popupErrorDetails(error: unknown): NonNullable<T_PopupDetails['error']> | undefined {
    if (error === null || error === undefined) return undefined;
    if (typeof error !== 'object') return { name: typeof error, message: shortText(String(error)) };
    const e = error as {
        name?: unknown; message?: unknown; stack?: unknown; status?: unknown; statusCode?: unknown; data?: unknown;
        request?: unknown; options?: { method?: unknown }; response?: { status?: unknown; url?: unknown };
    };
    const request = e.request;
    const url = typeof request === 'string' ? request : request && typeof request === 'object' && 'url' in request ? String((request as { url: unknown }).url) : undefined;
    const status = [e.status, e.statusCode, e.response?.status].find((value): value is number => typeof value === 'number');
    return {
        name: typeof e.name === 'string' ? e.name : 'Error',
        message: shortText(typeof e.message === 'string' ? e.message : String(error)),
        ...(status !== undefined ? { status } : {}),
        ...(typeof e.options?.method === 'string' ? { method: e.options.method.toUpperCase() } : url ? { method: 'GET' } : {}),
        ...(url ? { url: popupSafeUrl(url) } : {}),
        ...(e.data !== undefined ? { response: popupSafeValue(e.data) } : {}),
        ...(typeof e.stack === 'string' ? { stack: shortText(e.stack, POPUP_TEXT_MAX * 2) } : {}),
    };
}

// The stack of the code that pushed the popup, without the popup's own frames
export function popupCallerStack(): string | undefined {
    const stack = new Error().stack;
    if (!stack) return undefined;
    const lines = stack.split('\n').slice(1).filter((line) => !/usePopups|popupDetails|popupCallerStack/.test(line));
    return shortText(lines.map((line) => line.trim()).join('\n'), POPUP_TEXT_MAX * 2);
}

// The short lines the popup itself shows an admin: where, the request and its status, the backend's answer
export function popupDetailLines(details: T_PopupDetails): { label: string; value: string }[] {
    const lines: { label: string; value: string }[] = [];
    if (details.location) lines.push({ label: 'where', value: details.location });
    const error = details.error;
    const request = details.request;
    const method = error?.method ?? request?.method;
    const url = error?.url ?? request?.url;
    const status = error?.status ?? request?.status ?? undefined;
    if (method || url) lines.push({ label: 'request', value: [method, url, status !== undefined && status !== null ? `⇒ ${status}` : ''].filter(Boolean).join(' ') });
    const answer = error?.response ?? request?.response;
    if (answer !== undefined) lines.push({ label: 'answer', value: shortText(typeof answer === 'string' ? answer : JSON.stringify(answer), 300) });
    if (error && error.message && !answer) lines.push({ label: 'error', value: `${error.name}: ${shortText(error.message, 300)}` });
    if (request?.durationMs !== undefined && (method || url)) lines.push({ label: 'time', value: `${request.durationMs} ms` });
    return lines;
}
