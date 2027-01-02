// @version 1.0.0 (usePanelsLayout, see utils/componentVersions.ts)
// The layout of a ContainersPanels area, remembered under a key; the default one until the user changes it.
//     const { layout, defaultLayout } = usePanelsLayout(() => `task-${kind}`, () => panelsSplit('row', […]), { panels: () => panels });
//     <ContainersPanels v-model:layout="layout" :default-layout="defaultLayout" :panels="panels"/>
// A panel that did not exist when the layout was saved opens where the default layout has it. layout is null when every
// panel was closed. Ready-made buttons for the rest: ContainersPanelsMenu

// a layout the app offers
export type PanelsPreset = { id: string; name: string; icon?: string; layout: PanelsNode };

export type PanelsLayoutOptions = {
    panels?: MaybeRefOrGetter<(PanelDefinition | string)[]>;        // those that exist now (default: those of the default layout)
    version?: MaybeRefOrGetter<string | number | undefined>;        // layouts remembered with another one no longer count
    from?: MaybeRefOrGetter<string | string[] | undefined>;         // other keys: without an own layout it starts from theirs
    presets?: MaybeRefOrGetter<PanelsPreset[]>;                     // layouts the app offers
    breakpoints?: number[];                                         // window widths in px: each range between them has its own layout
    storage?: 'local' | 'session' | 'none' | PanelsStorage;         // this browser (default), this tab, nowhere, or the app's own
    forgetActive?: boolean;                                         // after a reload the tabs shown are those of the default layout
};

export type PanelsLayoutState = ReturnType<typeof usePanelsLayout>;

export function usePanelsLayout(key: MaybeRefOrGetter<string>, fallback: (size: number) => PanelsNode, options: PanelsLayoutOptions = {}) {
    const TOUCH_MS = 24 * 60 * 60 * 1000; // a layout in use is marked so at most once a day

    // #region KEY

        const breakpoints = [...options.breakpoints ?? []].sort((a, b) => a - b);
        const { width } = useWindowSize();
        // which range of widths the window is in: 0 is the narrowest
        const size = computed(() => breakpoints.filter((edge) => width.value >= edge).length);
        const base = computed(() => toValue(key));
        const sized = (name: string): string => breakpoints.length ? `${name}@${size.value}` : name;
        const fullKey = computed(() => sized(base.value));

    // #endregion

    // #region STORE

        const own = typeof options.storage === 'object' ? options.storage : null;
        const memory = panelsMemoryStore(() => saveOwn());
        // without a key nothing is remembered
        const store = computed<PanelsLayoutStore>(() => own || options.storage === 'none' || !base.value ? memory : panelsBrowserStore(options.storage === 'session' ? 'session' : 'local'));
        const isLoading = ref(false);
        let isTaking = false;

        // what of the app's own storage belongs to a key
        const belongs = (name: string, to: string): boolean => name === to || name.startsWith(`${to}@`);

        // Hands a change over to the app's own storage
        function saveOwn(): void {
            if (!own || isTaking || !base.value) return;
            const layouts = Object.fromEntries(Object.entries(memory.layouts.value).filter(([name]) => belongs(name, base.value)));
            Promise.resolve()
                .then(() => own.save(base.value, { layouts, saved: memory.saved.value[base.value] ?? [] }))
                .catch((error) => console.warn('usePanelsLayout: the layout was not saved', error));
        }

        // Reads a key from the app's own storage; what the user changed meanwhile stays
        const loaded = new Set<string>();
        const loadOwn = async (name: string): Promise<void> => {
            if (!own || !name || loaded.has(name)) return;
            loaded.add(name);
            isLoading.value = true;
            try {
                const remembered = await own.load(name);
                isTaking = true;
                for (const [entryKey, entry] of Object.entries(panelsReadLayouts(remembered?.layouts)))
                    if (!memory.layouts.value[entryKey]) memory.setLayout(entryKey, entry);
                if (!memory.saved.value[name]) memory.setSaved(name, panelsReadSaved(remembered?.saved));
            }
            catch (error) {
                loaded.delete(name); // asked again when the key comes back
                console.warn('usePanelsLayout: the layout was not loaded', error);
            }
            finally {
                isTaking = false;
                if (name === base.value) isLoading.value = false;
            }
        };
        if (own) watch(base, (name) => {
            isLoading.value = false;
            void loadOwn(name);
        }, { immediate: true });

    // #endregion

    // #region LAYOUT

        // a layout that is computed again but looks the same stays the same object, so the panels are not laid out again
        const stable = (next: PanelsNode | null, before: PanelsNode | null | undefined): PanelsNode | null =>
            before !== undefined && panelsIsSame(next, before) ? before : next;

        const defaultLayout = computed<PanelsNode>((before) => stable(fallback(size.value), before) as PanelsNode);
        const tabsOf = (node: PanelsNode | null): string[] => panelsGroups(node).flatMap((group) => group.tabs.map(panelsBaseId));
        const given = computed(() => options.panels && toValue(options.panels).map((panel) => typeof panel === 'string' ? panel : panel.id));
        const known = computed(() => [...new Set(given.value ?? tabsOf(defaultLayout.value))]);

        // the remembered layout of a key, if it still counts
        const entryOf = (name: string): PanelsStoredLayout | undefined => {
            const entry = store.value.layouts.value[name];
            return entry && entry.version === toValue(options.version) ? entry : undefined;
        };

        // the layout of a similar key, to start from
        const borrowed = computed(() => {
            const names = [toValue(options.from) ?? []].flat().map(sized);
            // a layout from before there were breakpoints belongs to the widest windows
            if (breakpoints.length && size.value === breakpoints.length) names.unshift(base.value);
            return names.filter((name) => name !== fullKey.value).map(entryOf).find((entry) => entry?.layout && !entry.isDefault);
        });

        // the layout of this visit, when the shown tabs are not remembered
        const live = shallowRef<{ key: string; layout: PanelsNode | null } | null>(null);

        const current = computed<PanelsNode | null>((before) => {
            if (live.value?.key === fullKey.value) return live.value.layout;
            const entry = entryOf(fullKey.value);
            const source = entry ?? borrowed.value;
            if (!source || source.isDefault) return defaultLayout.value;
            let next = entry ? source.layout : panelsSanitize(source.layout, [...known.value, ...panelsCopies(source.layout, known.value)]);
            if (source.panels) for (const id of new Set(tabsOf(defaultLayout.value)))
                if (!source.panels.includes(id)) next = panelsPlaceLike(next, defaultLayout.value, id);
            if (options.forgetActive) next = panelsWithActiveOf(next, defaultLayout.value);
            return stable(next, before);
        });

        // Remembers a layout; the default one needs no copy, so a later change of it reaches the user
        const write = (layout: PanelsNode | null): void => {
            const isDefault = panelsIsSame(layout, defaultLayout.value);
            if (options.forgetActive) live.value = { key: fullKey.value, layout };
            const entry: PanelsStoredLayout = {
                layout: isDefault ? null : layout, ...(isDefault ? { isDefault } : {}),
                panels: [...new Set(given.value ?? [...known.value, ...tabsOf(layout)])],
                version: toValue(options.version), at: Date.now(),
            };
            store.value.setLayout(fullKey.value, isDefault && !borrowed.value ? undefined : entry);
        };

        // in use: it is not cleaned up
        watch([fullKey, store], () => {
            live.value = null;
            const entry = entryOf(fullKey.value);
            if (entry && !own && Date.now() - entry.at > TOUCH_MS) store.value.setLayout(fullKey.value, { ...entry, at: Date.now() });
        }, { immediate: true, flush: 'sync' });

    // #endregion

    // #region UNDO: of moving, resizing and closing, not of choosing a tab

        type Draft = { layout: PanelsNode | null };
        const draft = shallowRef<Draft>({ layout: current.value });
        let isWriting = false;

        // Writes without taking it for a change from outside
        const writeDraft = (next: Draft): void => {
            isWriting = true;
            write(next.layout);
            draft.value = next;
            isWriting = false;
        };
        const history = useDraftHistory(computed<Draft>({
            get: () => draft.value,
            set: (next) => { if (next.layout === null || panelsIsLayout(next.layout)) writeDraft(next); },
        }), { limit: 50 });

        const layout = computed<PanelsNode | null>({
            get: () => current.value,
            set: (next) => {
                const plain = next ? JSONIFY(next) as PanelsNode : null;
                if (panelsIsSame(plain, draft.value.layout, true)) return history.ignore(() => writeDraft({ layout: plain }));
                writeDraft({ layout: plain });
                history.record();
            },
        });

        // another key, another window width or another tab of the browser: there is nothing to go back to
        watch([fullKey, current], ([name, now], [before]) => {
            if (isWriting || (name === before && panelsIsSame(now, draft.value.layout))) return;
            draft.value = { layout: now };
            history.reset();
        }, { flush: 'sync' });

    // #endregion

    // #region ACTIONS

        const isChanged = computed(() => !panelsIsSame(current.value, defaultLayout.value, true));
        const closed = computed(() => { const open = tabsOf(current.value); return known.value.filter((id) => !open.includes(id)); });

        // Back to the default layout
        const reset = (): void => { layout.value = defaultLayout.value; };

        // Opens a closed panel where the default layout has it, and shows it
        const open = (panelId: string): void => {
            layout.value = panelsAddPanel(panelsPlaceLike(current.value, defaultLayout.value, panelId), panelId);
        };

        const presets = computed(() => toValue(options.presets) ?? []);
        const saved = computed(() => store.value.saved.value[base.value] ?? []);
        // the preset or the saved layout that is shown now
        const activeId = computed(() => [...saved.value, ...presets.value].find((entry) => panelsIsSame(entry.layout, current.value, true))?.id ?? '');

        // Shows a layout: one by id (a saved one or a preset), or any; false when none of its panels exists
        const apply = (source: string | PanelsNode): boolean => {
            const found = typeof source === 'string' ? [...saved.value, ...presets.value].find(({ id }) => id === source)?.layout : source;
            const next = found ? panelsSanitize(found, [...known.value, ...panelsCopies(found, known.value)]) : null;
            if (next) layout.value = next;
            return !!next;
        };

        // Saves the shown layout under a name, in place of one with the same name; its id, empty when there is nothing to save
        const saveAs = (name: string): string => {
            const title = name.trim();
            if (!title || !current.value) return '';
            const before = saved.value.find((entry) => entry.name === title);
            const entry: PanelsSavedLayout = { id: before?.id ?? uid(), name: title, layout: JSONIFY(current.value), at: Date.now() };
            store.value.setSaved(base.value, before ? saved.value.map((other) => other === before ? entry : other) : [...saved.value, entry]);
            return entry.id;
        };
        // Gives a saved layout another name, unless another one has it
        const rename = (id: string, name: string): boolean => {
            const title = name.trim();
            if (!title || saved.value.some((entry) => entry.id !== id && entry.name === title)) return false;
            store.value.setSaved(base.value, saved.value.map((entry) => entry.id === id ? { ...entry, name: title } : entry));
            return true;
        };
        const remove = (id: string): void => store.value.setSaved(base.value, saved.value.filter((entry) => entry.id !== id));

        // The shown layout as text, and back; false when the text is not a layout of these panels
        const exportText = (): string => JSON.stringify({ panelsLayout: current.value });
        const importText = (text: string): boolean => {
            try {
                const value = JSON.parse(text)?.panelsLayout;
                return panelsIsLayout(value) && apply(value);
            }
            catch { return false; }
        };

    // #endregion

    return {
        layout, defaultLayout, size, isLoading: readonly(isLoading),
        isChanged, closed, reset, open, history,
        presets, saved, activeId, apply, saveAs, rename, remove, exportText, importText,
    };
}
