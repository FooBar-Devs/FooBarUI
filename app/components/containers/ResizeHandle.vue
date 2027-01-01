<!-- @version 0.1.0 (ContainersResizeHandle, work in progress, see utils/componentVersions.ts) -->
<script setup lang="ts">
    // A handle between two parts that moves their border: dragged (move: the pixels since the last move, one per
    // animation frame) or with the arrow keys (step: -1 or 1; Shift for a bigger step is the parent's choice). A
    // vertical handle stands between columns, a horizontal one between rows
    const props = defineProps({
        orientation: { type: String as PropType<'vertical' | 'horizontal'>, default: 'horizontal', required: false }, // the handle's own direction
        label:       { type: String, required: true },                                                                 // aria-label and tooltip
        value:       { type: Number, default: 50, required: false },                                                   // the first part's share in percent (aria-valuenow)
    });
    const emit = defineEmits<{
        (e: 'move', delta: number): void;
        (e: 'step', direction: -1 | 1, big: boolean): void;
    }>();

    const dragging = ref(false);
    let last = 0;
    let pending = 0;
    let frame = 0;

    const vertical = computed(() => props.orientation === 'vertical');

    // The pointer's position along the move
    function positionOf(event: PointerEvent): number {
        return vertical.value ? event.clientX : event.clientY;
    }

    // Starts dragging (the handle keeps the pointer)
    function onPointerDown(event: PointerEvent): void {
        if (event.button !== 0) return;
        event.preventDefault();
        (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
        dragging.value = true;
        last = positionOf(event);
    }

    // Collects the movement and passes it on once per frame
    function onPointerMove(event: PointerEvent): void {
        if (!dragging.value) return;
        const position = positionOf(event);
        pending += position - last;
        last = position;
        if (frame) return;
        frame = requestAnimationFrame(() => {
            frame = 0;
            const delta = pending;
            pending = 0;
            if (delta) emit('move', delta);
        });
    }

    // Ends dragging
    function onPointerUp(event: PointerEvent): void {
        if (!dragging.value) return;
        dragging.value = false;
        (event.currentTarget as HTMLElement).releasePointerCapture(event.pointerId);
    }

    // The arrow keys move the border a step (the ones along the handle's move)
    function onKeydown(event: KeyboardEvent): void {
        const back = vertical.value ? 'ArrowLeft' : 'ArrowUp';
        const forward = vertical.value ? 'ArrowRight' : 'ArrowDown';
        if (event.key !== back && event.key !== forward) return;
        event.preventDefault();
        emit('step', event.key === back ? -1 : 1, event.shiftKey);
    }

    onBeforeUnmount(() => {
        if (frame) cancelAnimationFrame(frame);
    });
</script>

<template>
    <!-- a wide grab area around a thin line that shows on hover, focus and while dragging -->
    <div role="separator" tabindex="0" :aria-orientation="orientation" :aria-label="label" :aria-valuenow="Math.round(value)"
        aria-valuemin="0" aria-valuemax="100" v-tip="label"
        class="group/handle relative flex-center shrink-0 touch-none outline-none"
        :class="[
            // between columns or between rows
            vertical ? 'w-3 self-stretch cursor-col-resize' : 'h-3 w-full cursor-row-resize',
        ]"
        @pointerdown="onPointerDown" @pointermove="onPointerMove" @pointerup="onPointerUp" @pointercancel="onPointerUp" @keydown="onKeydown">
        <span class="rounded-full transition-150 bg-UI-bg-dark/10 dark:bg-UI-bg-light/10
            group-hover/handle:bg-UI-primary-light dark:group-hover/handle:bg-UI-primary-dark
            group-focus-visible/handle:bg-UI-primary-light dark:group-focus-visible/handle:bg-UI-primary-dark"
            :class="[
                // the line's direction, and the dragging colour
                vertical ? 'w-0.5 h-8' : 'h-0.5 w-8',
                { 'bg-UI-primary-light! dark:bg-UI-primary-dark!': dragging },
            ]" aria-hidden="true"/>
    </div>
</template>
