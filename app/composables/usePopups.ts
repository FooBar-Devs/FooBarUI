// App popups (toasts): short feedback after an action, shown bottom-left by AppPopups.
// Exports are global (auto-imported): pushPopup, dismissPopup, clearPopups, popups, popupHistory, ...
//
//     pushPopup({ type: 'success', message: 'Tema [Ocean] je spremljena!' });
//     pushPopup(getMessage(THEME_MSGS.THEME__ERROR), { unlock: updating, unlockDelay: 1000, log: { location, message } });
//
// [text] in a message is highlighted. Messages are rendered as text, never as HTML, so user data in them is safe; a text
// that may hold brackets itself goes through escapePopupText first.
//
// Admins (popupDetailsEnabled, set by the app) get details with each popup: where it came from, its error (request,
// status, the backend's answer, stack), the requests just before it and the app's context (setPopupDetailsSource). A
// popup can carry an undo (and its redo): a button on it, and later in the debugger's messages. It works while the
// popup's subjects (the objects it changed, e.g. 'course:c1') have not been changed by a newer popup since.
//
//     pushPopup(getMessage(TAG_MSGS.TAG_DELETE__SUCCESS(name)), { subjects: [`tag:${id}`], undo: { run: restore, redo: remove } });

// #region TYPES & SETTINGS

    export type PopupPart = { text: string; highlight: boolean };

    export type PopupItem = {
        id: number;
        type: T_PopupTypes;
        message: string;        // as pushed, with [highlights]
        parts: PopupPart[];     // message split into plain and highlighted text
        duration: number;       // ms on screen, 0 = until dismissed
        createdAt: number;
        action?: PopupAction;   // an extra button
        details?: T_PopupDetails;       // for admins (popupDetailsEnabled)
        undo?: T_PopupUndo;             // its undo (and redo)
        undoKind?: 'undo' | 'redo';     // what its undo button does: undo the change, or (after an undo) do it again
        subjects?: string[];            // the objects it changed
        undone?: boolean;               // its undo ran
        change?: string;                // the change it undoes or redoes (an undo's popup: the first popup's message)
        restored?: boolean;             // read back from sessionStorage: its undo is gone with the page
    };

    // whether a popup's undo can run now, or why not
    export type PopupUndoState = { can: boolean; reason: '' | 'none' | 'done' | 'stale' | 'restored' | 'busy' };

    // a button in the popup, e.g. undo; the popup closes when it is clicked
    export type PopupAction = { label: string; run: () => void };

    export type PushPopupOptions = {
        duration?: number;                              // ms on screen; 0 = until dismissed; default from the message length
        unlock?: Ref<boolean> | { updating: boolean };  // set to false after unlockDelay (e.g. a store's updating lock)
        unlockDelay?: number;                           // ms before unlocking (default 0)
        action?: PopupAction;                           // a button next to the message
        log?: T_ErrorDetails;                           // logged with console.error (location, message); error and data go into the details
        undo?: T_PopupUndo;                             // an undo button (and, in the debugger, later)
        undoKind?: 'undo' | 'redo';                     // the button undoes (default) or does the change again
        subjects?: string[];                            // the objects the change touched (an older undo of them stops working)
        details?: Partial<T_PopupDetails>;              // more details for admins
        change?: string;                                // the change an undo's popup is about (its message names it)
    };

    export const MAX_VISIBLE_POPUPS = 5;    // older popups are dismissed when more arrive
    const HISTORY_SIZE = 200;               // kept for the debugger
    const STORAGE_KEY = 'popupHistory';     // sessionStorage: the history survives a reload of the tab (without its undos)
    const SAVE_DELAY = 500;                 // ms: quick popups are saved together

// #endregion

// #region STATE

    // visible popups, oldest first
    export const popups = reactive<PopupItem[]>([]);

    // the last HISTORY_SIZE popups, newest first (debugger)
    export const popupHistory = reactive<PopupItem[]>([]);

    // popups come with details (the app turns it on for admins)
    export const popupDetailsEnabled = ref(false);

    // the auto-dismiss timers are paused (the time-left bars stop with them)
    export const popupsPaused = ref(false);

    // an undo is running
    export const popupUndoBusy = ref(false);

    let nextId = 1;
    // the app's part of the details (page, role, the requests before the popup)
    let detailsSource: ((item: { type: T_PopupTypes; message: string; error?: unknown }) => Partial<T_PopupDetails>) | null = null;
    // the newest popup that changed each subject (reactive: the undo button of an older popup turns off right away)
    const subjectChanges = shallowReactive(new Map<string, number>());
    let historyStorage: Storage | null = null;
    let saveTimer: ReturnType<typeof setTimeout> | null = null;

    // auto-dismiss timers; paused while the pointer or focus is on the popups
    const timers = new Map<number, { handle: ReturnType<typeof setTimeout> | null; remaining: number; startedAt: number }>();

// #endregion

// #region HELPERS

    // stand in for the brackets of an escaped text (private use characters, which no text has)
    const ESCAPED_OPEN = '\uE000';
    const ESCAPED_CLOSE = '\uE001';

    // A text that may hold [ and ] itself (something the user typed or copied), safe inside a [highlight]
    export const escapePopupText = (text: string): string => text.replaceAll('[', ESCAPED_OPEN).replaceAll(']', ESCAPED_CLOSE);

    // The brackets of an escaped text as they were, e.g. to print a raw message
    export const unescapePopupText = (text: string): string => text.replaceAll(ESCAPED_OPEN, '[').replaceAll(ESCAPED_CLOSE, ']');

    // 'Tema [Ocean] je spremljena' ⇒ [{ Tema }, { Ocean, highlight }, { je spremljena }]
    export function parsePopupMessage(message: string): PopupPart[] {
        return message.split(/\[(.+?)\]/g)
            .map((text, index) => ({ text: unescapePopupText(text), highlight: index % 2 === 1 }))
            .filter((part) => part.text);
    }

    // about 50 ms per character, between 3 and 10 s; errors stay 1.5× longer
    export function popupDuration(message: string, type: T_PopupTypes) {
        const base = Math.max(3000, Math.min(1000 + message.length * 50, 10000));
        return type === 'error' ? Math.round(base * 1.5) : base;
    }

    function startTimer(id: number, ms: number) {
        const timer = { handle: null as ReturnType<typeof setTimeout> | null, remaining: ms, startedAt: Date.now() };
        if (!popupsPaused.value) timer.handle = setTimeout(() => dismissPopup(id), ms);
        timers.set(id, timer);
    }

    function stopTimer(id: number) {
        const timer = timers.get(id);
        if (timer?.handle) clearTimeout(timer.handle);
        timers.delete(id);
    }

    // The details of a popup: where, its error, what it worked with, and the app's part (or none for non-admins)
    function detailsOf(popup: T_Message, options: PushPopupOptions): T_PopupDetails | undefined {
        if (!popupDetailsEnabled.value) return undefined;
        const error = options.log?.error;
        const fromApp = detailsSource?.({ type: popup.type, message: popup.message, error }) ?? {};
        const details: T_PopupDetails = {
            ...fromApp,
            ...(options.log?.location ? { location: popupSafeText(options.log.location.replace(/[\s:-]+$/, '')) } : {}),
            ...(error !== undefined ? { error: popupErrorDetails(error) } : options.log?.message ? { error: { name: 'Error', message: String(popupSafeValue(options.log.message)) } } : {}),
            ...(options.log?.data !== undefined ? { data: popupSafeValue(options.log.data) } : {}),
            ...(options.details ? popupSafeValue(options.details) as T_PopupDetails : {}),
        };
        if (!details.error?.stack) details.stack = popupCallerStack();
        return details;
    }

    // Why an undo failed, in a line: the backend's detail, else the error's message
    function undoErrorText(error: unknown): string {
        const e = error as { data?: { detail?: unknown }; message?: unknown } | null;
        if (typeof e?.data?.detail === 'string' && e.data.detail) return e.data.detail;
        return typeof e?.message === 'string' && e.message ? e.message : translate('popups.undo.retry');
    }

    // Saves the history for this tab soon (a full storage drops the older half)
    function scheduleSave() {
        if (!historyStorage || saveTimer) return;
        saveTimer = setTimeout(() => {
            saveTimer = null;
            const kept = popupHistory.map(({ id, type, message, createdAt, details, undone, subjects }) => ({ id, type, message, createdAt, details, undone, subjects }));
            for (let count = kept.length; count > 0; count = Math.floor(count / 2)) {
                try {
                    historyStorage?.setItem(STORAGE_KEY, JSON.stringify(kept.slice(0, count)));
                    return;
                } catch {
                    // too large for the storage: keep fewer
                }
            }
        }, SAVE_DELAY);
    }

// #endregion

// #region API

    // shows a popup; returns its id (for dismissPopup)
    export function pushPopup(popup: T_Message, options: PushPopupOptions = {}): number {
        if (options.log?.location) console.error(options.log.location, options.log.message);

        const details = detailsOf(popup, options);
        const item: PopupItem = reactive({
            id: nextId++,
            type: popup.type,
            message: popup.message,
            parts: parsePopupMessage(popup.message),
            duration: options.duration ?? popupDuration(popup.message, popup.type),
            createdAt: Date.now(),
            action: options.action,
            // plain data and functions: not watched deep
            ...(details ? { details: markRaw(details) } : {}),
            ...(options.undo ? { undo: markRaw(options.undo), undoKind: options.undoKind ?? 'undo' } : {}),
            ...(options.subjects?.length ? { subjects: options.subjects } : {}),
            ...(options.change ? { change: options.change } : {}),
        }) as PopupItem;
        options.subjects?.forEach((subject) => subjectChanges.set(subject, item.id));

        popups.push(item);
        popupHistory.unshift(item);
        if (popupHistory.length > HISTORY_SIZE) popupHistory.length = HISTORY_SIZE;
        scheduleSave();
        while (popups.length > MAX_VISIBLE_POPUPS) dismissPopup(popups[0]!.id);

        if (item.duration > 0) startTimer(item.id, item.duration);

        const { unlock } = options;
        if (unlock) setTimeout(() => {
            if ('updating' in unlock) unlock.updating = false;
            else unlock.value = false;
        }, options.unlockDelay ?? 0);

        return item.id;
    }

    export function dismissPopup(id: number) {
        stopTimer(id);
        const index = popups.findIndex((popup) => popup.id === id);
        if (index !== -1) popups.splice(index, 1);
    }

    // empties the debugger's message history
    export function clearPopupHistory() {
        popupHistory.splice(0);
        historyStorage?.removeItem(STORAGE_KEY);
    }

    // Forgets the popups and stops keeping their history (sign-out, or details no longer allowed): the next user of
    // this tab can read nothing of it, and their popups are not saved until keepPopupHistory is called again
    export function forgetPopupHistory() {
        if (saveTimer) clearTimeout(saveTimer);
        saveTimer = null;
        clearPopups();
        clearPopupHistory();
        historyStorage = null;
    }

    // Lets the app add its part to every popup's details (page, role, the requests just before it)
    export function setPopupDetailsSource(source: typeof detailsSource) {
        detailsSource = source;
    }

    // Reads the history of this tab back (after a reload: details, no undos) and keeps saving it there
    export function keepPopupHistory(storage: Storage) {
        historyStorage = storage;
        if (popupHistory.length) return;
        try {
            const saved = JSON.parse(storage.getItem(STORAGE_KEY) ?? '[]') as Pick<PopupItem, 'id' | 'type' | 'message' | 'createdAt' | 'details' | 'undone' | 'subjects'>[];
            if (!Array.isArray(saved)) return;
            popupHistory.push(...saved.map((entry) => reactive({
                ...entry, parts: parsePopupMessage(entry.message), duration: 0, restored: true,
                ...(entry.details ? { details: markRaw(entry.details) } : {}),
            }) as PopupItem));
            nextId = Math.max(nextId, ...saved.map((entry) => entry.id + 1));
        } catch {
            storage.removeItem(STORAGE_KEY);
        }
    }

    // Whether a popup's undo can run now: it has one, it has not run, the page was not reloaded since, and nothing newer
    // changed its subjects
    export function popupUndoState(popup: PopupItem): PopupUndoState {
        if (popup.restored) return { can: false, reason: popup.undo || popup.subjects ? 'restored' : 'none' };
        if (!popup.undo) return { can: false, reason: 'none' };
        if (popup.undone) return { can: false, reason: 'done' };
        if (popup.subjects?.some((subject) => subjectChanges.get(subject) !== popup.id)) return { can: false, reason: 'stale' };
        if (popupUndoBusy.value) return { can: false, reason: 'busy' };
        return { can: true, reason: '' };
    }

    // Runs a popup's undo (or redo); a popup says it is done, with a button to go back again when the change has both ways
    export async function undoPopup(id: number): Promise<boolean> {
        const popup = popupHistory.find((entry) => entry.id === id);
        if (!popup?.undo || !popupUndoState(popup).can) return false;
        const { run, redo } = popup.undo;
        popupUndoBusy.value = true;
        try {
            await run();
            popup.undone = true;
            dismissPopup(id);
            const redone = popup.undoKind === 'redo';
            const change = popup.change ?? popup.message;
            pushPopup({ type: 'info', message: translate(redone ? 'popups.undo.redone' : 'popups.undo.done', { message: change }) }, {
                subjects: popup.subjects,
                change,
                ...(redo ? { undo: { run: redo, redo: run }, undoKind: redone ? 'undo' : 'redo' } : {}),
            });
            return true;
        } catch (error) {
            pushPopup({ type: 'error', message: translate('popups.undo.failed', { detail: undoErrorText(error) }) },
                { log: { location: 'undoPopup()', message: String(error), error } });
            return false;
        } finally {
            popupUndoBusy.value = false;
        }
    }

    export function clearPopups() {
        timers.forEach((_, id) => stopTimer(id));
        popups.splice(0);
    }

    // pause / resume every auto-dismiss timer (AppPopups: pointer or focus on the popups, time to read)
    export function pausePopups() {
        if (popupsPaused.value) return;
        popupsPaused.value = true;
        const now = Date.now();
        timers.forEach((timer) => {
            if (timer.handle) clearTimeout(timer.handle);
            timer.handle = null;
            timer.remaining = Math.max(0, timer.remaining - (now - timer.startedAt));
        });
    }

    export function resumePopups() {
        if (!popupsPaused.value) return;
        popupsPaused.value = false;
        const now = Date.now();
        timers.forEach((timer, id) => {
            timer.startedAt = now;
            timer.handle = setTimeout(() => dismissPopup(id), timer.remaining);
        });
    }

// #endregion
