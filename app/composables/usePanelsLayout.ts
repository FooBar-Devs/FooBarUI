// The layout of a ContainersPanels area, remembered in this browser under a key; the fallback until the user changes it.
// null: every panel was closed.
export function usePanelsLayout(key: () => string, fallback: () => PanelsNode) {
    const stored = useLocalStorage<Record<string, PanelsNode | null>>('panelsLayouts', {});

    const defaultLayout = computed(fallback);
    const layout = computed<PanelsNode | null>({
        get: () => {
            const value = stored.value[key()];
            return value === null || panelsIsLayout(value) ? value : defaultLayout.value;
        },
        set: (value) => { stored.value = { ...stored.value, [key()]: value }; },
    });

    return { layout, defaultLayout };
}
