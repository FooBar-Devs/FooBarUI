// The checks of the Popups page (DocsPopupChecks): each one runs the real functions of usePopups and throws when
// something is not as documented. runPopupChecks puts back the history, the details setting and the storage.

export type PopupCheck = { group: string; name: string; run: () => Promise<void> | void };
export type PopupCheckResult = { ok: boolean; error: string };

const MISSING_URL = '/docs-missing-endpoint?token=TAJNA';
const SAVE_WAIT = 700;      // ms: longer than the delay with which the history is saved
const STICKY = { duration: 0 };

// A storage in memory, so the checks never touch the real sessionStorage
function createMemoryStorage(): Storage {
    const values = new Map<string, string>();
    return {
        get length() { return values.size; },
        clear: () => values.clear(),
        getItem: (key) => values.get(key) ?? null,
        key: (index) => [...values.keys()][index] ?? null,
        removeItem: (key) => { values.delete(key); },
        setItem: (key, value) => { values.set(key, value); },
    };
}

const sleep = (ms: number) => new Promise<void>((resolve) => { setTimeout(resolve, ms); });

// Throws with the message when the condition does not hold
function expectThat(condition: unknown, message: string): asserts condition {
    if (!condition) throw new Error(message);
}

// Throws when the two values differ (compared as JSON)
function expectEqual(actual: unknown, expected: unknown, what: string) {
    const [a, b] = [JSON.stringify(actual), JSON.stringify(expected)];
    expectThat(a === b, `${what}: expected ${b}, got ${a}`);
}

const isVisible = (id: number) => popups.some((popup) => popup.id === id);
const info = (message: string): T_Message => ({ type: 'info', message });

// The popup of an id, from the history
function popupOf(id: number): PopupItem {
    const popup = popupHistory.find((entry) => entry.id === id);
    expectThat(popup, `popup ${id} is not in the history`);
    return popup;
}

// The element of a live popup, found by its text
async function elementOf(text: string): Promise<HTMLElement> {
    await nextTick();
    const element = [...document.querySelectorAll<HTMLElement>('.popup-item')].find((item) => item.textContent?.includes(text));
    expectThat(element, `"${text}" is not on screen`);
    return element;
}

// A button of a live popup, by its label
function buttonOf(element: HTMLElement, label: string): HTMLButtonElement {
    const button = [...element.querySelectorAll('button')].find((item) => item.textContent?.trim() === label);
    expectThat(button, `there is no "${label}" button`);
    return button;
}

export const popupChecks: PopupCheck[] = [
    // BASICS
    { group: 'Basics', name: 'pushPopup shows a popup, returns its id and adds it to the history', run: () => {
        const id = pushPopup(info('Provjera'));
        expectThat(isVisible(id), 'the popup is not visible');
        expectEqual(popupHistory[0]?.id, id, 'newest in the history');
    } },
    { group: 'Basics', name: 'Errors are announced as alert, the others as status', run: async () => {
        for (const type of ['success', 'error', 'warning', 'info'] as const) {
            pushPopup({ type, message: `Vrsta ${type}` }, STICKY);
            const role = (await elementOf(`Vrsta ${type}`)).querySelector('[role]')?.getAttribute('role');
            expectEqual(role, type === 'error' ? 'alert' : 'status', `role of ${type}`);
        }
    } },
    { group: 'Basics', name: '[text] is highlighted and HTML stays text', run: async () => {
        expectEqual(parsePopupMessage('Tema [Ocean] je spremljena').map((part) => part.highlight), [false, true, false], 'parts');
        pushPopup(info('Znakovi [<img src=x>]'), STICKY);
        expectThat(!(await elementOf('<img src=x>')).querySelector('img'), 'the message was parsed as HTML');
    } },
    { group: 'Basics', name: 'getMessage resolves constants and dynamic messages', run: () => {
        expectEqual(getMessage(info('a')), info('a'), 'constant');
        expectEqual(getMessage((name: string) => info(`[${name}]`), 'b'), info('[b]'), 'dynamic');
    } },
    { group: 'Basics', name: `At most ${MAX_VISIBLE_POPUPS} are visible; the oldest is closed`, run: () => {
        const ids = Array.from({ length: MAX_VISIBLE_POPUPS + 1 }, (_, index) => pushPopup(info(`Obavijest ${index + 1}`), STICKY));
        expectEqual(popups.length, MAX_VISIBLE_POPUPS, 'visible popups');
        expectThat(!isVisible(ids[0]!), 'the oldest popup is still visible');
    } },

    // DURATION
    { group: 'Duration', name: 'popupDuration: 3 to 10 s by length, errors 1.5× longer', run: () => {
        expectEqual(popupDuration('a', 'info'), 3000, 'short');
        expectEqual(popupDuration('a'.repeat(500), 'info'), 10000, 'long');
        expectEqual(popupDuration('a', 'error'), 4500, 'error');
    } },
    { group: 'Duration', name: 'duration closes the popup, 0 keeps it', run: async () => {
        const short = pushPopup(info('Kratko'), { duration: 100 });
        const sticky = pushPopup(info('Ostaje'), STICKY);
        await sleep(250);
        expectThat(!isVisible(short), 'the short popup is still visible');
        expectThat(isVisible(sticky), 'the persistent popup closed');
    } },
    { group: 'Duration', name: 'pausePopups holds the timers and the time-left bar, resumePopups lets them go on', run: async () => {
        const id = pushPopup(info('Pauza'), { duration: 150 });
        const bar = (await elementOf('Pauza')).querySelector('.popup-progress');
        expectThat(bar, 'there is no time-left bar');
        pausePopups();
        await nextTick();
        expectEqual(getComputedStyle(bar).animationPlayState, 'paused', 'bar');
        await sleep(300);
        expectThat(isVisible(id), 'the popup closed while paused');
        resumePopups();
        await nextTick();
        expectEqual(getComputedStyle(bar).animationPlayState, 'running', 'bar after resuming');
        await sleep(300);
        expectThat(!isVisible(id), 'the popup did not close after resuming');
    } },

    // CLOSING
    { group: 'Closing', name: 'dismissPopup closes one, clearPopups all; the history keeps them', run: () => {
        const ids = [1, 2, 3].map((index) => pushPopup(info(`Za zatvaranje ${index}`), STICKY));
        dismissPopup(ids[1]!);
        expectEqual(ids.map(isVisible), [true, false, true], 'visible');
        clearPopups();
        expectEqual(popups.length, 0, 'visible after clearPopups');
        ids.forEach(popupOf);
    } },

    // OPTIONS
    { group: 'Options', name: 'action: the button runs it and closes the popup', run: async () => {
        let runs = 0;
        const id = pushPopup(info('S gumbom'), { ...STICKY, action: { label: 'Pokreni', run: () => { runs++; } } });
        buttonOf(await elementOf('S gumbom'), 'Pokreni').click();
        expectEqual([runs, isVisible(id)], [1, false], '[runs, visible]');
    } },
    { group: 'Options', name: 'unlock: resets a ref or a store\'s updating after unlockDelay', run: async () => {
        const busy = ref(true);
        const store = { updating: true };
        pushPopup(info('Otključavanje'), { unlock: busy, unlockDelay: 100 });
        pushPopup(info('Otključavanje storea'), { unlock: store });
        expectThat(busy.value, 'unlocked too early');
        await sleep(200);
        expectEqual([busy.value, store.updating], [false, false], 'locks');
    } },
    { group: 'Options', name: 'log: writes the location and the message to the console', run: () => {
        const original = console.error;
        const logged: unknown[][] = [];
        console.error = (...args: unknown[]) => { logged.push(args); };
        try {
            pushPopup({ type: 'error', message: 'Zapis' }, { log: { location: 'docs - check', message: 'razlog' } });
        } finally {
            console.error = original;
        }
        expectEqual(logged[0], ['docs - check', 'razlog'], 'console.error');
    } },

    // UNDO
    { group: 'Undo', name: 'Undo, then Redo, then Undo again', run: async () => {
        const steps: string[] = [];
        const id = pushPopup(info('Promjena'), { ...STICKY, undo: { run: () => { steps.push('undo'); }, redo: () => { steps.push('redo'); } } });
        for (const kind of ['redo', 'undo', 'redo']) {
            expectThat(await undoPopup(steps.length ? popupHistory[0]!.id : id), 'the undo did not run');
            expectEqual(popupHistory[0]!.undoKind, kind, 'next button');
        }
        expectEqual(steps, ['undo', 'redo', 'undo'], 'steps');
        expectEqual(popupUndoState(popupOf(id)).reason, 'done', 'state of the first popup');
    } },
    { group: 'Undo', name: 'subjects: a newer change turns off the older undo, also its button', run: async () => {
        const undo = { run: () => {} };
        const older = pushPopup(info('Starija promjena'), { ...STICKY, subjects: ['check:a'], undo });
        const other = pushPopup(info('Drugi objekt'), { ...STICKY, subjects: ['check:b'], undo });
        const label = translate('popups.undo.undo');
        const button = buttonOf(await elementOf('Starija promjena'), label);
        expectThat(!button.disabled, 'the button is disabled too early');
        pushPopup(info('Novija promjena'), { ...STICKY, subjects: ['check:a'] });
        await nextTick();
        expectEqual([popupUndoState(popupOf(older)).reason, popupUndoState(popupOf(other)).can], ['stale', true], 'states');
        expectThat(button.disabled, 'the button of the older popup is still enabled');
        expectEqual(await undoPopup(older), false, 'undoPopup of the older popup');
    } },
    { group: 'Undo', name: 'A failed undo says why and can be tried again', run: async () => {
        let fails = true;
        const id = pushPopup(info('Nesigurna promjena'), { ...STICKY, undo: { run: () => { if (fails) throw new Error('nema veze'); } } });
        const original = console.error;
        console.error = () => {};
        try {
            expectEqual(await undoPopup(id), false, 'first try');
        } finally {
            console.error = original;
        }
        expectThat(popupHistory[0]!.type === 'error' && popupHistory[0]!.message.includes('nema veze'), 'no popup with the reason');
        fails = false;
        expectEqual(await undoPopup(id), true, 'second try');
    } },
    { group: 'Undo', name: 'While an undo runs the others wait (busy)', run: async () => {
        const slow = pushPopup(info('Sporo'), { ...STICKY, undo: { run: () => sleep(150) } });
        const other = pushPopup(info('Čeka'), { ...STICKY, undo: { run: () => {} } });
        const running = undoPopup(slow);
        expectEqual([popupUndoBusy.value, popupUndoState(popupOf(other)).reason], [true, 'busy'], 'while running');
        await running;
        expectEqual([popupUndoBusy.value, popupUndoState(popupOf(other)).can], [false, true], 'after it');
    } },

    // DETAILS
    { group: 'Details', name: 'Only with popupDetailsEnabled', run: () => {
        popupDetailsEnabled.value = false;
        expectThat(!popupOf(pushPopup(info('Bez detalja'))).details, 'details while turned off');
        popupDetailsEnabled.value = true;
        expectThat(popupOf(pushPopup(info('S detaljima'))).details, 'no details while turned on');
    } },
    { group: 'Details', name: 'The error, the data and your own details are in, secrets are masked', run: () => {
        popupDetailsEnabled.value = true;
        const error = Object.assign(new Error(`[PUT] "${MISSING_URL}": 409`), { request: MISSING_URL, options: { method: 'put' }, status: 409, data: { detail: 'Ime je zauzeto' } });
        const id = pushPopup({ type: 'error', message: 'Nije spremljeno' }, {
            log: { location: '', message: '', error, data: { name: 'Ocean', password: 'TAJNA' } },
            details: { context: { role: 'admin' } },
        });
        const { details } = popupOf(id);
        expectEqual([details?.error?.method, details?.error?.status, details?.error?.response], ['PUT', 409, { detail: 'Ime je zauzeto' }], 'error');
        expectEqual(details?.data, { name: 'Ocean', password: POPUP_SECRET_MASK }, 'data');
        expectEqual(details?.context, { role: 'admin' }, 'context');
        expectThat(!JSON.stringify(details).includes('TAJNA'), 'a secret is readable');
    } },
    { group: 'Details', name: 'The requests just before the popup are in, without their secrets', run: async () => {
        popupDetailsEnabled.value = true;
        await fetch(MISSING_URL).catch(() => undefined);
        const { details } = popupOf(pushPopup(info('Nakon zahtjeva')));
        expectThat(details?.requests?.some((request) => request.url.includes('docs-missing-endpoint')), 'the request is missing');
        expectThat(!JSON.stringify(details).includes('TAJNA'), 'a secret is readable');
    } },
    { group: 'Details', name: 'popupSafeText masks key=value, JSON and Bearer, and keeps the rest', run: () => {
        expectEqual(popupSafeText('/a?token=x1&page=2'), `/a?token=${POPUP_SECRET_MASK}&page=2`, 'address');
        expectEqual(popupSafeText('{"password":"x1","name":"Ocean"}'), `{"password":"${POPUP_SECRET_MASK}","name":"Ocean"}`, 'JSON');
        expectEqual(popupSafeText('Bearer abc.def'), `Bearer ${POPUP_SECRET_MASK}`, 'Bearer');
    } },

    // HISTORY
    { group: 'History', name: 'Keeps the last 200', run: () => {
        for (let index = 0; index < 205; index++) pushPopup(info(`Povijest ${index}`));
        expectEqual(popupHistory.length, 200, 'history');
        expectEqual(popupHistory[0]!.message, 'Povijest 204', 'newest');
    } },
    { group: 'History', name: 'keepPopupHistory reads it back after a reload, without the undos', run: async () => {
        const storage = createMemoryStorage();
        clearPopupHistory();
        keepPopupHistory(storage);
        pushPopup(info('Prije osvježavanja'), { subjects: ['check:c'], undo: { run: () => {} } });
        await sleep(SAVE_WAIT);
        popupHistory.splice(0);     // what a reload does
        keepPopupHistory(storage);
        expectEqual(popupHistory.map((popup) => popup.message), ['Prije osvježavanja'], 'read back');
        expectEqual(popupUndoState(popupHistory[0]!), { can: false, reason: 'restored' }, 'its undo');
    } },
    { group: 'History', name: 'clearPopupHistory empties it, saving goes on', run: async () => {
        const storage = createMemoryStorage();
        keepPopupHistory(storage);
        pushPopup(info('Prije brisanja'));
        await sleep(SAVE_WAIT);
        clearPopupHistory();
        expectEqual([popupHistory.length, storage.length], [0, 0], '[history, saved]');
        pushPopup(info('Nakon brisanja'));
        await sleep(SAVE_WAIT);
        expectEqual(storage.length, 1, 'saved again');
    } },
    { group: 'History', name: 'forgetPopupHistory empties everything and stops saving', run: async () => {
        const storage = createMemoryStorage();
        keepPopupHistory(storage);
        pushPopup(info('Prije odjave'), STICKY);
        await sleep(SAVE_WAIT);
        forgetPopupHistory();
        expectEqual([popups.length, popupHistory.length, storage.length], [0, 0, 0], '[visible, history, saved]');
        pushPopup(info('Sljedeći korisnik'));
        await sleep(SAVE_WAIT);
        expectEqual(storage.length, 0, 'saved after forgetting');
    } },
];

// Runs every check in order and reports each result; kept: the page keeps the history in sessionStorage
export async function runPopupChecks(kept: boolean, report: (index: number, result: PopupCheckResult) => void) {
    const history = [...popupHistory];
    const detailsEnabled = popupDetailsEnabled.value;
    try {
        for (const [index, check] of popupChecks.entries()) {
            // each check starts clean and saves only into memory
            keepPopupHistory(createMemoryStorage());
            clearPopups();
            resumePopups();
            popupDetailsEnabled.value = false;
            try {
                await check.run();
                report(index, { ok: true, error: '' });
            } catch (error) {
                report(index, { ok: false, error: error instanceof Error ? error.message : String(error) });
            }
        }
    } finally {
        forgetPopupHistory();
        popupHistory.push(...history);
        popupDetailsEnabled.value = detailsEnabled;
        if (kept) keepPopupHistory(sessionStorage);
    }
}
