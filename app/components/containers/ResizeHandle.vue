<!-- @version 1.0.0 (ContainersResizeHandle, see utils/componentVersions.ts) -->
<script setup lang="ts">
    // A handle between two parts that moves their border: dragged, or with the keyboard. It only says what the user does;
    // useResizeSizes (or the parent) keeps the sizes. A vertical handle stands between columns, a horizontal one between rows
    const props = defineProps({
        orientation: { type: String as PropType<'vertical' | 'horizontal'>, default: 'horizontal', required: false }, // the handle's own direction
        label:       { type: String,  required: true },                                                               // aria-label and tooltip
        hideTip:     { type: Boolean, default: false, required: false },                                              // no tooltip

        // the border's position in percent, and how far it can go (for screen readers)
        value:       { type: Number,  default: 50,    required: false },
        min:         { type: Number,  default: 0,     required: false },
        max:         { type: Number,  default: 100,   required: false },
        valueText:   { type: String,  default: '',    required: false }, // the value in words; empty = "50 %"

        // look & behaviour
        variant:     { type: String as PropType<'grip' | 'line'>, default: 'grip', required: false }, // a short line in a gap, or a hairline along the whole border
        showValue:   { type: Boolean, default: false, required: false },                              // shows the value while dragging
        disabled:    { type: Boolean, default: false, required: false },                              // cannot be moved or focused
    });
    const emit = defineEmits<{
        (e: 'start'): void;                                 // the drag begins (with the first movement, not the press)
        (e: 'move', offset: number): void;                  // px since the start of the drag, at most once per frame
        (e: 'end', cancelled: boolean): void;               // the drag is over; cancelled (Escape): go back to the sizes before
        (e: 'step', direction: -1 | 1, big: boolean): void; // arrow key (big: with Shift)
        (e: 'jump', direction: -1 | 1): void;               // Home / End: as far as it goes
        (e: 'reset'): void;                                 // double click
        (e: 'toggle'): void;                                // Enter: collapse or open a part
    }>();

    const pressed = ref(false); // the pointer holds the handle
    let moved = false;          // and has moved, so start was emitted
    let pointer = 0;
    let origin = 0;
    let offset = 0;
    let frame = 0;

    const vertical = computed(() => props.orientation === 'vertical');
    const text = computed(() => props.valueText || `${Math.round(props.value)} %`);

    // The pointer's position along the move
    const positionOf = (event: PointerEvent): number => vertical.value ? event.clientX : event.clientY;

    // Emits the latest movement
    const flushMove = (): void => {
        frame = 0;
        emit('move', offset);
    };

    // Lets go of the handle
    const release = (cancelled: boolean): void => {
        if (!pressed.value) return;
        window.removeEventListener('keydown', onDragKeydown, true);
        pressed.value = false;
        if (frame) {
            cancelAnimationFrame(frame);
            frame = 0;
            if (!cancelled) flushMove();
        }
        if (moved) emit('end', cancelled);
    };

    // Escape cancels the drag, and only that (a dialog around it stays open)
    const onDragKeydown = (event: KeyboardEvent): void => {
        if (event.key !== 'Escape') return;
        event.preventDefault();
        event.stopPropagation();
        release(true);
    };

    // Holds the handle (it keeps the pointer; a second finger is ignored)
    const onPointerDown = (event: PointerEvent): void => {
        if (props.disabled || pressed.value || event.button !== 0) return;
        event.preventDefault();
        try { (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId); } catch { /* not an active pointer (synthetic event) */ }
        pressed.value = true;
        moved = false;
        pointer = event.pointerId;
        origin = positionOf(event);
        window.addEventListener('keydown', onDragKeydown, true);
    };

    // Passes the movement on once per frame. It counts from the start, so the border stays under the pointer also after it
    // was held back at a limit
    const onPointerMove = (event: PointerEvent): void => {
        if (!pressed.value || event.pointerId !== pointer) return;
        offset = positionOf(event) - origin;
        if (!moved) {
            if (!offset) return;
            moved = true;
            emit('start');
        }
        frame ||= requestAnimationFrame(flushMove);
    };

    // The pointer is up, or the browser took it (pointercancel)
    const onPointerUp = (event: PointerEvent): void => {
        if (event.pointerId === pointer) release(false);
    };

    // The arrow keys along the move, Home, End and Enter
    const onKeydown = (event: KeyboardEvent): void => {
        if (props.disabled || pressed.value || event.ctrlKey || event.altKey || event.metaKey) return;
        const back = vertical.value ? 'ArrowLeft' : 'ArrowUp';
        const forward = vertical.value ? 'ArrowRight' : 'ArrowDown';
        if (event.key === back || event.key === forward) emit('step', event.key === back ? -1 : 1, event.shiftKey);
        else if (event.key === 'Home' || event.key === 'End') emit('jump', event.key === 'Home' ? -1 : 1);
        else if (event.key === 'Enter') emit('toggle');
        else return;
        event.preventDefault();
    };

    // Double click
    const onDoubleClick = (): void => {
        if (!props.disabled) emit('reset');
    };

    // disabled during a drag: the drag ends where it is
    watch(() => props.disabled, (disabled) => { if (disabled) release(false); });

    onBeforeUnmount(() => release(false));
</script>

<template>
    <div role="separator" :tabindex="disabled ? -1 : 0" :aria-disabled="disabled || undefined" :aria-orientation="orientation" :aria-label="label"
        :aria-valuenow="Math.round(value)" :aria-valuemin="Math.round(min)" :aria-valuemax="Math.round(max)" :aria-valuetext="text"
        v-tip="hideTip || pressed ? '' : label"
        class="group/handle relative shrink-0 outline-none select-none touch-none"
        :class="[
            // a gap with a short line, or a hairline
            variant === 'line'
                ? ['z-5 bg-UI-text-dark/10 dark:bg-UI-text-light/10', vertical ? 'w-px self-stretch' : 'h-px w-full']
                : ['flex-center', vertical ? 'w-3 self-stretch' : 'h-3 w-full'],

            // cursor
            disabled
                ? (variant === 'line' ? 'cursor-default' : 'opacity-25 cursor-not-allowed')
                : (vertical ? 'cursor-col-resize' : 'cursor-row-resize'),
        ]"
        @pointerdown="onPointerDown" @pointermove="onPointerMove" @pointerup="onPointerUp" @pointercancel="onPointerUp"
        @keydown="onKeydown" @dblclick="onDoubleClick">
        <!-- LINE: a wider grab area over the hairline, highlighted on hover, focus and while dragging -->
        <span v-if="variant === 'line'" class="absolute transition-300" aria-hidden="true"
            :class="[
                vertical ? 'inset-y-0 -left-1 -right-1' : 'inset-x-0 -top-1 -bottom-1',
                pressed ? 'bg-UI-primary-light/60 dark:bg-UI-primary-dark/60' : '',
                disabled ? '' : 'group-hover/handle:bg-UI-primary-light/40 dark:group-hover/handle:bg-UI-primary-dark/40 group-focus-visible/handle:bg-UI-primary-light/60 dark:group-focus-visible/handle:bg-UI-primary-dark/60',
            ]"/>

        <!-- GRIP: a short line that grows while it is held -->
        <span v-else class="rounded-full transition-150" aria-hidden="true"
            :class="[
                vertical ? (pressed ? 'w-1 h-12' : 'w-0.5 h-8') : (pressed ? 'h-1 w-12' : 'h-0.5 w-8'),
                pressed ? 'bg-UI-primary-light dark:bg-UI-primary-dark' : 'bg-UI-bg-dark/10 dark:bg-UI-bg-light/10',
                disabled ? '' : 'group-hover/handle:bg-UI-primary-light dark:group-hover/handle:bg-UI-primary-dark group-focus-visible/handle:bg-UI-primary-light dark:group-focus-visible/handle:bg-UI-primary-dark',
            ]"/>

        <!-- VALUE -->
        <span v-if="showValue && pressed" aria-hidden="true"
            class="absolute-center z-10 px-2 py-0.5 rounded-full text-xs whitespace-nowrap tabular-nums pointer-events-none
                text-UI-text-light dark:text-UI-text-dark bg-UI-primary-light dark:bg-UI-primary-dark">{{ text }}</span>
    </div>
</template>
