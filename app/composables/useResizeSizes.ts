export type ResizeSizesOptions = {
    initial:       MaybeRefOrGetter<number[]>;            // the sizes to start from, in any unit (shares, or 1, 2, 1)
    orientation?:  MaybeRefOrGetter<'vertical' | 'horizontal'>; // the handles' direction: vertical between columns (default)
    min?:          MaybeRefOrGetter<number | number[]>;   // least share, one for all or one each (default 0.1)
    collapsible?:  MaybeRefOrGetter<boolean | boolean[]>; // parts that can collapse to nothing (default none)
    snap?:         MaybeRefOrGetter<number[]>;            // positions a dragged border sticks to, as shares of the whole
    snapDistance?: number;                                // how near, in px (default 8)
    step?:         number;                                // share per arrow key (default 0.02); five times that with Shift
    storageKey?:   MaybeRefOrGetter<string>;              // remembers the sizes in localStorage under this key
    onCommit?:     (sizes: number[]) => void;             // a change is finished (the drag ended, a key, a method)
};

// Keeps the sizes of parts with a ContainersResizeHandle between them, as shares that sum to 1. container holds only the
// parts and the handles: v-bind part(i) on each part and handle(i) on the handle after it
export function useResizeSizes(container: MaybeRefOrGetter<HTMLElement | null | undefined>, options: ResizeSizesOptions) {
    const orientation = computed(() => toValue(options.orientation) ?? 'vertical');
    const initial = computed(() => sizesSanitize(toValue(options.initial), toValue(options.initial)));
    // One value per part, from one for all or one each
    const perPart = <T>(value: T | T[] | undefined, fallback: T): T[] =>
        initial.value.map((_, i) => (Array.isArray(value) ? value[i] : value) ?? fallback);
    const min = computed(() => perPart(toValue(options.min), 0.1));
    const collapsible = computed(() => perPart(toValue(options.collapsible), false));
    const storageKey = computed(() => toValue(options.storageKey) ?? '');

    // The stored sizes when they fit, else the initial ones
    const readStored = (): number[] => {
        if (!storageKey.value || !import.meta.client) return [...initial.value];
        try {
            return sizesSanitize(JSON.parse(localStorage.getItem(storageKey.value) ?? 'null'), initial.value, collapsible.value);
        } catch { return [...initial.value]; }
    };

    const sizes = ref<number[]>(readStored());
    const dragging = ref(false);
    const collapsed = computed(() => sizes.value.map((size) => size === 0));

    let start: number[] = []; // the sizes when the drag started
    let space = 0;            // px all the parts share, without the handles
    let opened: ({ size: number; side: -1 | 1 } | undefined)[] = []; // a collapsed part's size before, and who got its space

    // Saves the sizes and tells the caller
    const commit = (): void => {
        if (storageKey.value && import.meta.client) {
            try { localStorage.setItem(storageKey.value, JSON.stringify(sizes.value)); } catch { /* storage is full or blocked */ }
        }
        options.onCommit?.([...sizes.value]);
    };

    // Sets the sizes, and remembers how large the parts that collapse now were
    const change = (next: number[], index: number, before = sizes.value): void => {
        next.forEach((size, i) => {
            if (!size && before[i]) opened[i] = { size: before[i]!, side: i <= index ? 1 : -1 };
        });
        sizes.value = next;
        commit();
    };

    // #region HANDLE EVENTS

        // Measures the parts, and keeps the sizes the whole drag counts from
        const onStart = (): void => {
            const parts = [...(toValue(container)?.children ?? [])].filter((child) => child.getAttribute('role') !== 'separator');
            const side = orientation.value === 'vertical' ? 'width' : 'height';
            space = parts.reduce((sum, part) => sum + part.getBoundingClientRect()[side], 0);
            start = [...sizes.value];
            dragging.value = true;
        };

        // Moves the border with the pointer; near a snap position it sticks there
        const onMove = (index: number, offset: number): void => {
            if (!space || start.length !== sizes.value.length) return;
            const from = sizesPosition(start, index);
            const near = (options.snapDistance ?? 8) / space;
            const target = from + offset / space;
            const snap = [...(toValue(options.snap) ?? [])]
                .sort((a, b) => Math.abs(a - target) - Math.abs(b - target))
                .find((position) => Math.abs(position - target) <= near);
            sizes.value = sizesDrag(start, index, (snap ?? target) - from, min.value, collapsible.value);
        };

        // Keeps the new sizes, or goes back to the ones before the drag
        const onEnd = (index: number, cancelled: boolean): void => {
            dragging.value = false;
            if (start.length !== sizes.value.length) return;
            if (cancelled) sizes.value = [...start];
            else change(sizes.value, index, start);
        };

        // Moves the border by a share; a collapsed part opens to its least size, and none collapses
        const moveBy = (index: number, delta: number): void => {
            const growing = delta > 0 ? index : index + 1;
            const closed = !sizes.value[growing];
            const distance = closed ? Math.max(Math.abs(delta), min.value[growing]!) : Math.abs(delta);
            const next = sizesResize(sizes.value, index, Math.sign(delta) * distance, min.value);
            if (closed && next[growing]! < min.value[growing]! - SIZES_EPSILON) return;
            change(next, index);
        };

        // The two parts at the border share their space as they did at first
        const resetBorder = (index: number): void => {
            const both = sizes.value[index]! + sizes.value[index + 1]!;
            const first = initial.value[index]! / (initial.value[index]! + initial.value[index + 1]!);
            const least = Math.min(min.value[index]!, both / 2);
            const most = both - Math.min(min.value[index + 1]!, both / 2);
            const next = [...sizes.value];
            next[index] = Math.min(Math.max(both * first, least), most);
            next[index + 1] = both - next[index]!;
            change(next, index);
        };

        // Opens the collapsed part at the border, or collapses the one that can (the first, if both can)
        const toggleBorder = (index: number): void => {
            const closed = [index, index + 1].find((i) => collapsed.value[i]);
            if (closed !== undefined) return expand(closed);
            if (collapsible.value[index]) collapse(index, 1);
            else if (collapsible.value[index + 1]) collapse(index + 1, -1);
        };

    // #endregion

    // #region METHODS

        // Collapses a part; the nearest open part gets its space (side: which way to look first)
        const collapse = (part: number, side: -1 | 1 = 1): void => {
            if (!collapsible.value[part] || !sizes.value[part]) return;
            const openOn = (way: -1 | 1) => {
                for (let i = part + way; sizes.value[i] !== undefined; i += way) if (sizes.value[i]) return i;
                return undefined;
            };
            const taker = openOn(side) ?? openOn(side === 1 ? -1 : 1);
            if (taker === undefined) return;
            const next = [...sizes.value];
            next[taker]! += next[part]!;
            next[part] = 0;
            change(next, taker > part ? part : part - 1);
        };

        // Opens a collapsed part to the size it had, from the side that got its space first
        const expand = (part: number): void => {
            if (sizes.value[part] !== 0) return;
            const wanted = Math.max(opened[part]?.size ?? initial.value[part]!, min.value[part]!);
            const side = opened[part]?.side ?? 1;
            let next = [...sizes.value];
            for (const way of [side, -side]) {
                const missing = wanted - next[part]!;
                if (missing > SIZES_EPSILON) next = sizesResize(next, way === 1 ? part : part - 1, way * missing, min.value);
            }
            if (next[part]! < min.value[part]! - SIZES_EPSILON) return; // no room
            change(next, part);
        };

        // Back to the initial sizes, and forgets the stored ones
        const reset = (): void => {
            opened = [];
            sizes.value = [...initial.value];
            commit();
            if (storageKey.value && import.meta.client) localStorage.removeItem(storageKey.value);
        };

    // #endregion

    // #region BINDINGS

        // A share as whole percent
        const percent = (share: number) => Math.round(share * 100);

        // Props and events of the handle after part index
        const handle = (index: number) => {
            const floors = min.value.map((size, i) => collapsible.value[i] && (i === index || i === index + 1) ? 0 : size);
            return {
                orientation: orientation.value,
                value:       sizesPosition(sizes.value, index) * 100,
                min:         sizesPosition(sizesResize(sizes.value, index, -1, floors), index) * 100,
                max:         sizesPosition(sizesResize(sizes.value, index, 1, floors), index) * 100,
                valueText:   `${percent(sizes.value[index] ?? 0)} % / ${percent(sizes.value[index + 1] ?? 0)} %`,
                onStart,
                onMove:      (offset: number) => onMove(index, offset),
                onEnd:       (cancelled: boolean) => onEnd(index, cancelled),
                onStep:      (direction: -1 | 1, big: boolean) => moveBy(index, direction * (options.step ?? 0.02) * (big ? 5 : 1)),
                onJump:      (direction: -1 | 1) => moveBy(index, direction),
                onReset:     () => resetBorder(index),
                onToggle:    () => toggleBorder(index),
            };
        };

        // Attributes of a part: its size (animated, except while dragging); a collapsed one cannot be reached with Tab
        const part = (index: number) => {
            return {
                style: { flex: `${sizes.value[index] ?? 0} 1 0px`, minWidth: 0, minHeight: 0 },
                class: dragging.value ? '' : 'motion-safe:transition-[flex] motion-safe:duration-300 motion-safe:ease-out',
                inert: !!collapsed.value[index],
            };
        };

    // #endregion

    // another key, or another number of parts
    watch([storageKey, () => initial.value.length], () => {
        opened = [];
        sizes.value = readStored();
    });

    return { sizes: readonly(sizes), dragging: readonly(dragging), collapsed, handle, part, collapse, expand, reset };
}
