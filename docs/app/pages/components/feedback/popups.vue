<script setup lang="ts">
    // #region DEMO STATE

        const types = ['success', 'error', 'warning', 'info'] as const;
        const typeColor = { success: 'confirm', error: 'error', warning: 'warning', info: 'primary' } as const;
        // playground: each type as an icon-only tab with the popup's icon, in its colour (the name is the tooltip and accessible name)
        const typeIcon = { success: 'tabler:circle-check', error: 'tabler:alert-circle', warning: 'tabler:alert-triangle', info: 'tabler:info-circle' } as const;
        const typeTabs = types.map((value) => ({ value, label: '', icon: typeIcon[value], tip: value, color: typeColor[value] }));
        const typeExample: Record<T_PopupTypes, string> = {
            success: 'Tema [Ocean] je spremljena!',
            error: 'Greška pri učitavanju teme!',
            warning: 'Tema s nazivom [Ocean] već postoji!',
            info: 'Nova verzija [0.12.0] je dostupna.',
        };

        // locking a store
        const busy = ref(false);
        function saveSlowly() {
            busy.value = true;
            pushPopup({ type: 'success', message: 'Spremljeno, gumb se otključava za [1,5 s].' }, { unlock: busy, unlockDelay: 1500 });
        }

        // managing popups
        const stickyId = ref<number | null>(null);

        // more than MAX_VISIBLE_POPUPS at once
        const pushMany = () => {
            for (let index = 1; index <= 7; index++) pushPopup({ type: 'info', message: `Obavijest [${index}]` });
        };

        // action button: delete the last item, Undo puts it back
        const undoItems = ref(['Alfa', 'Beta', 'Gama']);
        const removeUndoItem = () => {
            const removed = undoItems.value.pop();
            if (!removed) return;
            pushPopup({ type: 'info', message: `Obrisano [${removed}]` }, {
                action: { label: 'Poništi', run: () => undoItems.value.push(removed) },
            });
        };
        // undo and redo: rename the last item; the popup's undo names it back while nothing newer renamed it
        const undoNames = ref(['Alfa', 'Beta']);
        let renames = 0;
        function renameLast() {
            const index = undoNames.value.length - 1;
            const before = undoNames.value[index]!;
            const after = `${before.split(' ')[0]} ${++renames}`;
            undoNames.value[index] = after;
            pushPopup({ type: 'success', message: `Preimenovano u [${after}]` }, {
                subjects: [`name:${index}`],
                undo: { run: () => { undoNames.value[index] = before; }, redo: () => { undoNames.value[index] = after; } },
            });
        }

        // every rename popup with its undo state (also the undone and redone ones)
        const renamePopups = computed(() => popupHistory.filter((popup) => popup.subjects?.some((subject) => subject.startsWith('name:'))).slice(0, 5));
        const undoStateText = (popup: PopupItem) => popupUndoState(popup).reason || 'can';

        // an undo that fails the first time, and a slow one (the other undos wait)
        function pushFailingUndo() {
            let tries = 0;
            pushPopup({ type: 'success', message: 'Obrisano [Beta]; prvo poništavanje ne uspije.' }, {
                duration: 0,
                undo: { run: () => { if (!tries++) throw new Error('poslužitelj nije dostupan'); } },
            });
        }
        function pushSlowUndo() {
            pushPopup({ type: 'success', message: 'Poništavanje traje [3 s].' }, { duration: 0, undo: { run: () => wait(3) } });
        }

        // details: on or off on this page (in development they are on; put back when leaving)
        const detailsBefore = popupDetailsEnabled.value;
        const detailsOn = computed({ get: () => popupDetailsEnabled.value, set: (on: boolean) => { popupDetailsEnabled.value = on; } });

        // details: a code error and details of your own
        function failCode() {
            try {
                JSON.parse('{ neispravno');
            } catch (error) {
                pushPopup({ type: 'error', message: 'Datoteka [tema.json] nije ispravna.' }, { log: { location: 'docs - failCode()', message: String(error), error } });
            }
        }
        function pushOwnDetails() {
            pushPopup({ type: 'info', message: 'Uvezeno [12] tema.' }, {
                details: { location: 'docs - pushOwnDetails()', data: { imported: 12, skipped: ['Ocean'] }, context: { role: 'admin' } },
            });
        }

        // details: what popupSafeText masks
        const secretText = ref('[PUT] "/api/tags?token=abc123&page=2" {"password":"abc123"} Bearer abc.123');
        const safeText = computed(() => popupSafeText(secretText.value));

        // history: kept in sessionStorage (in development from the start), cleared, forgotten
        const historyKept = ref(import.meta.dev);
        const savedCount = ref(0);
        const readSaved = () => { savedCount.value = JSON.parse(sessionStorage.getItem('popupHistory') ?? '[]').length; };
        function keepHistory() {
            keepPopupHistory(sessionStorage);
            historyKept.value = true;
        }
        function forgetHistory() {
            forgetPopupHistory();
            historyKept.value = false;
        }
        const reloadPage = () => location.reload();
        let savedTimer: ReturnType<typeof setInterval> | undefined;
        onMounted(() => {
            readSaved();
            savedTimer = setInterval(readSaved, 500);
        });
        onBeforeUnmount(() => {
            clearInterval(savedTimer);
            resumePopups();
            popupDetailsEnabled.value = detailsBefore;
            if (import.meta.dev && !historyKept.value) keepPopupHistory(sessionStorage);
        });

        // details: a failed request, as an admin (or any developer) sees it
        async function failRequest() {
            try {
                await $fetch('/api/docs-fail?token=TAJNA', { method: 'POST', body: { name: 'Ocean', password: 'TAJNA' } });
                // a static host without the docs server may answer with the app's page: still an error to show
                throw new Error('Poslužitelj dokumentacije nije dostupan');
            } catch (error) {
                pushPopup({ type: 'error', message: 'Tema [Ocean] nije spremljena.' }, {
                    log: { location: 'docs - failRequest()', message: String(error), error, data: { name: 'Ocean', password: 'TAJNA' } },
                });
            }
        }

        function pushSticky() {
            stickyId.value = pushPopup({ type: 'info', message: 'Ova obavijest ostaje dok je ne zatvorite.' }, { duration: 0 });
        }
        function dismissSticky() {
            if (stickyId.value !== null) dismissPopup(stickyId.value);
            stickyId.value = null;
        }
        const recentHistory = computed(() => popupHistory.slice(0, 4));

        // playground
        const playType = ref<T_PopupTypes>('success');
        const playMessage = ref('Tema [Ocean] je spremljena!');
        const playDuration = ref(-1);
        const playAction = ref(false);
        const playUndo = ref(true);
        const playRedo = ref(true);
        const playSubject = ref('');
        const playLog = ref(false);
        const playDetails = ref(false);
        const playUnlock = ref(false);
        const playLocked = ref(false);
        const playCalls = ref<string[]>([]);    // what the popup's buttons ran, newest first
        const playRan = (name: string) => { playCalls.value = [name, ...playCalls.value].slice(0, 5); };

        // Pushes the popup with the chosen options
        function playPush() {
            const options: PushPopupOptions = {};
            if (playDuration.value >= 0) options.duration = playDuration.value;
            if (playAction.value) options.action = { label: 'Otvori', run: () => playRan('action') };
            if (playUndo.value) options.undo = { run: () => playRan('undo'), ...(playRedo.value ? { redo: () => playRan('redo') } : {}) };
            if (playSubject.value) options.subjects = [playSubject.value];
            if (playLog.value) options.log = { location: 'docs - playground', message: 'razlog', error: new Error('razlog') };
            if (playDetails.value) options.details = { data: { name: 'Ocean', password: 'TAJNA' } };
            if (playUnlock.value) {
                playLocked.value = true;
                options.unlock = playLocked;
                options.unlockDelay = 1500;
            }
            pushPopup({ type: playType.value, message: playMessage.value }, options);
        }

        // The same call as code
        const playCode = computed(() => {
            const options = [
                playDuration.value >= 0 && `duration: ${playDuration.value},`,
                playAction.value && "action: { label: 'Otvori', run: open },",
                playUndo.value && `undo: { run: restore${playRedo.value ? ', redo: change' : ''} },`,
                playSubject.value && `subjects: [${JSON.stringify(playSubject.value)}],`,
                playLog.value && "log: { location: 'docs - playground', message: String(error), error },",
                playDetails.value && "details: { data: { name: 'Ocean', password } },",
                playUnlock.value && 'unlock: updating, unlockDelay: 1500,',
            ].filter(Boolean);
            const call = `pushPopup({ type: '${playType.value}', message: ${JSON.stringify(playMessage.value)} }`;
            return options.length ? `${call}, {\n    ${options.join('\n    ')}\n});` : `${call});`;
        });

    // #endregion

    // #region API TABLES

        const documentedFunctions = [
            { method: 'pushPopup', description: 'Shows a popup and returns its id. The oldest popup is dismissed past MAX_VISIBLE_POPUPS (5).', parameters: [
                { name: 'popup', type: 'T_Message', description: '{ type, message }: usually getMessage(...) from app/utils/messages.', required: true, default: '' },
                { name: 'options', type: 'PushPopupOptions', description: 'duration, action, unlock, unlockDelay, log, undo, undoKind, subjects, details, change (see Options).', required: false, default: '{}' },
            ], returns: 'number' },
            { method: 'dismissPopup', description: 'Closes one popup (its timer is cancelled).', parameters: [
                { name: 'id', type: 'number', description: 'Id returned by pushPopup.', required: true, default: '' },
            ], returns: 'void' },
            { method: 'clearPopups', description: 'Closes every visible popup.', parameters: [], returns: 'void' },
            { method: 'undoPopup', description: 'Runs a popup\'s undo (the button on the popup and in the debugger call it): the popup closes and an info popup says so, with the redo on it. A failed undo pushes an error with the reason; it can be tried again.', parameters: [
                { name: 'id', type: 'number', description: 'Id returned by pushPopup.', required: true, default: '' },
            ], returns: 'Promise<boolean>' },
            { method: 'popupUndoState', description: 'Whether a popup\'s undo can run now, or why not: none, done, stale (a newer popup changed one of its subjects), restored (read back after a reload), busy.', parameters: [
                { name: 'popup', type: 'PopupItem', description: 'A popup of popupHistory.', required: true, default: '' },
            ], returns: 'PopupUndoState' },
            { method: 'setPopupDetailsSource', description: 'The app\'s part of every popup\'s details: the page, language, role and the requests just before it (plugins/popupDetails.client.ts).', parameters: [
                { name: 'source', type: '(popup) => Partial<T_PopupDetails>', description: 'Called for each popup while details are on.', required: true, default: '' },
            ], returns: 'void' },
            { method: 'keepPopupHistory', description: 'Keeps the history in this storage (sessionStorage: it survives a reload of the tab, without its undos) and reads it back.', parameters: [
                { name: 'storage', type: 'Storage', description: 'Usually sessionStorage.', required: true, default: '' },
            ], returns: 'void' },
            { method: 'forgetPopupHistory', description: 'Closes the popups, clears the history and its storage, and stops saving it: call it on sign-out, so the next user of the tab reads nothing of it.', parameters: [], returns: 'void' },
            { method: 'clearPopupHistory', description: 'Clears the history and its storage (saving goes on).', parameters: [], returns: 'void' },
            { method: 'popupSafeText', description: 'A text with its secrets masked: key=value, "key": "value" and Bearer tokens whose key looks like a password, token, key or cookie. Every text of the details goes through it.', parameters: [
                { name: 'text', type: 'string', description: 'An error message, a stack, a log message…', required: true, default: '' },
            ], returns: 'string' },
            { method: 'pausePopups', description: 'Pauses every auto-dismiss timer (AppPopups calls it on hover / focus).', parameters: [], returns: 'void' },
            { method: 'resumePopups', description: 'Resumes the timers with the time they had left.', parameters: [], returns: 'void' },
            { method: 'getMessage', description: 'Resolves a message constant; dynamic messages are functions called with the arguments.', parameters: [
                { name: 'messageType', type: 'T_Message | T_DynamicMessage', description: 'Constant from app/utils/messages.', required: true, default: '' },
                { name: '...args', type: 'any[]', description: 'Arguments of a dynamic message.', required: false, default: '' },
            ], returns: 'T_Message' },
            { method: 'parsePopupMessage', description: 'Splits a message into plain and [highlighted] parts (what AppPopupsItem renders).', parameters: [
                { name: 'message', type: 'string', description: 'Message with [highlights].', required: true, default: '' },
            ], returns: 'PopupPart[]' },
            { method: 'popupDuration', description: 'Default time on screen: ~50 ms per character, 3-10 s; errors 1.5× longer.', parameters: [
                { name: 'message', type: 'string', description: 'Message text.', required: true, default: '' },
                { name: 'type', type: 'T_PopupTypes', description: 'Popup type.', required: true, default: '' },
            ], returns: 'number' },
        ];

        const documentedOptions = [
            { property: 'duration', description: 'Time on screen in ms. 0 keeps the popup until it is dismissed.', type: 'number', default: 'popupDuration(message, type)', required: false },
            { property: 'action', description: 'A button next to the message, e.g. Undo: { label, run }. Clicking it runs run() and closes the popup. Not shown in the debugger\'s history.', type: 'PopupAction', default: 'undefined', required: false },
            { property: 'unlock', description: 'Set to false after unlockDelay: a Ref<boolean> or an object with updating (e.g. a store lock).', type: 'Ref<boolean> | { updating: boolean }', default: 'undefined', required: false },
            { property: 'unlockDelay', description: 'Delay before unlocking, in ms.', type: 'number', default: '0', required: false },
            { property: 'log', description: 'Also logs with console.error(location, message) when location is set. Its error (the request, the answer, the stack) and data (what the action worked with) go into the details.', type: 'T_ErrorDetails', default: 'undefined', required: false },
            { property: 'undo', description: 'An Undo button on the popup and later in the debugger\'s messages: { run, redo? }. After run, an info popup offers redo.', type: 'T_PopupUndo', default: 'undefined', required: false },
            { property: 'undoKind', description: 'The button undoes the change, or (after an undo) does it again.', type: "'undo' | 'redo'", default: "'undo'", required: false },
            { property: 'subjects', description: 'The objects the change touched (e.g. \'theme:ocean\'). An older undo of one of them stops working once a newer popup touched it.', type: 'string[]', default: 'undefined', required: false },
            { property: 'details', description: 'More details for admins (merged over the ones read from log).', type: 'Partial<T_PopupDetails>', default: 'undefined', required: false },
            { property: 'change', description: 'The change an undo\'s popup is about (its message names it).', type: 'string', default: 'undefined', required: false },
        ];

        const documentedState = [
            { property: 'popups', description: 'Visible popups, oldest first (reactive, read-only by convention: use the functions).', type: 'PopupItem[]', default: '[]', required: false },
            { property: 'popupHistory', description: 'The last 200 popups, newest first (shown in the debugger, with their details and undos).', type: 'PopupItem[]', default: '[]', required: false },
            { property: 'popupDetailsEnabled', description: 'Popups get details. The template turns it on in development; an app turns it on for its admins.', type: 'Ref<boolean>', default: 'false', required: false },
            { property: 'popupsPaused', description: 'The auto-dismiss timers and the time-left bars are paused (read-only by convention: pausePopups, resumePopups).', type: 'Ref<boolean>', default: 'false', required: false },
            { property: 'popupUndoBusy', description: 'An undo is running (the undo buttons wait).', type: 'Ref<boolean>', default: 'false', required: false },
            { property: 'MAX_VISIBLE_POPUPS', description: 'How many popups are shown at once.', type: 'number', default: '5', required: false },
        ];

        const documentedProps = [
            { property: 'popup', description: 'A PopupItem, or just { type, message } (the message is parsed for [highlights]).', type: 'PopupItem | T_Message', default: '', required: true },
            { property: 'dismissible', description: 'Shows the x button (emits dismiss) and the time-left bar.', type: 'boolean', default: false, required: false },
            { property: 'detailed', description: 'Inside the debugger, which shows the details itself: no details button.', type: 'boolean', default: false, required: false },
        ];

        const documentedEvents = [
            { method: 'dismiss', description: 'The x button of a dismissible popup was clicked.', parameters: [], returns: 'void' },
        ];

    // #endregion

    const pageSections = [
        { id: 'overview', title: 'Overview' },
        { id: 'basic-usage', title: 'Basic Usage' },
        { id: 'messages', title: 'Message Constants' },
        { id: 'highlights', title: 'Highlights' },
        { id: 'duration', title: 'Duration' },
        { id: 'action', title: 'Action Button' },
        { id: 'undo', title: 'Undo and Redo' },
        { id: 'details', title: 'Details' },
        { id: 'unlock', title: 'Locking a Store' },
        { id: 'managing', title: 'Managing Popups' },
        { id: 'history', title: 'History' },
        { id: 'accessibility', title: 'Accessibility' },
        { id: 'live-example', title: 'Live Example' },
        { id: 'checks', title: 'Checks' },
        { id: 'functions', title: 'Functions' },
        { id: 'options', title: 'Options' },
        { id: 'state', title: 'State' },
        { id: 'component', title: 'AppPopupsItem' },
    ];

    const code = {
        basic: `pushPopup({ type: 'success', message: 'Tema [Ocean] je spremljena!' });
pushPopup({ type: 'error',   message: 'Greška pri učitavanju teme!' });
pushPopup({ type: 'warning', message: 'Tema s nazivom [Ocean] već postoji!' });
pushPopup({ type: 'info',    message: 'Nova verzija [0.12.0] je dostupna.' });`,
        messages: `// app/utils/messages/theme_msgs.ts
export const THEME_MSGS = {
    THEME__ERROR: { type: popupType.error, message: \`Greška pri učitavanju teme!\` },
    // dynamic message: a function of its arguments
    THEME_SAVED__SUCCESS: (name: string) => ({ type: popupType.success, message: \`Tema [\${name}] je spremljena!\` }),
} satisfies Record<string, T_MessageType>;

// anywhere (pushPopup and getMessage are auto-imported)
pushPopup(getMessage(THEME_MSGS.THEME_SAVED__SUCCESS, theme.name));`,
        highlights: `pushPopup({ type: 'success', message: 'Tema [Ocean] je spremljena!' });
// user data is shown as text, never parsed as HTML
pushPopup({ type: 'warning', message: \`Nepoznata tema [\${file.name}]\` });`,
        duration: `pushPopup(msg);                       // ~50 ms per character, 3-10 s (errors 1.5× longer)
pushPopup(msg, { duration: 2000 });   // 2 s
pushPopup(msg, { duration: 0 });      // until dismissed

pausePopups();                        // holds every timer (AppPopups does it on hover and focus)
resumePopups();                       // they go on with the time they had left`,
        action: `const removed = items.value.splice(index, 1)[0];
pushPopup({ type: 'info', message: \`Obrisano [\${removed.name}]\` }, {
    action: { label: 'Poništi', run: () => items.value.splice(index, 0, removed) },  // the popup closes after run
});`,
        undo: `const before = theme.name;
await saveTheme({ ...theme, name });
pushPopup(getMessage(THEME_MSGS.THEME_SAVED__SUCCESS, name), {
    subjects: [\`theme:\${theme.id}\`],                      // a newer popup about this theme stops this undo
    undo: {
        run: () => saveTheme({ ...theme, name: before }),   // Undo (also later, in the debugger)
        redo: () => saveTheme({ ...theme, name }),          // offered on the popup that says it was undone
    },
});`,
        details: `// turned on by plugins/popupDetails.client.ts in development; an app turns it on for its admins
popupDetailsEnabled.value = userStore.user.admin;

// the error and the data go into the details (secrets masked)
pushPopup(getMessage(THEME_MSGS.THEME__ERROR), {
    log: { location: 'themeStore - saveTheme()', message: String(error), error, data: payload },
});

// details of your own, without an error
pushPopup(msg, { details: { location: 'themeStore - importThemes()', data: { imported: 12 } } });

// the app's part of every popup's details (replaces the one of the layer's plugin)
setPopupDetailsSource(({ error }) => ({ context: { role: userStore.user.role, page: route.fullPath } }));`,
        history: `keepPopupHistory(sessionStorage);   // an admin signed in: the history survives a reload of the tab
clearPopupHistory();                // empties it, saving goes on
forgetPopupHistory();               // on sign-out: closes the popups, empties it and stops saving

popupHistory.filter((popup) => popupUndoState(popup).can);   // what can still be undone`,
        unlock: `const updating = ref(false);

async function importTheme() {
    updating.value = true;                       // buttons (ButtonsButton) are disabled while updating
    try { /* ... */ }
    catch (error) {
        pushPopup(getMessage(THEME_MSGS.THEME__ERROR), {
            unlock: updating, unlockDelay: 1000,     // re-enable after 1 s
            log: { location: 'themeStore - importTheme()', message: String(error) },
        });
    }
}`,
        managing: `const id = pushPopup({ type: 'info', message: 'Učitavanje…' }, { duration: 0 });
// ... later
dismissPopup(id);
pushPopup({ type: 'success', message: 'Učitano!' });

clearPopups();          // close all
popupHistory[0];        // the newest popup (also the closed ones)`,
    };
</script>

<template>
    <div class="flex gap-4">
        <DocsArticle title="Popups">
            <template #header>
                <b>Popups</b> are short messages after an action ("saved", "failed"), shown in the bottom-left corner and
                closing by themselves. Push them from anywhere with <b>pushPopup</b> (usePopups, auto-imported);
                <b>AppPopups</b> in app.vue renders them. They pause while you hover or focus them, can be closed one by
                one or all at once, and are announced to screen readers.
            </template>

            <DocsArticleSection id="basic-usage" title="Basic Usage">
                <template #description>
                    Give a <b>type</b> (success, error, warning or info: colour and icon) and a Croatian <b>message</b>.
                    Up to five popups are shown, newest at the bottom; the oldest is closed when more arrive.
                </template>
                <DocsCodeExample eyebrow="Example" title="Popup types" description="Click to push each type." language="typescript">{{ code.basic }}</DocsCodeExample>
                <div class="flex flex-wrap gap-2">
                    <ButtonsButton v-for="type in types" :key="type" slim outline :color="typeColor[type]"
                        @click="pushPopup({ type, message: typeExample[type] })">
                        {{ type }}
                    </ButtonsButton>
                    <ButtonsButton slim outline color="neutral" @click="pushMany">Push 7 (5 stay)</ButtonsButton>
                </div>
            </DocsArticleSection>

            <DocsArticleSection id="messages" title="Message Constants">
                <template #description>
                    App messages live in <b>app/utils/messages</b> as constants, so the same situation always shows the same
                    text. Messages that need values are functions; <b>getMessage</b> resolves both kinds.
                </template>
                <DocsCodeExample eyebrow="Pattern" title="getMessage" description="A constant per message, grouped by feature." language="typescript">{{ code.messages }}</DocsCodeExample>
            </DocsArticleSection>

            <DocsArticleSection id="highlights" title="Highlights">
                <template #description>
                    Text in <b>[brackets]</b> is highlighted in the popup's colour (names, versions, counts). Messages are
                    rendered as text, never as HTML, so names from files or user input can not inject markup.
                </template>
                <DocsCodeExample eyebrow="Example" title="Highlighted values" description="The second button pushes a message containing HTML." language="typescript">{{ code.highlights }}</DocsCodeExample>
                <div class="flex flex-wrap gap-2">
                    <ButtonsButton slim outline color="confirm" @click="pushPopup({ type: 'success', message: 'Tema [Ocean] je spremljena!' })">
                        Highlight
                    </ButtonsButton>
                    <ButtonsButton slim outline color="warning"
                        @click="pushPopup({ type: 'warning', message: 'Nepoznata tema [<img src=x onerror=alert(1)>]' })">
                        HTML stays text
                    </ButtonsButton>
                </div>
            </DocsArticleSection>

            <DocsArticleSection id="duration" title="Duration">
                <template #description>
                    By default a popup stays about 50 ms per character, between 3 and 10 seconds; errors stay 1.5× longer.
                    The thin bar at the bottom shows the time left. Hovering or focusing the popups pauses every timer.
                    <b>duration</b> overrides it; <b>0</b> keeps the popup until it is closed.
                </template>
                <DocsCodeExample eyebrow="Example" title="duration" description="Default, short and persistent popups." language="typescript">{{ code.duration }}</DocsCodeExample>
                <div class="flex flex-wrap gap-2">
                    <ButtonsButton slim outline color="neutral" @click="pushPopup({ type: 'info', message: 'Zadano trajanje.' })">Default</ButtonsButton>
                    <ButtonsButton slim outline color="neutral"
                        @click="pushPopup({ type: 'info', message: 'Duža poruka ostaje dulje na zaslonu, otprilike pedeset milisekundi po znaku, najviše deset sekundi.' })">
                        Long message
                    </ButtonsButton>
                    <ButtonsButton slim outline color="neutral" @click="pushPopup({ type: 'info', message: 'Samo [2 s].' }, { duration: 2000 })">2 s</ButtonsButton>
                    <ButtonsButton slim outline color="neutral" @click="pushPopup({ type: 'info', message: 'Ostaje dok je ne zatvorite.' }, { duration: 0 })">Persistent</ButtonsButton>
                    <ButtonsButton slim outline color="warning" @click="pausePopups">Pause timers</ButtonsButton>
                    <ButtonsButton slim outline color="confirm" @click="resumePopups">Resume timers</ButtonsButton>
                    <span class="self-center text-xs font-mono opacity-60">popupsPaused: {{ popupsPaused }}</span>
                </div>
            </DocsArticleSection>

            <DocsArticleSection id="action" title="Action Button">
                <template #description>
                    <b>action</b> adds one button next to the message, for a quick follow-up such as <b>Undo</b>. Clicking
                    it runs the action and closes the popup. Keep the label to one short verb.
                </template>
                <DocsCodeExample eyebrow="Example" title="action" description="Delete with an Undo button." language="typescript">{{ code.action }}</DocsCodeExample>
                <div class="flex flex-wrap items-center gap-2">
                    <ButtonsButton slim outline color="error" :disabled="!undoItems.length" @click="removeUndoItem">Delete [{{ undoItems.at(-1) ?? '-' }}]</ButtonsButton>
                    <span class="text-xs font-mono opacity-60">items: {{ undoItems.join(', ') || '-' }}</span>
                </div>
            </DocsArticleSection>

            <DocsArticleSection id="undo" title="Undo and Redo">
                <template #description>
                    <b>undo</b> puts an <b>Undo</b> button on the popup, and the same button on its message in the debugger,
                    so a change can be undone later too. After an undo, a popup says so and offers <b>Redo</b>. <b>subjects</b>
                    name the objects the change touched: once a newer popup touches one of them, the older undo is disabled
                    with the reason in its tooltip. The debugger asks first before undoing a popup no longer on screen, and
                    after a reload the undos are gone (the history stays).
                </template>
                <DocsCodeExample eyebrow="Example" title="undo & subjects" description="Rename twice: only the newest rename can be undone." language="typescript">{{ code.undo }}</DocsCodeExample>
                <div class="flex flex-wrap items-center gap-2">
                    <ButtonsButton slim outline color="neutral" @click="renameLast">Rename [{{ undoNames.at(-1) }}]</ButtonsButton>
                    <ButtonsButton slim outline color="error" @click="pushFailingUndo">Undo that fails once</ButtonsButton>
                    <ButtonsButton slim outline color="warning" @click="pushSlowUndo">Slow undo</ButtonsButton>
                    <span class="text-xs font-mono opacity-60">names: {{ undoNames.join(', ') }} · popupUndoBusy: {{ popupUndoBusy }}</span>
                </div>
                <DocsPanel icon="tabler:arrow-back-up" eyebrow="popupUndoState" title="Renames and their undos" body-class="flex flex-col items-start gap-2 p-4">
                    <div v-for="item in renamePopups" :key="item.id" class="flex flex-wrap items-center gap-2">
                        <AppPopupsItem :popup="item" detailed/>
                        <ButtonsButton slim outline :disabled="!popupUndoState(item).can" @click="undoPopup(item.id)">undoPopup({{ item.id }})</ButtonsButton>
                        <span class="text-xs font-mono opacity-60">{{ undoStateText(item) }}</span>
                    </div>
                    <p v-if="!renamePopups.length" class="text-xs opacity-60">Nothing yet: rename twice, and the first undo becomes stale.</p>
                </DocsPanel>
            </DocsArticleSection>

            <DocsArticleSection id="details" title="Details">
                <template #description>
                    With <b>popupDetailsEnabled</b> every popup keeps its details: where it came from, the failed request
                    with the backend's answer and the stack, the requests just before it, what the action worked with and
                    the app's context. An admin opens the short part with <b>Details</b> on the popup and the whole record
                    (Basic or JSON, with copy) in the debugger's messages. Passwords, tokens and keys are masked everywhere, also inside
                    an error's text. Users without details see only the message.
                </template>
                <DocsCodeExample eyebrow="Example" title="details" description="A failed request with a token in its address and a password in its body." language="typescript">{{ code.details }}</DocsCodeExample>
                <div class="flex flex-wrap items-center gap-2">
                    <ButtonsButton slim outline color="error" @click="failRequest">Fail a request</ButtonsButton>
                    <ButtonsButton slim outline color="error" @click="failCode">Code error</ButtonsButton>
                    <ButtonsButton slim outline color="neutral" @click="pushOwnDetails">Own details</ButtonsButton>
                    <InputsCheckBox v-model="detailsOn" slim toggle name="popupDetailsOn" label="popupDetailsEnabled"/>
                </div>
                <DocsPanel icon="tabler:eye-off" eyebrow="popupSafeText" title="Masked secrets" body-class="flex flex-col gap-3 p-4">
                    <InputsTextArea v-model="secretText" slim name="popupSecretText" label="Text" :height="64" :maxlength="400"/>
                    <p class="text-xs font-mono wrap-break-word">{{ safeText }}</p>
                </DocsPanel>
            </DocsArticleSection>

            <DocsArticleSection id="unlock" title="Locking a Store">
                <template #description>
                    Long-running store actions set an <b>updating</b> flag (ButtonsButton is disabled while the theme store
                    updates). <b>unlock</b> resets such a flag after <b>unlockDelay</b>, and <b>log</b> writes the error to
                    the console, so one call reports, logs and re-enables.
                </template>
                <DocsCodeExample eyebrow="Example" title="unlock & log" description="The pattern used by themeStore.importTheme()." language="typescript">{{ code.unlock }}</DocsCodeExample>
                <div class="flex items-center gap-3">
                    <ButtonsButton slim :disabled="busy" @click="saveSlowly">{{ busy ? 'Zaključano…' : 'Spremi' }}</ButtonsButton>
                    <span class="text-xs font-mono opacity-60">busy: {{ busy }}</span>
                </div>
            </DocsArticleSection>

            <DocsArticleSection id="managing" title="Managing Popups">
                <template #description>
                    <b>pushPopup</b> returns an id: close that popup with <b>dismissPopup</b> (e.g. replace "loading" with
                    "done"). <b>clearPopups</b> closes all; users get a "Zatvori sve" button when more than one is open.
                    <b>popupHistory</b> keeps the last 200, also the closed ones (see History).
                </template>
                <DocsCodeExample eyebrow="Example" title="dismissPopup, clearPopups, popupHistory" description="Push a persistent popup, then close it by id." language="typescript">{{ code.managing }}</DocsCodeExample>
                <div class="flex flex-wrap gap-2">
                    <ButtonsButton slim outline @click="pushSticky">Push persistent</ButtonsButton>
                    <ButtonsButton slim outline color="neutral" :disabled="stickyId === null" @click="dismissSticky">Dismiss it</ButtonsButton>
                    <ButtonsButton slim outline color="error" :disabled="!popups.length" @click="clearPopups">Clear all ({{ popups.length }})</ButtonsButton>
                </div>
                <DocsPanel icon="tabler:history" eyebrow="popupHistory" title="Latest popups" body-class="flex flex-col items-start gap-2 p-4">
                    <AppPopupsItem v-for="item in recentHistory" :key="item.id" :popup="item"/>
                    <p v-if="!recentHistory.length" class="text-xs opacity-60">Nothing yet: push a popup above.</p>
                </DocsPanel>
            </DocsArticleSection>

            <DocsArticleSection id="history" title="History">
                <template #description>
                    <b>popupHistory</b> is what the debugger's messages show. <b>keepPopupHistory</b> also saves it in the
                    tab's storage, so it survives a reload (the undos do not: they are functions of the old page).
                    <b>clearPopupHistory</b> empties it and goes on saving; <b>forgetPopupHistory</b> also stops saving, for
                    sign-out. In development the layer keeps it from the start.
                </template>
                <DocsCodeExample eyebrow="Example" title="keep, clear, forget" description="Push a few popups, reload the page: they are still here." language="typescript">{{ code.history }}</DocsCodeExample>
                <div class="flex flex-wrap items-center gap-2">
                    <ButtonsButton slim outline color="confirm" :disabled="historyKept" @click="keepHistory">Keep</ButtonsButton>
                    <ButtonsButton slim outline color="neutral" @click="reloadPage">Reload the page</ButtonsButton>
                    <ButtonsButton slim outline color="warning" :disabled="!popupHistory.length" @click="clearPopupHistory">Clear</ButtonsButton>
                    <ButtonsButton slim outline color="error" :disabled="!historyKept" @click="forgetHistory">Forget</ButtonsButton>
                    <span class="text-xs font-mono opacity-60">history: {{ popupHistory.length }} · saved: {{ savedCount }} · kept: {{ historyKept }}</span>
                </div>
            </DocsArticleSection>

            <DocsArticleSection id="accessibility" title="Accessibility">
                <template #description>What AppPopups does for keyboard and screen-reader users.</template>
                <ul class="flex flex-col gap-1 text-xs list-disc pl-4">
                    <li>The list is a polite live region: new popups are read out when the screen reader is idle; errors use <b>role="alert"</b> and interrupt.</li>
                    <li>Every popup has a focusable close button (<b>Zatvori obavijest</b>); focus or hover pauses all timers (WCAG 2.2.1, timing adjustable).</li>
                    <li>Messages are plain text; the colour is backed by an icon per type, so the type does not rely on colour alone.</li>
                    <li>With reduced motion, popups only fade.</li>
                    <li>Don't put the only copy of important information in a popup: it disappears. Use persistent UI (or <b>duration: 0</b>) instead.</li>
                </ul>
            </DocsArticleSection>

            <DocsArticleSection id="live-example" title="Live Example">
                <template #description>Compose a popup with any of the options, push it, and copy the call.</template>
                <div class="grid grid-cols-1 @3xl/article:grid-cols-2 gap-4">
                    <DocsPanel icon="tabler:adjustments-horizontal" eyebrow="Playground" title="Controls" body-class="p-4">
                        <div class="grid grid-cols-2 gap-2">
                            <InputsTextArea v-model="playMessage" slim name="popupMessage" label="Message" :height="64" :maxlength="200" class="col-span-2"/>
                            <InputsHelpersInputWrapper slim label="Type">
                                <template #input><ButtonsTabs v-model="playType" :tabs="typeTabs" slim/></template>
                            </InputsHelpersInputWrapper>
                            <InputsNumber v-model="playDuration" slim name="popupDuration" label="Duration (ms, -1 = default)" :min="-1" :max="60000" :increment="500"/>
                            <InputsText v-model="playSubject" slim name="popupSubject" label="Subject" description="Push twice: the older undo turns off." class="col-span-2"/>
                            <InputsCheckBox v-model="playAction" slim name="popupAction" label="action"/>
                            <InputsCheckBox v-model="playUnlock" slim name="popupUnlock" label="unlock"/>
                            <InputsCheckBox v-model="playUndo" slim name="popupUndo" label="undo"/>
                            <InputsCheckBox v-model="playRedo" slim name="popupRedo" label="redo" :disabled="!playUndo"/>
                            <InputsCheckBox v-model="playLog" slim name="popupLog" label="log"/>
                            <InputsCheckBox v-model="playDetails" slim name="popupDetails" label="details"/>
                        </div>
                    </DocsPanel>

                    <DocsPanel icon="tabler:test-pipe" eyebrow="Preview" title="Rendered Component" body-class="flex-center flex-col gap-3 grow">
                        <AppPopupsItem :popup="{ type: playType, message: playMessage || ' ' }"/>
                        <ButtonsButton slim :disabled="playLocked" @click="playPush">{{ playLocked ? 'Locked…' : 'Push popup' }}</ButtonsButton>
                        <span class="text-xs font-mono opacity-60">ran: {{ playCalls.join(', ') || '-' }}</span>
                    </DocsPanel>
                </div>
                <DocsCodeExample eyebrow="Code" title="pushPopup" description="The call with the chosen options." language="typescript">{{ playCode }}</DocsCodeExample>
            </DocsArticleSection>

            <DocsArticleSection id="checks" title="Checks">
                <template #description>
                    Runs every function and option on this page and says whether it does what is written above. Popups flash in
                    the corner meanwhile (about 10 seconds); keep the pointer off them, as it pauses their timers. Your history
                    and settings are put back at the end.
                </template>
                <DocsPopupChecks :kept="historyKept"/>
            </DocsArticleSection>

            <DocsArticleSection id="functions" title="Functions">
                <template #description>Exported by usePopups (and utils/messages for getMessage); all are auto-imported.</template>
                <DocsMethodsTable :rows="documentedFunctions" title="Functions"/>
            </DocsArticleSection>

            <DocsArticleSection id="options" title="Options">
                <template #description>Second argument of pushPopup (PushPopupOptions); all optional.</template>
                <DocsPropsTable :rows="documentedOptions" title="Options"/>
            </DocsArticleSection>

            <DocsArticleSection id="state" title="State">
                <template #description>Reactive exports for reading popups (change them through the functions).</template>
                <DocsPropsTable :rows="documentedState" title="State"/>
            </DocsArticleSection>

            <DocsArticleSection id="component" title="AppPopupsItem">
                <template #description>
                    The single popup, also usable on its own (e.g. the history above or the debugger). AppPopups adds
                    <b>dismissible</b> for the live ones.
                </template>
                <DocsPropsTable :rows="documentedProps"/>
                <DocsMethodsTable :rows="documentedEvents" title="Events"/>
            </DocsArticleSection>
        </DocsArticle>

        <DocsOnThisPage :sections="pageSections"/>
    </div>
</template>
