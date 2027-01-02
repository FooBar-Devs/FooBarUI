// The carousel of ContainersMediaGallery: a track that scrolls sideways and snaps, so a swipe is the browser's own. The
// index is the first one in view; the track follows it, and it follows the track once the scrolling has settled
export function useMediaCarousel(track: Ref<HTMLElement | null>, index: Ref<number>, options: {
    enabled: () => boolean;     // the layout is a carousel with something to turn
    count: () => number;
    perView: () => number;      // how many are in view
    measured: () => boolean;    // the width is known, so perView is final
    loop: () => boolean;
    autoplay: () => number;     // seconds (0: never)
    paused: () => boolean;
    preload: () => boolean;     // the neighbours may load
}) {
    const SETTLED_MS = 120;     // no scrolling for this long: a swipe has stopped
    const ARRIVED_MS = 1000;    // the same for a scroll from code, which may stutter on a busy page

    const seen = reactive(new Set<number>()); // once shown (or next to it) they stay, so nothing loads twice
    let target: number | null = null;  // where a scroll from code is going (null: the track is moved by hand)
    let settleTimer: ReturnType<typeof setTimeout> | undefined;
    let turnTimer: ReturnType<typeof setTimeout> | undefined;

    const lastIndex = computed(() => Math.max(0, options.count() - (options.enabled() ? options.perView() : 1)));
    // turning by itself now: without loop it stops at the last
    const turning = computed(() => options.enabled() && options.autoplay() > 0 && !options.paused() && (options.loop() || index.value < lastIndex.value));

    // Whether this one is in view
    const inView = (position: number): boolean => {
        return position >= index.value && position < index.value + options.perView();
    };

    // Shows this one as the first in view, or the nearest that can be
    const goTo = (position: number): void => {
        index.value = Math.min(lastIndex.value, Math.max(0, position));
    };

    // Shows the next (1) or previous (-1) one: round the end, or stopping there without loop
    const step = (by: number): void => {
        const places = lastIndex.value + 1;
        goTo(options.loop() ? (index.value + by + places) % places : index.value + by);
    };

    // The distance between two neighbours in px
    const stride = (): number => {
        const [first, second] = track.value?.children ?? [];
        return first && second ? (second as HTMLElement).offsetLeft - (first as HTMLElement).offsetLeft : 0;
    };

    // Scrolls the track to the index: smoothly to a neighbour, at once to the others
    const follow = (instant = false): void => {
        const element = track.value;
        const distance = stride();
        if (!element || !distance || !options.enabled()) return;
        const left = Math.min(index.value * distance, element.scrollWidth - element.clientWidth);
        if (Math.abs(element.scrollLeft - left) < 2) return;
        target = left;
        const near = Math.abs(element.scrollLeft - left) < distance * 1.5;
        element.scrollTo({ left, behavior: instant || !near || motionReduced() ? 'instant' : 'smooth' });
    };

    // The first one in view by where the track is (at its end: the last place, which may be cut by the peek)
    const placeOfTrack = (): number => {
        const element = track.value;
        const distance = stride();
        if (!element || !distance) return index.value;
        if (element.scrollLeft >= element.scrollWidth - element.clientWidth - 2) return lastIndex.value;
        return Math.min(lastIndex.value, Math.round(element.scrollLeft / distance));
    };

    // The track has stopped: the index is where it stopped
    const settle = (): void => {
        target = null;
        if (options.enabled()) index.value = placeOfTrack();
    };

    // The track is taken by hand, also in the middle of a scroll from code
    const onGrab = (): void => { target = null; };

    // A swipe passes over the track: what it reaches is rendered at once, the index waits for the end
    const onScroll = (): void => {
        if (!options.enabled()) return;
        const place = placeOfTrack();
        for (let position = place; position < place + options.perView(); position++) seen.add(position);
        clearTimeout(settleTimer);
        // a scroll from code follows the index, so it does not set it on the way
        if (target !== null && track.value && Math.abs(track.value.scrollLeft - target) < 2) { target = null; return; }
        settleTimer = setTimeout(settle, target === null ? SETTLED_MS : ARRIVED_MS);
    };

    // an index from outside or a shorter list never leaves the carousel past the end
    watch([index, lastIndex, options.measured, options.count], () => {
        const count = options.count();
        if (!count) return;
        const last = options.measured() ? lastIndex.value : count - 1;
        const valid = Math.min(last, Math.max(0, Math.trunc(index.value) || 0));
        if (valid !== index.value) index.value = valid;
    }, { immediate: true });

    // what is in view, and its neighbours when they may load
    watch([index, options.perView, options.count, options.preload], () => {
        const count = options.count();
        const around = options.preload() ? 1 : 0;
        for (let position = index.value - around; position < index.value + options.perView() + around; position++) {
            if (position >= 0 && position < count) seen.add(position);
            else if (options.loop() && count) seen.add((position + count) % count);
        }
    }, { immediate: true });

    watch(index, () => follow(), { flush: 'post' });
    watch([options.enabled, options.perView], () => follow(true), { flush: 'post' });
    useResizeObserver(track, () => follow(true));

    // a turn by hand starts the wait again
    watch([turning, index, options.autoplay], () => {
        clearTimeout(turnTimer);
        if (turning.value) turnTimer = setTimeout(() => { if (!motionReduced()) step(1); }, options.autoplay() * 1000);
    }, { immediate: true });

    onBeforeUnmount(() => { clearTimeout(settleTimer); clearTimeout(turnTimer); });

    return { seen, lastIndex, turning, inView, goTo, step, onScroll, onGrab };
}
