<!-- @version 1.0.0 (MotionSwap, see utils/componentVersions.ts) -->
<script setup lang="ts">
    // Replaces its content with an animation when swapKey changes: the old one leaves, the new one comes, and the size moves from
    // one to the other, so what is below does not jump. What sticks out (focus rings, shadows) is cut off only meanwhile. The
    // moves run with the Web Animations API, so a change midway goes on from where things are
    const props = defineProps({
        // motion
        effect:       { type: String as PropType<SwapEffect>, default: 'fade', required: false },              // fade, slide, zoom, flip or none (only the size moves)
        direction:    { type: String as PropType<SwapDirection>, default: 'auto', required: false },           // forward or back; auto: by order, or numbers by their size
        order:        { type: Array as PropType<SwapKey[]>, default: () => [], required: false },              // all keys in their order, for the direction and for swipe
        vertical:     { type: Boolean, default: false,      required: false },                                 // slide and flip go up and down
        together:     { type: Boolean, default: false,      required: false },                                 // the new one comes while the old one leaves (not with flip)
        duration:     { type: Number,  default: 300,        required: false },                                 // ms the new one takes to come; the old one leaves in half of it
        inline:       { type: Boolean, default: false,      required: false },                                 // in a line of text or a button: as wide as the content, and the width moves too

        // content
        keep:         { type: Boolean, default: false,      required: false },                                 // contents that were shown stay in memory with their fields and scroll position
        keepMax:      { type: Number,  default: 0,          required: false },                                 // how many of them at most (0: all)
        keepHeight:   { type: Boolean, default: false,      required: false },                                 // never lower than the highest one so far
        toTop:        { type: Boolean, default: false,      required: false },                                 // scrolls to the start of the new content when it is out of sight
        contentClass: { type: String,  default: '',         required: false },                                 // classes of the element around the content

        // use
        swipe:        { type: Boolean, default: false,      required: false },                                 // a finger moved left or right goes to the next or the previous key of order
        focus:        { type: String as PropType<SwapFocus>, default: 'auto', required: false },               // the new content gets the focus: auto (the old one had it), always or never
        announce:     { type: String,  default: '',         required: false },                                 // what screen readers say when it changes, e.g. "Step 2 of 3"
    });

    const swapKey = defineModel<SwapKey>('swapKey', { required: true }); // a new value means new content (v-model only for swipe)

    const emit = defineEmits<{
        (e: 'change', key: SwapKey, previous: SwapKey): void;   // the swap begins
        (e: 'swapped', key: SwapKey): void;                     // the swap is over
        (e: 'swipe', direction: 'forward' | 'back'): void;      // swipe: a finger went that way
    }>();

    const box = useTemplateRef<HTMLElement>('box');

    const tag = computed(() => props.inline ? 'span' : 'div');
    const isTogether = computed(() => props.together && props.effect !== 'flip');

    let direction: 1 | -1 = 1;
    watch(swapKey, (key, previous) => {
        direction = props.direction === 'auto' ? swapDirection(key, previous, props.order) : props.direction === 'back' ? -1 : 1;
        emit('change', key, previous);
    });

    // #region MOVE

        const SPARE = 100; // ms: when the browser sends no end of an animation (a hidden tab), a timer ends it

        const moves = new WeakMap<Element, Animation>();                        // the running move of a content
        const scrolled = new WeakMap<Element, Map<Element, [number, number]>>(); // keep: the scroll positions in it
        let sizing: Animation | null = null;
        let held: { width: number; height: number } | null = null;              // the size from before the swap
        let highest = { width: 0, height: 0 };                                  // keepHeight: the highest one so far, at this width
        let hadFocus = false;

        const isStill = () => motionReduced() || props.duration <= 0;
        const sizeOf = (element: HTMLElement) => {
            const style = getComputedStyle(element);
            return { width: parseFloat(style.width) || 0, height: parseFloat(style.height) || 0 };
        };

        // Animates a content from where it is now, or from a given place; then calls done, in any case once
        const move = (element: HTMLElement, from: Keyframe | null, to: Keyframe, time: number, easing: string, done: () => void) => {
            const { opacity, transform } = getComputedStyle(element);
            const start = from ?? { opacity, transform };
            moves.get(element)?.cancel();
            const animation = element.animate([start, to], { duration: time, easing, fill: 'both' });
            moves.set(element, animation);
            const timer = setTimeout(() => finish(), time + SPARE);
            const finish = () => {
                clearTimeout(timer);
                animation.onfinish = null;
                done();
            };
            animation.onfinish = finish;
        };

        // The box keeps its size until the new content is there
        const hold = () => {
            if (!box.value) return;
            held = sizeOf(box.value);
            sizing?.cancel();
            sizing = null;
            if (props.keepHeight) {
                if (highest.width !== Math.round(held.width)) highest = { width: Math.round(held.width), height: 0 }; // another width, other heights
                highest.height = Math.max(highest.height, held.height);
                box.value.style.minHeight = `${highest.height}px`;
            }
            Object.assign(box.value.style, { height: `${held.height}px`, width: props.inline ? `${held.width}px` : '', overflow: 'clip', overflowClipMargin: '0.25rem' });
        };

        // The size follows the content again
        const release = () => {
            sizing?.cancel();
            sizing = held = null;
            if (box.value) Object.assign(box.value.style, { height: '', width: '', overflow: '', overflowClipMargin: '' });
        };

        // The size moves from the held one to that of the new content
        const resize = () => {
            if (!box.value || !held) return;
            Object.assign(box.value.style, { height: '', width: '' });
            const to = sizeOf(box.value);
            const frameOf = (size: { width: number; height: number }): Keyframe => ({ height: `${size.height}px`, flexShrink: 0, ...(props.inline && { width: `${size.width}px` }) });
            if (!isStill()) sizing = box.value.animate([frameOf(held), frameOf(to)], { duration: props.duration, easing: COLLAPSE_EASING, fill: 'both' });
        };

    // #endregion

    // #region FOCUS AND SCROLL

        // Remembers where the scrollable parts of a content are (they forget it when they leave the page)
        const saveScroll = (element: Element) => {
            const places = [element, ...element.querySelectorAll('*')].filter((part) => part.scrollTop || part.scrollLeft);
            scrolled.set(element, new Map(places.map((part) => [part, [part.scrollLeft, part.scrollTop]])));
        };

        // Gives the focus to the new content, to the element in it marked with data-swap-focus if there is one
        const moveFocus = (element: HTMLElement) => {
            const isLost = hadFocus && (!document.activeElement || document.activeElement === document.body);
            hadFocus = false;
            if (props.focus === 'never' || (props.focus === 'auto' && !isLost)) return;
            const target = element.querySelector<HTMLElement>('[data-swap-focus]') ?? element;
            if (target === element) element.tabIndex = -1;
            target.focus({ preventScroll: true });
        };

        // Shows the start of the new content when it was scrolled out of sight
        const showStart = () => {
            if (!props.toTop || !box.value) return;
            let scroller = box.value.parentElement;
            while (scroller && !/auto|scroll/.test(getComputedStyle(scroller).overflowY)) scroller = scroller.parentElement;
            const top = scroller && scroller !== document.documentElement && scroller !== document.body ? scroller.getBoundingClientRect().top : 0;
            if (box.value.getBoundingClientRect().top < top) box.value.scrollIntoView({ block: 'start', behavior: 'instant' });
        };

    // #endregion

    // #region HOOKS of the transition

        const onBeforeLeave = (content: Element) => {
            const element = content as HTMLElement;
            hadFocus = element.contains(document.activeElement);
            if (props.keep) saveScroll(element);
            hold();
            element.inert = true;
            // out of the way, in the same place
            if (isTogether.value) Object.assign(element.style, { position: 'absolute', top: '0', left: '0', width: `${element.offsetWidth}px` });
        };

        const onLeave = (content: Element, done: () => void) => {
            if (isStill() || props.effect === 'none') return done();
            const { leave } = swapFrames(props.effect, direction, { vertical: props.vertical, together: isTogether.value });
            move(content as HTMLElement, null, leave, isTogether.value ? props.duration : props.duration / 2, isTogether.value ? COLLAPSE_EASING : 'ease-in', done);
        };

        // Gone; a kept one has to be as new when it comes back
        const onAfterLeave = (content: Element) => {
            moves.get(content)?.cancel();
            moves.delete(content);
            Object.assign((content as HTMLElement).style, { position: '', top: '', left: '', width: '' });
        };

        const onBeforeEnter = (content: Element) => { (content as HTMLElement).inert = false; };

        const onEnter = (content: Element, done: () => void) => {
            const element = content as HTMLElement;
            for (const [part, [left, top]] of scrolled.get(element) ?? []) {
                part.scrollLeft = left;
                part.scrollTop = top;
            }
            resize();
            showStart();
            moveFocus(element);
            if (isStill()) return done();
            const { enter } = props.effect === 'none' ? { enter: {} } : swapFrames(props.effect, direction, { vertical: props.vertical, together: isTogether.value });
            move(element, { opacity: 1, transform: 'none', ...enter }, { opacity: 1, transform: 'none' }, props.duration, COLLAPSE_EASING, done);
        };

        const onAfterEnter = (content: Element) => {
            moves.get(content)?.cancel();
            moves.delete(content);
            release();
            emit('swapped', swapKey.value);
        };

        const transition = computed(() => ({
            css: false, mode: isTogether.value ? 'default' as const : 'out-in' as const,
            onBeforeLeave, onLeave, onAfterLeave, onBeforeEnter, onEnter, onAfterEnter,
        }));

    // #endregion

    // #region SWIPE

        const SWIPE_LENGTH = 50; // px

        // Goes to the neighbour in the order
        const go = (way: 'forward' | 'back') => {
            emit('swipe', way);
            const next = props.order[props.order.indexOf(swapKey.value) + (way === 'forward' ? 1 : -1)];
            if (props.order.includes(swapKey.value) && next !== undefined) swapKey.value = next;
        };

        // Whether something under the finger uses the move itself: a slider, a text field or a part that scrolls sideways
        const isTaken = (target: EventTarget | null) => {
            for (let part = target as HTMLElement | null; part && part !== box.value; part = part.parentElement) {
                if (part.matches('input, textarea, select, [role=slider], [data-no-swipe]')) return true;
                if (part.scrollWidth > part.clientWidth && /auto|scroll/.test(getComputedStyle(part).overflowX)) return true;
            }
            return false;
        };

        let isOurs = false;
        useSwipe(computed(() => props.swipe ? box.value : null), {
            threshold: SWIPE_LENGTH,
            onSwipeStart: (event) => { isOurs = !isTaken(event.target); },
            onSwipeEnd: (_, way) => { if (isOurs && (way === 'left' || way === 'right')) go(way === 'left' ? 'forward' : 'back'); },
        });

    // #endregion
</script>

<template>
    <component :is="tag" ref="box" class="relative" :class="inline ? 'inline-grid max-w-full' : 'flow-root min-w-0'">
        <Transition v-if="keep" v-bind="transition">
            <KeepAlive :max="keepMax || undefined">
                <MotionSwapPane :key="swapKey" :name="swapKey" class="w-full min-w-0 outline-none" :class="contentClass">
                    <template v-for="(_, name) in $slots" :key="name" #[name]="scope"><slot :name="name" v-bind="scope"/></template>
                </MotionSwapPane>
            </KeepAlive>
        </Transition>

        <Transition v-else v-bind="transition">
            <component :is="tag" :key="swapKey" class="outline-none" :class="[inline ? 'block w-max max-w-full' : 'w-full min-w-0', contentClass]">
                <slot v-if="$slots[String(swapKey)]" :name="String(swapKey)" :current="swapKey"/>
                <slot v-else :current="swapKey"/>
            </component>
        </Transition>

        <span v-if="announce" class="sr-only" role="status">{{ announce }}</span>
    </component>
</template>
