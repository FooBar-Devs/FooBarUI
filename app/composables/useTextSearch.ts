// Searching inside a part of the page: marks the matches, goes from one to the next, and follows changes of the content.
//
//     const area = useTemplateRef<HTMLElement>('area');
//     const { query, count, current, next, previous } = useTextSearch(area);
//
// ContainersTextSearch is this with a search bar. The field of the search must not be inside the element.

const TYPING_DELAY = 120;       // ms without a change before the search runs again

export type TextSearchOptions = MarkTextOptions & {
    active?: boolean;           // false: nothing is marked (a closed search bar)
};

export function useTextSearch(root: Readonly<Ref<HTMLElement | null>>, options: MaybeRefOrGetter<TextSearchOptions> = {}, query: Ref<string> = ref('')) {
    const marks = shallowRef<TextMarks | null>(null);
    const current = ref(-1);    // place of the current match, -1 without one

    const count = computed(() => marks.value?.count ?? 0);
    const limited = computed(() => marks.value?.limited ?? false);
    const invalid = computed(() => marks.value?.invalid ?? false);

    let timer: ReturnType<typeof setTimeout> | undefined;
    let typed = false;          // the waiting search is for a new query, not for changed content

    const observer = import.meta.client ? new MutationObserver(() => schedule(false)) : null;

    // Takes the marks away
    const clear = (): void => {
        clearTimeout(timer);
        timer = undefined;
        observer?.disconnect();
        marks.value?.clear();
        marks.value = null;
        current.value = -1;
    };

    // The match to begin with: the one that was current or the next after it, else the first one from the top of what is seen
    const startIndex = (ranges: Range[], before: Range | undefined, beforeIndex: number): number => {
        if (!ranges.length) return -1;
        if (before && !before.collapsed && root.value?.contains(before.startContainer)) {
            const at = ranges.findIndex((range) => range.compareBoundaryPoints(Range.START_TO_START, before) >= 0);
            return at === -1 ? 0 : at;
        }
        // its text was written again: the same number
        if (beforeIndex >= 0) return Math.min(beforeIndex, ranges.length - 1);
        const top = Math.max(0, ...scrollersOf(ranges[0]!.startContainer).map((scroller) => scrollerBox(scroller).top));
        return Math.max(0, ranges.findIndex((range) => range.getBoundingClientRect().top >= top));
    };

    // Searches now; scrolls to the match only when the query is new, not when the content has changed
    const refresh = (scroll = true): void => {
        const beforeIndex = current.value;
        const before = marks.value?.ranges[beforeIndex];
        // the old marks stay until the new ones are found, so that before keeps its place
        const { active = true, ...rest } = toValue(options);
        const element = root.value;
        if (!active || !element || !query.value.trim()) return clear();

        if (!canHighlight()) marks.value?.clear();
        const next = markText(element, query.value, rest);
        const index = startIndex(next.ranges, before, beforeIndex);
        clear();
        marks.value = next;
        current.value = index;
        next.show(index, { scroll });
        observer?.observe(element, {
            childList: true, characterData: true, subtree: true, attributes: true, attributeFilter: ['open', 'hidden', 'inert'],
        });
    };

    // Searches after a pause in typing or in changes of the content
    const schedule = (isTyped: boolean): void => {
        typed = isTyped || (typed && timer !== undefined);
        clearTimeout(timer);
        timer = setTimeout(() => {
            timer = undefined;
            refresh(typed);
        }, TYPING_DELAY);
    };

    // Makes this match the current one and scrolls to it; past the last one it starts again
    const show = (index: number): void => {
        if (!count.value) return;
        current.value = (index + count.value) % count.value;
        marks.value!.show(current.value);
    };

    // Goes so many matches on. What still waits is searched first; a new query then begins with its own first match
    const step = (by: number): void => {
        if (timer !== undefined) {
            const isNew = typed;
            refresh(isNew);
            if (isNew) return;
        }
        show(current.value + by);
    };
    const next = (): void => step(1);
    const previous = (): void => step(-1);

    watch(query, () => schedule(true));
    watch([root, () => STRINGIFY(toValue(options))], () => refresh(), { flush: 'post' });
    onBeforeUnmount(clear);

    return {
        query, count, limited, invalid,
        current: readonly(current),
        ranges: computed(() => marks.value?.ranges ?? []),
        next, previous, show, refresh, clear,
    };
}
