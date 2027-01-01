<!-- @version 0.1.0 (MotionCollapse, work in progress, see utils/componentVersions.ts) -->
<script setup lang="ts">
    // Animated show / hide of its content (height and opacity). Closed, the element is display: none, so it takes no
    // space and the parent's gap does not apply to it. While open / closed are animating, a margin of the parent's gap
    // animates with it, so the siblings move smoothly instead of jumping by the gap. The animation is a plain CSS
    // transition between two class states, so toggling again midway continues from where it is (no jumps).
    // Content is clipped only while animating or closed: open, overhangs (focus rings, error messages with a negative
    // margin, shadows) stay visible.
    const props = defineProps({
        expanded: { type: Boolean, default: false, required: false }, // open or closed
    });

    const DURATION = 300;   // ms, matches duration-300 below

    type Gap = { side: 'marginTop' | 'marginBottom'; size: number };

    const root = ref<HTMLElement | null>(null);
    // the content is rendered from the first opening on and then kept (form fields keep their state and validation)
    const revealed = ref(props.expanded);
    const shown = ref(props.expanded);      // open look (full height, visible)
    const hidden = ref(!props.expanded);    // display: none, once a close has finished
    const gap = ref<Gap | null>(null);
    const clipped = ref(!props.expanded);   // overflow hidden (animating or closed)

    let frame = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;

    // inline styles: display: none when closed, the gap margin while it is (becoming) closed
    const rootStyle = computed(() => {
        if (hidden.value) return { display: 'none' };
        return gap.value ? { [gap.value.side]: shown.value ? '0px' : `${-gap.value.size}px` } : {};
    });

    // Whether an element is laid out (not display: none)
    function isShown(el: Element | null): boolean {
        return !!el && getComputedStyle(el).display !== 'none';
    }

    // The parent's row gap next to this element: before it when a shown sibling precedes it, else after it; null when
    // the parent has no vertical gap or the element has no shown neighbour
    function parentGap(el: HTMLElement): Gap | null {
        const parent = el.parentElement;
        if (!parent) return null;
        const style = getComputedStyle(parent);
        const flexRow = style.display.includes('flex') && style.flexDirection.startsWith('row');
        const size = parseFloat(style.rowGap);
        if (flexRow || !size) return null;
        let previous = el.previousElementSibling;
        while (previous && !isShown(previous)) previous = previous.previousElementSibling;
        if (previous) return { side: 'marginTop', size };
        let next = el.nextElementSibling;
        while (next && !isShown(next)) next = next.nextElementSibling;
        return next ? { side: 'marginBottom', size } : null;
    }

    // Whether the user asked for less motion (the system setting, or the app's animations turned off)
    function reducedMotion(): boolean {
        return motionReduced();
    }

    // Hides the element once a close has finished (also when no transitionend comes, e.g. inside a hidden tab)
    function finishClose(): void {
        clearTimeout(timer);
        if (!props.expanded) hidden.value = true;
    }

    // An open has finished: stop clipping
    function finishOpen(): void {
        clearTimeout(timer);
        if (props.expanded) clipped.value = false;
    }

    // Opens: from display: none it first shows the closed state, then moves to the open one in the next frame
    async function open(): Promise<void> {
        revealed.value = true;
        clipped.value = true;
        if (hidden.value && root.value) {
            gap.value = parentGap(root.value);
            hidden.value = false;
            await nextTick();
            void root.value?.offsetHeight;   // lay out the closed state, so the transition starts from it
        }
        if (reducedMotion()) {
            shown.value = true;
            return finishOpen();
        }
        frame = requestAnimationFrame(() => { shown.value = true; });
        timer = setTimeout(finishOpen, DURATION + 50);
    }

    // Closes: animates to the closed state, then display: none
    function close(): void {
        if (root.value && !hidden.value) gap.value = parentGap(root.value);
        clipped.value = true;
        shown.value = false;
        if (reducedMotion()) return finishClose();
        timer = setTimeout(finishClose, DURATION + 50);
    }

    // The open / close transition ended (height is the last property to finish)
    function onTransitionEnd(event: TransitionEvent): void {
        if (event.target !== root.value || event.propertyName !== 'grid-template-rows') return;
        if (props.expanded) finishOpen();
        else finishClose();
    }

    watch(() => props.expanded, (expanded) => {
        cancelAnimationFrame(frame);
        clearTimeout(timer);
        if (expanded) void open();
        else close();
    });

    onBeforeUnmount(() => {
        cancelAnimationFrame(frame);
        clearTimeout(timer);
    });
</script>

<template>
    <div ref="root"
        class="grid transition-[grid-template-rows,opacity,margin] duration-300 ease-[cubic-bezier(0.22,0.75,0.2,1)] motion-reduce:transition-none"
        :class="shown ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'"
        :style="rootStyle" :inert="!expanded" :aria-hidden="!expanded"
        @transitionend="onTransitionEnd">
        <!-- min-w-0: the content may be narrower than its text (truncated rows), not pushed wider -->
        <div class="min-h-0 min-w-0" :class="{ 'overflow-hidden': clipped }"><slot v-if="revealed"/></div>
    </div>
</template>
