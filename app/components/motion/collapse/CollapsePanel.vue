<!-- @version-of MotionCollapse (versioned with its parent, see utils/componentVersions.ts) -->
<script setup lang="ts">
    // The moving part. Closed it is display: none (or shows its first lines: peek), so it takes no space and the parent's gap
    // does not apply to it; on the way a margin takes the gap away bit by bit, so the siblings do not jump. The size is animated
    // in pixels with the Web Animations API and is free again once it is open. A change midway goes on from where it is. Content
    // is clipped only while it moves or is closed: open, overhangs (focus rings, shadows) stay visible
    const props = defineProps({
        expanded:     { type: Boolean, default: false,      required: false },                                 // open or closed
        horizontal:   { type: Boolean, default: false,      required: false },                                 // the width moves, not the height
        effect:       { type: String as PropType<CollapseEffect>, default: 'fade', required: false },          // fade, slide or none
        duration:     { type: Number as PropType<number | null>, default: null, required: false },             // ms (default: by the distance)
        peek:         { type: [Number, String] as PropType<number | string>, default: '', required: false },   // closed it still shows this much: lines, or a CSS size
        adapt:        { type: Boolean, default: false,      required: false },                                 // the height also follows changes of the content smoothly
        appear:       { type: Boolean, default: false,      required: false },                                 // opens with the animation when it is mounted open
        render:       { type: String as PropType<CollapseRender>, default: 'lazy', required: false },          // lazy, always or open
        searchable:   { type: Boolean, default: false,      required: false },                                 // the browser's search finds closed content
        contentClass: { type: String,  default: '',         required: false },                                 // classes of the element around the content
    });
    const emit = defineEmits<{
        (e: 'opened'): void;
        (e: 'closed'): void;
        (e: 'reveal'): void;                    // something inside has to be seen (found by a search, focused)
        (e: 'short', isShort: boolean): void;   // peek: all of it fits anyway
    }>();

    const FADE = '2.5rem'; // the pale edge of a peek

    const root = useTemplateRef<HTMLElement>('root');
    const inner = useTemplateRef<HTMLElement>('inner');

    const axis = computed(() => props.horizontal ? 'width' : 'height');
    const peekSize = computed(() => typeof props.peek === 'number' ? (props.peek > 0 ? `${props.peek}lh` : '') : props.peek);

    const isLaidOpen = ref(props.expanded && !props.appear);    // laid out in full (also while it moves)
    const isMoving = ref(false);
    const isShort = ref(false);
    const gap = ref<CollapseGap | null>(null);
    const isRendered = ref(props.expanded);
    const hasContent = computed(() => isRendered.value || props.render === 'always' || props.searchable || !!peekSize.value);

    const isClosed = computed(() => !isLaidOpen.value && !isMoving.value);
    const isPeeking = computed(() => !!peekSize.value && !isShort.value);

    const rootStyle = computed(() => {
        const mask = isPeeking.value && !props.horizontal && { maskImage: `linear-gradient(to bottom, black calc(100% - min(${FADE}, 50%)), transparent)`, maskRepeat: 'no-repeat' };
        if (isMoving.value) return { overflow: 'hidden', ...mask };
        if (!isClosed.value || (peekSize.value && isShort.value)) return {};
        if (peekSize.value) return { overflow: 'hidden', [axis.value]: peekSize.value, maskSize: '100% 100%', ...mask };
        if (props.searchable) return gap.value ? { [gap.value.side]: `${-gap.value.size}px` } : {};
        return { display: 'none' };
    });

    // #region MOVE

        let turns = 0;                              // only the last change goes on
        let animations: Animation[] = [];           // of the box and of the content in it
        let waitingFrom: number | null = null;      // a change that waits for the layout started from this size
        let goal = 0;                               // the open size that the animation counts with
        let endsAt = 0;
        let isInstant = true;                       // the next change is made at once (also those before the first paint)

        const sizeOf = (element: HTMLElement | null) => element ? parseFloat(getComputedStyle(element)[axis.value]) || 0 : 0;

        // The size when it is closed
        const closedSize = (): number => {
            if (!peekSize.value || !root.value) return 0;
            const before = root.value.style[axis.value];
            root.value.style[axis.value] = peekSize.value;
            const size = sizeOf(root.value);
            root.value.style[axis.value] = before;
            return size;
        };

        // The size it has now, also in the middle of a move
        const currentSize = () => waitingFrom ?? (isClosed.value && !peekSize.value ? 0 : sizeOf(root.value));

        const stopAnimations = () => {
            for (const animation of animations) animation.cancel();
            animations = [];
        };

        // The move is over: from now on the layout decides on the size
        const settle = async (isOpen: boolean, isSilent = false) => {
            isLaidOpen.value = isOpen;
            isMoving.value = false;
            waitingFrom = null;
            if (!isOpen && props.render === 'open') isRendered.value = false;
            const done = animations;
            await nextTick();
            for (const animation of done) animation.cancel(); // only now, so the old layout is never seen
            if (animations === done) animations = [];
            if (inner.value && !isMoving.value) inner.value.style.width = '';
            if (!isSilent) isOpen ? emit('opened') : emit('closed');
        };

        // Animates from a size to the open or the closed one. isPlain: only the size (the content has changed)
        const play = (from: number, isOpen: boolean, options: { time?: number; isPlain?: boolean } = {}) => {
            const box = root.value;
            if (!box || !inner.value) return;
            stopAnimations();
            inner.value.style.width = '';
            const open = goal = sizeOf(box);
            const closed = closedSize();
            const to = isOpen ? open : closed;

            // content without a height of its own (an overlay) still fades
            const isFlat = open - closed < 1;
            if (Math.abs(to - from) < 1 && !(isFlat && props.effect === 'fade' && !options.isPlain && !peekSize.value)) return void settle(isOpen, options.isPlain);

            // how much of it is open at this size
            const shareOf = (size: number) => options.isPlain || isFlat ? 1 : Math.min(Math.max((size - closed) / (open - closed), 0), 1);
            const frameAt = (size: number, share = shareOf(size)): Keyframe => ({
                [axis.value]: `${size}px`, flexShrink: 0,
                ...(props.effect === 'fade' && !peekSize.value && { opacity: share }),
                ...(gap.value && !peekSize.value && { [gap.value.side]: `${-gap.value.size * (1 - share)}px` }),
                ...(peekSize.value && { maskSize: `100% calc(100% + ${FADE} * ${share})` }),
            });
            const timing: KeyframeAnimationOptions = { duration: options.time ?? props.duration ?? collapseTime(Math.abs(to - from)), easing: COLLAPSE_EASING, fill: 'both' };
            endsAt = performance.now() + Number(timing.duration);

            // the content keeps its width, so its lines do not break anew on the way
            if (props.horizontal) inner.value.style.width = `${open}px`;
            animations = [box.animate(isFlat && !options.isPlain ? [frameAt(from, isOpen ? 0 : 1), frameAt(to, isOpen ? 1 : 0)] : [frameAt(from), frameAt(to)], timing)];
            if (props.effect === 'slide' && !peekSize.value && !options.isPlain) {
                const shiftAt = (size: number) => ({ transform: `translate${props.horizontal ? 'X' : 'Y'}(${size - open}px)` });
                animations.push(inner.value.animate([shiftAt(from), shiftAt(to)], timing));
            }
            const turn = turns;
            animations[0]!.onfinish = () => { if (turn === turns) void settle(isOpen, options.isPlain); };
        };

        // Opens or closes
        const change = async (isOpen: boolean, atOnce: boolean) => {
            const turn = ++turns;
            const from = currentSize();
            if (isOpen) isRendered.value = true;
            if (root.value) gap.value = collapseGap(root.value, props.horizontal);
            if (atOnce || motionReduced() || !root.value) return settle(isOpen);

            // laid out in full first, to know how large it is; nothing of it is painted yet
            waitingFrom = from;
            isLaidOpen.value = true;
            isMoving.value = true;
            await nextTick();
            if (turn !== turns) return;
            waitingFrom = null;
            play(from, isOpen);
        };

        watch(() => props.expanded, (isOpen) => {
            void change(isOpen, isInstant);
            isInstant = false;
        });

        onMounted(() => {
            if (props.searchable && root.value) gap.value = collapseGap(root.value, props.horizontal);
            if (props.appear && props.expanded) void change(true, false);
            requestAnimationFrame(() => { isInstant = false; });
        });
        onBeforeUnmount(() => {
            turns++;
            stopAnimations();
        });

    // #endregion

    // #region CONTENT: its size changes

        let shown = { width: 0, height: 0 }; // its last size

        // watched only when it matters: most of them stand still
        const watched = computed(() => props.adapt || peekSize.value || isMoving.value ? inner.value : null);
        useResizeObserver(watched, () => {
            if (!inner.value || !root.value) return;
            const last = shown;
            shown = { width: inner.value.offsetWidth, height: inner.value.offsetHeight };

            if (peekSize.value && !isMoving.value) {
                const fits = shown[axis.value] <= closedSize() + 1;
                if (fits !== isShort.value) {
                    isShort.value = fits;
                    emit('short', fits);
                }
            }
            if (props.horizontal || !shown.height || shown.height === last.height) return;

            // on the way to open: the goal moves
            if (isMoving.value) {
                if (props.expanded && animations.length && Math.abs(shown.height - goal) > 1) play(sizeOf(root.value), true, { time: Math.max(endsAt - performance.now(), 100) });
                return;
            }
            // open: from the last height to the new one, but not when the lines break anew or something in it moves by itself
            if (!props.adapt || !isLaidOpen.value || !last.height || last.width !== shown.width || motionReduced() || inner.value.querySelector('[data-collapse-moving]')) return;
            isMoving.value = true;
            turns++;
            play(last.height, true, { isPlain: true });
        });

    // #endregion

    // Opens without the animation, because something in it has to be seen now
    const revealNow = () => {
        isInstant = true;
        emit('reveal');
        void nextTick(() => { isInstant = false; });
    };

    // A search or the focus scrolls a closed peek to what is hidden in it
    const onScroll = () => {
        if (props.expanded || !peekSize.value || !root.value?.scrollTop) return;
        root.value.scrollTop = 0;
        revealNow();
    };

    defineExpose({ revealNow });
</script>

<template>
    <div ref="root" class="flow-root" :style="rootStyle" :hidden="searchable && !peekSize && isClosed ? ('until-found' as unknown as boolean) : undefined"
        :inert="isMoving && !expanded && !peekSize" :data-collapse-moving="isMoving ? '' : undefined" @beforematch="revealNow" @scroll="onScroll">
        <!-- min-w-0: the content may be narrower than its text (truncated rows), not pushed wider -->
        <div ref="inner" class="flow-root min-w-0" :class="contentClass"><slot v-if="hasContent"/></div>
    </div>
</template>
