import type { ShallowRef } from 'vue';

// Where usePanelsLayout keeps its layouts: one store for the whole app in localStorage or sessionStorage, so areas that save
// at the same moment do not overwrite each other, or one in memory

// a remembered layout (null: every panel was closed)
export type PanelsStoredLayout = {
    layout: PanelsNode | null;
    panels?: string[];              // those that existed then: another one is new
    version?: string | number;
    isDefault?: boolean;            // the user went back to the default one
    at: number;                     // ms, when it was last used
};

// a layout the user saved under a name
export type PanelsSavedLayout = { id: string; name: string; layout: PanelsNode; at: number };

// everything kept for one key, as an app's own storage gets it
export type PanelsRemembered = { layouts: Record<string, PanelsStoredLayout>; saved: PanelsSavedLayout[] };

// an app's own storage, e.g. the user's account on a server
export type PanelsStorage = {
    load: (key: string) => PanelsRemembered | null | undefined | Promise<PanelsRemembered | null | undefined>;
    save: (key: string, remembered: PanelsRemembered) => unknown;
};

export type PanelsLayoutStore = {
    layouts: Readonly<ShallowRef<Record<string, PanelsStoredLayout>>>;
    saved: Readonly<ShallowRef<Record<string, PanelsSavedLayout[]>>>;
    setLayout: (key: string, entry: PanelsStoredLayout | undefined) => void;
    setSaved: (key: string, list: PanelsSavedLayout[]) => void;
};

const LAYOUTS_NAME = 'panelsLayouts';
const SAVED_NAME = 'panelsSavedLayouts';
const MAX_LAYOUTS = 50;
const MAX_AGE_MS = 90 * 24 * 60 * 60 * 1000;

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);

// What can be trusted of stored layouts; older ones are the bare layout
export function panelsReadLayouts(value: unknown, now = Date.now()): Record<string, PanelsStoredLayout> {
    if (!isObject(value)) return {};
    return Object.fromEntries(Object.entries(value).flatMap(([key, entry]): [string, PanelsStoredLayout][] => {
        if (entry === null || panelsIsLayout(entry)) return [[key, { layout: entry, at: now }]];
        if (!isObject(entry) || typeof entry.at !== 'number' || !(entry.layout === null || panelsIsLayout(entry.layout))) return [];
        return [[key, entry as PanelsStoredLayout]];
    }));
}

// What can be trusted of the layouts saved under a name
export const panelsReadSaved = (value: unknown): PanelsSavedLayout[] => Array.isArray(value)
    ? value.filter((entry) => isObject(entry) && typeof entry.id === 'string' && typeof entry.name === 'string' && panelsIsLayout(entry.layout)) : [];

// Without those that were not used for long, or are too many
export function panelsCleanLayouts(layouts: Record<string, PanelsStoredLayout>, now = Date.now()): Record<string, PanelsStoredLayout> {
    return Object.fromEntries(Object.entries(layouts)
        .filter(([, { at }]) => now - at < MAX_AGE_MS)
        .sort(([, a], [, b]) => b.at - a.at)
        .slice(0, MAX_LAYOUTS));
}

// A store; changed is called after every change
export function panelsMemoryStore(changed: () => void = () => {}): PanelsLayoutStore {
    const layouts = shallowRef<Record<string, PanelsStoredLayout>>({});
    const saved = shallowRef<Record<string, PanelsSavedLayout[]>>({});
    return {
        layouts, saved,
        setLayout: (key, entry) => {
            const { [key]: _, ...others } = layouts.value;
            layouts.value = entry ? { ...others, [key]: entry } : others;
            changed();
        },
        setSaved: (key, list) => {
            const { [key]: _, ...others } = saved.value;
            saved.value = list.length ? { ...others, [key]: list } : others;
            changed();
        },
    };
}

const browserStores: Partial<Record<'local' | 'session', PanelsLayoutStore>> = {};

// The app's store in the browser; changes in another tab arrive too
export function panelsBrowserStore(kind: 'local' | 'session'): PanelsLayoutStore {
    const known = browserStores[kind];
    if (known) return known;

    const storage = (): Storage => kind === 'local' ? localStorage : sessionStorage;
    const read = (name: string): unknown => {
        try { return JSON.parse(storage().getItem(name) ?? 'null'); }
        catch { return null; } // not readable, or blocked
    };
    const write = (name: string, value: object): void => {
        try { storage().setItem(name, JSON.stringify(value)); }
        catch { /* full or blocked: it stays until the page is closed */ }
    };

    const store = panelsMemoryStore(() => {
        write(LAYOUTS_NAME, store.layouts.value);
        write(SAVED_NAME, store.saved.value);
    });
    const [layouts, saved] = [store.layouts as ShallowRef<Record<string, PanelsStoredLayout>>, store.saved as ShallowRef<Record<string, PanelsSavedLayout[]>>];
    const load = (): void => {
        const names = read(SAVED_NAME);
        layouts.value = panelsReadLayouts(read(LAYOUTS_NAME));
        saved.value = isObject(names) ? Object.fromEntries(Object.entries(names).map(([key, list]) => [key, panelsReadSaved(list)])) : {};
    };
    load();
    layouts.value = panelsCleanLayouts(layouts.value);
    // lives as long as the app
    window.addEventListener('storage', (event) => {
        if (event.storageArea === storage() && (event.key === null || event.key === LAYOUTS_NAME || event.key === SAVED_NAME)) load();
    });
    return browserStores[kind] = store;
}
