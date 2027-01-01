// Undo / redo of a draft that is edited in place (an editor, a long form): a change becomes one step once
// typing pauses
const HISTORY_LIMIT = 100;        // steps kept
const HISTORY_DEBOUNCE_MS = 400;  // how long typing waits before it becomes one step

export function useDraftHistory<T>(draft: Ref<T | null>) {
    // earlier and undone drafts (JSON), newest last
    const undoStack = ref<string[]>([]);
    const redoStack = ref<string[]>([]);
    // the draft as last recorded
    let snapshot: string | null = null;

    const canUndo = computed(() => undoStack.value.length > 0);
    const canRedo = computed(() => redoStack.value.length > 0);

    // Starts a fresh history from the current draft (another one was opened, or it was saved)
    function reset(): void {
        undoStack.value = [];
        redoStack.value = [];
        snapshot = draft.value ? STRINGIFY(draft.value) : null;
    }

    // Records the draft's change since the last step (nothing when it is the same, e.g. right after an undo)
    function record(): void {
        if (!draft.value) return;
        const current = STRINGIFY(draft.value) as string;
        if (current === snapshot) return;
        if (snapshot !== null) undoStack.value = [...undoStack.value.slice(-(HISTORY_LIMIT - 1)), snapshot];
        redoStack.value = [];
        snapshot = current;
    }

    // Goes back one step (a change still being typed counts as a step first)
    function undo(): void {
        record();
        const previous = undoStack.value.at(-1);
        if (previous === undefined || snapshot === null) return;
        undoStack.value = undoStack.value.slice(0, -1);
        redoStack.value = [...redoStack.value, snapshot];
        snapshot = previous;
        draft.value = JSON.parse(previous) as T;
    }

    // Goes forward one undone step
    function redo(): void {
        record();
        const next = redoStack.value.at(-1);
        if (next === undefined || snapshot === null) return;
        redoStack.value = redoStack.value.slice(0, -1);
        undoStack.value = [...undoStack.value, snapshot];
        snapshot = next;
        draft.value = JSON.parse(next) as T;
    }

    watchDebounced(draft, record, { deep: true, debounce: HISTORY_DEBOUNCE_MS });

    return { canUndo, canRedo, undo, redo, record, reset };
}

// Undo / redo with the keyboard (Ctrl+Z, Ctrl+Shift+Z / Ctrl+Y), except while typing: text fields and editors keep their own
export function useDraftHistoryKeys(history: { undo: () => void; redo: () => void }, enabled: () => boolean): void {
    useEventListener(window, 'keydown', (event: KeyboardEvent) => {
        if (!enabled() || !(event.ctrlKey || event.metaKey) || event.altKey) return;
        const target = event.target as HTMLElement | null;
        if (target?.closest('input, textarea, select, [contenteditable="true"], .monaco-editor')) return;
        const key = (event.key ?? '').toLowerCase();
        if (key === 'z' && !event.shiftKey) history.undo();
        else if ((key === 'z' && event.shiftKey) || key === 'y') history.redo();
        else return;
        event.preventDefault();
    });
}
