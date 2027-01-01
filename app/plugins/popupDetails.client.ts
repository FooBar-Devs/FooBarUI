// Popup details (usePopups) in development: each popup gets the page, language and the requests just before it, and
// the popup history of the tab is kept in sessionStorage, so the debugger still shows it after a reload (its undos go
// with the page). An app with signed-in users turns the details on for its admins instead (popupDetailsEnabled) and
// forgets the history when one signs out (forgetPopupHistory), see CLAUDE.app.md.
// It wraps window.fetch, which $fetch calls for each request: $fetch itself is imported before plugins run.
export default defineNuxtPlugin((nuxtApp) => {
    // a preview frame (the visual image editor's): the main window keeps the details
    if (window.parent !== window) return;

    const log = createPopupRequestLog();
    const route = useRoute();
    const i18n = nuxtApp.$i18n as { locale: Ref<string> };

    // The method, address and body of a request, however fetch was called
    function requestOf(input: RequestInfo | URL, init?: RequestInit): { method: string; url: string; body: unknown } {
        const url = input instanceof Request ? input.url : String(input);
        const method = init?.method ?? (input instanceof Request ? input.method : 'GET');
        return { method, url, body: init?.body };
    }

    // What a failed request answered (JSON or text), read from a copy so the caller still gets the body
    async function answerOf(response: Response): Promise<unknown> {
        try {
            const text = await response.clone().text();
            try {
                return JSON.parse(text);
            } catch {
                return text;
            }
        } catch {
            return undefined;
        }
    }

    const originalFetch = window.fetch.bind(window);
    window.fetch = async (input, init) => {
        if (!popupDetailsEnabled.value) return originalFetch(input, init);
        const request = requestOf(input, init);
        const entry = log.start(request.method, request.url, request.body);
        try {
            const response = await originalFetch(input, init);
            log.finish(entry, response.status, response.ok ? undefined : await answerOf(response));
            return response;
        } catch (error) {
            log.finish(entry, null, String(error));
            throw error;
        }
    };

    setPopupDetailsSource(({ error }) => {
        const at = Date.now();
        return {
            ...popupRequestsFor(log, at, popupErrorDetails(error)),
            context: {
                time: new Date(at).toISOString(),
                page: route.fullPath,
                pageName: typeof route.name === 'string' ? route.name : undefined,
                language: i18n.locale.value,
                online: navigator.onLine,
                window: `${window.innerWidth}×${window.innerHeight}`,
            },
        };
    });

    if (!import.meta.dev) return;
    popupDetailsEnabled.value = true;
    keepPopupHistory(sessionStorage);
});
