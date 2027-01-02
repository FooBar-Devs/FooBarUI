<!-- @version 1.0.0 (ContainersImageCrop, see utils/componentVersions.ts) -->
<script setup lang="ts">
    import type { PropType } from 'vue';

    // Work area that crops an image: the whole image with a frame on it that is dragged, resized, zoomed, turned, mirrored
    // and straightened. render() gives the cropped image. AppImageCropDialog and cropImage() show it in a dialog.
    const props = defineProps({
        // image
        image:       { type: [String, Blob] as PropType<string | Blob>, required: true }, // an address, a data URL or a file

        // frame
        width:       { type: Number,  default: 1,             required: false }, // width of the result's proportions (16 of 16:9)
        height:      { type: Number,  default: 1,             required: false }, // height of the result's proportions (9 of 16:9)
        ratios:      { type: Array as PropType<string[]>, default: () => [], required: false }, // proportions to choose from: '1:1', '16:9', 'free' (wins over width and height)
        round:       { type: Boolean, default: false,         required: false }, // a round frame (the result is the whole rectangle, unless output.transparentCorners)
        maxZoom:     { type: Number,  default: CROP_MAX_ZOOM, required: false }, // the largest zoom (how small the frame can be)

        // result
        output:      { type: Object as PropType<ImageCropOutput>, default: () => ({}), required: false }, // maxWidth, maxHeight, maxLength, maxBytes, type, name, transparentCorners
        minWidth:    { type: Number,  default: 0,             required: false }, // a narrower result gets a warning (px)
        minHeight:   { type: Number,  default: 0,             required: false }, // a lower result gets a warning (px)

        // behaviour
        wheelAlways: { type: Boolean, default: false,         required: false }, // the wheel zooms also without the focus (in a dialog; on a page it would stop the scrolling)
    });

    // where the frame is (a saved crop)
    const crop = defineModel<Partial<ImageCrop> | null>('crop', { default: null });

    const emit = defineEmits<{
        (e: 'ready', value: boolean): void;
    }>();

    const { t } = useI18n();
    const fieldId = useId();

    const ZOOM_STEP = 0.1;          // a press of + or -
    const SLIDER_ZOOM_STEP = 0.01;  // the zoom slider
    const SLIDER_ANGLE_STEP = 0.5;  // degrees, the angle slider
    const WHEEL_SPEED = 0.0015;     // how much a pixel of the wheel zooms
    const PAN_STEP = 10;            // px of an arrow key, three times as much with Shift
    const ANIMATION_MS = 260;       // a turn or a jump of the frame; what follows the pointer is not animated
    const EDGE_HANDLE_MIN = 80;     // px: on a shorter side there is only room for the corners

    // the arrow keys as directions
    const ARROWS: Record<string, { x: number; y: number }> = {
        ArrowLeft:  { x: -1, y: 0 },
        ArrowRight: { x: 1,  y: 0 },
        ArrowUp:    { x: 0,  y: -1 },
        ArrowDown:  { x: 0,  y: 1 },
    };

    // the corners and sides of the frame, clockwise: class places the button, mark the white line in it
    const HANDLES = [
        { id: 'topLeft',     side: { x: -1, y: -1 }, class: 'top-0 left-0 cursor-nwse-resize',                     mark: 'top-0 left-0 border-t-4 border-l-4' },
        { id: 'top',         side: { x: 0,  y: -1 }, class: 'top-0 left-1/2 -translate-x-1/2 cursor-ns-resize',    mark: 'top-0 inset-x-0 border-t-4' },
        { id: 'topRight',    side: { x: 1,  y: -1 }, class: 'top-0 right-0 cursor-nesw-resize',                    mark: 'top-0 right-0 border-t-4 border-r-4' },
        { id: 'right',       side: { x: 1,  y: 0 },  class: 'right-0 top-1/2 -translate-y-1/2 cursor-ew-resize',   mark: 'right-0 inset-y-0 border-r-4' },
        { id: 'bottomRight', side: { x: 1,  y: 1 },  class: 'bottom-0 right-0 cursor-nwse-resize',                 mark: 'bottom-0 right-0 border-b-4 border-r-4' },
        { id: 'bottom',      side: { x: 0,  y: 1 },  class: 'bottom-0 left-1/2 -translate-x-1/2 cursor-ns-resize', mark: 'bottom-0 inset-x-0 border-b-4' },
        { id: 'bottomLeft',  side: { x: -1, y: 1 },  class: 'bottom-0 left-0 cursor-nesw-resize',                  mark: 'bottom-0 left-0 border-b-4 border-l-4' },
        { id: 'left',        side: { x: -1, y: 0 },  class: 'left-0 top-1/2 -translate-y-1/2 cursor-ew-resize',    mark: 'left-0 inset-y-0 border-l-4' },
    ] as const;

    type Side = typeof HANDLES[number]['side'];
    type Point = { x: number; y: number };

    const stage = ref<HTMLElement | null>(null);
    const { width: stageWidth } = useElementSize(stage);

    const source = shallowRef<HTMLImageElement | null>(null);      // the loaded image
    const error = ref('');                                         // why it can't be loaded or cropped
    const state = ref<ImageCrop>(cropOf());                        // the crop, always within its limits
    const chosenRatio = ref('');                                   // one of ratios
    const turned = ref(0);                                         // the shown angle: keeps growing, so it always turns the same way
    const animated = ref(false);                                   // the next change moves smoothly
    const gesture = ref<'move' | 'resize' | 'pinch' | null>(null); // what the pointers are doing

    // #region FRAME
        // the proportions: chosen from ratios, or given by width and height
        const free = computed(() => props.ratios.length > 0 && cropRatioOf(chosenRatio.value) === null);
        const ratio = computed(() => {
            if (props.ratios.length) return cropRatioOf(chosenRatio.value) ?? state.value.ratio ?? 1;
            return props.width > 0 && props.height > 0 ? props.width / props.height : 1;
        });
        const ratioTabs = computed(() => props.ratios.map((value) => ({
            value,
            label: cropRatioOf(value) === null ? t('ui.imageCrop.free') : value,
        })));

        // the turned image and the frame on it, in pixels of the image
        const angle = computed(() => state.value.angle ?? 0);
        const size = computed(() => source.value && cropTurnedSize(source.value.naturalWidth, source.value.naturalHeight, state.value.rotation));
        const frame = computed(() => size.value && cropFrame(size.value, ratio.value, state.value));

        // the size of the result, and whether it is smaller than it should be
        const result = computed(() => frame.value && cropOutputSize(frame.value, props.output));
        const tooSmall = computed(() => !!result.value && (result.value.width < props.minWidth || result.value.height < props.minHeight));

        // what the sliders show: rounded to their steps, as they send any other value back rounded
        const shownZoom = computed(() => Math.round(state.value.zoom / SLIDER_ZOOM_STEP) * SLIDER_ZOOM_STEP);
        const shownAngle = computed(() => Math.round(angle.value / SLIDER_ANGLE_STEP) * SLIDER_ANGLE_STEP);
    // #endregion

    // #region STAGE
        // the stage has the image's proportions, within the window
        const stageStyle = computed(() => {
            const imageRatio = size.value ? size.value.width / size.value.height : 4 / 3;
            return {
                width: `min(100%, ${50 * imageRatio}vh, ${28 * imageRatio}rem)`,
                aspectRatio: `${imageRatio}`,
            };
        });

        // how many pixels of the stage one of the image has: a straightened image is smaller, so its corners stay on the stage
        const view = computed(() => {
            if (!size.value || !stageWidth.value) return 0;
            const { width, height } = size.value;
            const cos = Math.cos(angle.value * Math.PI / 180);
            const sin = Math.abs(Math.sin(angle.value * Math.PI / 180));
            return stageWidth.value / width * Math.min(width / (width * cos + height * sin), height / (width * sin + height * cos));
        });
        const ready = computed(() => !!frame.value && view.value > 0);

        // the image around the middle of the stage
        const imageStyle = computed(() => source.value ? {
            width: `${source.value.naturalWidth * view.value}px`,
            height: `${source.value.naturalHeight * view.value}px`,
            transform: `translate(-50%, -50%) rotate(${turned.value + angle.value}deg) scaleX(${state.value.flip ? -1 : 1})`,
        } : {});

        // the frame, measured from the middle of the stage
        const frameStyle = computed(() => frame.value ? {
            width: `${frame.value.width * view.value}px`,
            height: `${frame.value.height * view.value}px`,
            left: `calc(50% + ${frame.value.x * view.value}px)`,
            top: `calc(50% + ${frame.value.y * view.value}px)`,
        } : {});

        // corners keep the proportions; the sides change them, so they are only there when the proportions are free
        const handles = computed(() => HANDLES.filter(({ side }) => {
            if (side.x && side.y) return true;
            if (!free.value || !frame.value) return false;
            return (side.x ? frame.value.height : frame.value.width) * view.value >= EDGE_HANDLE_MIN;
        }));

        let animationTimer: ReturnType<typeof setTimeout> | undefined;

        // Lets the next change move smoothly
        const animate = (): void => {
            animated.value = true;
            clearTimeout(animationTimer);
            animationTimer = setTimeout(() => { animated.value = false; }, ANIMATION_MS);
        };
    // #endregion

    // #region CHANGES
        // Changes the crop within its limits and tells the parent
        const change = (next: Partial<ImageCrop>): void => {
            state.value = cropOf({ ...state.value, ...next }, props.maxZoom);
            error.value = '';
            crop.value = { ...state.value };
        };

        // Puts the frame here, or as near as the image allows
        const place = (next: CropFrame): void => {
            if (size.value) change(cropOfFrame(size.value, next, state.value, props.maxZoom));
        };

        // Takes a saved crop over: its proportions choose the matching ones of ratios
        const restore = (saved: Partial<ImageCrop> | null): void => {
            const next = cropOf(saved, props.maxZoom);
            const savedRatio = next.ratio;
            if (props.ratios.length) {
                // the same proportions, else the free ones, else the first
                const same = savedRatio && props.ratios.find((value) => Math.abs((cropRatioOf(value) ?? Infinity) - savedRatio) < 0.001);
                const anyFree = savedRatio && props.ratios.find((value) => cropRatioOf(value) === null);
                chosenRatio.value = same || anyFree || props.ratios[0]!;
                // free without saved ones: the whole image
                const whole = source.value
                    ? cropTurnedSize(source.value.naturalWidth, source.value.naturalHeight, next.rotation)
                    : { width: 1, height: 1 };
                next.ratio = cropRatioOf(chosenRatio.value) ?? savedRatio ?? whole.width / whole.height;
            }
            else delete next.ratio;
            state.value = next;
            turned.value = next.rotation;
        };

        // Zooms around the middle of the frame
        const zoomTo = (zoom: number): void => {
            if (!frame.value) return;
            const next = Math.min(props.maxZoom, Math.max(1, zoom));
            const width = frame.value.width * state.value.zoom / next;
            place({ ...frame.value, width, height: width / ratio.value });
        };

        // Zoom from the slider (not the value it only repeats: that would move the picture, and start a loop)
        const slideZoom = (zoom: number): void => {
            if (Math.abs(zoom - shownZoom.value) > SLIDER_ZOOM_STEP / 2) zoomTo(zoom);
        };

        // Angle from the slider (not the value it only repeats: a saved 3.3° stays 3.3°)
        const slideAngle = (value: number): void => {
            if (Math.abs(value - shownAngle.value) > SLIDER_ANGLE_STEP / 2) change({ angle: value });
        };

        // Moves the frame by pixels of the stage
        const panBy = (x: number, y: number): void => {
            if (!frame.value || !view.value) return;
            place({ ...frame.value, x: frame.value.x + x / view.value, y: frame.value.y + y / view.value });
        };

        // Moves a corner or a side by pixels of the stage, from this frame
        const resizeBy = (from: CropFrame, side: Side, x: number, y: number): void => {
            if (!size.value || !view.value) return;
            place(cropResize(size.value, from, side, { x: x / view.value, y: y / view.value }, {
                angle: angle.value,
                free: free.value,
                maxZoom: props.maxZoom,
            }));
        };

        // Changes the proportions: the frame keeps its middle and about its area (the largest one stays the largest)
        const chooseRatio = (value: string | number): void => {
            const before = frame.value;
            chosenRatio.value = String(value);
            const next = cropRatioOf(chosenRatio.value);
            if (!before || !next) return;
            animate();
            const width = state.value.zoom < 1.001 ? Infinity : Math.sqrt(before.width * before.height * next);
            if (width === Infinity) change({ ratio: next, zoom: 1 });
            else place({ ...before, width, height: width / next });
        };

        // Turns the image by a quarter
        const rotate = (clockwise: boolean): void => {
            endGesture();
            animate();
            const next = cropTurned(state.value, clockwise);
            // free proportions turn with the image
            change(free.value && next.ratio ? { ...next, ratio: 1 / next.ratio } : next);
            turned.value += clockwise ? 90 : -90;
        };

        // Mirrors the image as it is shown
        const flip = (vertical: boolean): void => {
            endGesture();
            const next = cropFlipped(state.value, vertical);
            change({ ...next, angle: next.angle ?? 0, flip: !!next.flip });
            turned.value = state.value.rotation;
        };

        // Back to the largest part in the middle of the image as it came
        const reset = (): void => {
            endGesture();
            animate();
            const full = Math.round(turned.value / 360) * 360;
            restore(null);
            turned.value = full;
            change({});
        };
    // #endregion

    // #region IMAGE
        let loading: HTMLImageElement | null = null;    // the image that is loading
        let objectUrl = '';                             // the address made for a file

        // Forgets the image that is loading and the address made for a file
        const release = (): void => {
            if (loading) loading.onload = loading.onerror = null;
            loading = null;
            if (objectUrl) URL.revokeObjectURL(objectUrl);
            objectUrl = '';
        };

        // Loads the image to crop; the frame starts from the saved crop
        const load = (image: string | Blob): void => {
            release();
            endGesture();
            source.value = null;
            error.value = '';
            if (!image) {
                error.value = t('ui.imageCrop.noImage');
                return;
            }
            if (typeof image !== 'string') objectUrl = URL.createObjectURL(image);
            const next = loading = new Image();
            next.crossOrigin = 'anonymous';     // before src: otherwise the canvas could not be read
            next.onload = () => {
                loading = null;
                if (!next.naturalWidth || !next.naturalHeight) {
                    error.value = t('ui.imageCrop.loadFailed');
                    return;
                }
                source.value = next;
                restore(crop.value);
            };
            next.onerror = () => {
                loading = null;
                error.value = typeof image === 'string' ? t('ui.imageCrop.loadFailed') : t('ui.imageCrop.fileFailed');
            };
            next.src = typeof image === 'string' ? image : objectUrl;
        };

        // Gives the cropped image; null (and the reason under the image) when it can't be made
        const render = async (): Promise<ImageCropResult | null> => {
            if (!source.value || !frame.value) return null;
            // the name of the file, or the one in the address
            const address = typeof props.image === 'string' && !/^(data|blob):/.test(props.image) ? props.image : '';
            const ownName = props.image instanceof File ? props.image.name : address && imageNameFromSrc(address);
            try {
                return await renderImageCrop(source.value, ratio.value, state.value, {
                    ...props.output,
                    name: props.output.name ?? ownName,
                    transparentCorners: props.round && props.output.transparentCorners,
                });
            } catch (reason) {
                const tooLarge = reason instanceof Error && reason.name === 'CropTooLarge';
                error.value = tooLarge ? t('ui.imageCrop.tooLarge') : t('ui.imageCrop.cropFailed');
                return null;
            }
        };
    // #endregion

    // #region POINTERS
        // the pressed pointers by id
        const pointers = new Map<number, Point>();
        // where a gesture began: the frame and the zoom then, and the pointer (a pinch: the middle of the two and their distance)
        let begin: { frame: CropFrame; x: number; y: number; distance: number; zoom: number; side?: Side } | null = null;

        // The middle of one or two pointers, and how far apart they are
        const measurePointers = (): Point & { distance: number; pinch: boolean } | null => {
            const [first, second] = [...pointers.values()];
            if (!first) return null;
            if (!second) return { ...first, distance: 0, pinch: false };
            return {
                x: (first.x + second.x) / 2,
                y: (first.y + second.y) / 2,
                distance: Math.hypot(first.x - second.x, first.y - second.y),
                pinch: true,
            };
        };

        // Remembers where a gesture begins: one pointer moves or resizes, two pinch
        const beginGesture = (side?: Side): void => {
            const at = measurePointers();
            if (!frame.value || !at) return;
            begin = { frame: frame.value, zoom: state.value.zoom, side, x: at.x, y: at.y, distance: at.distance };
            gesture.value = at.pinch ? 'pinch' : side ? 'resize' : 'move';
        };

        // Ends every gesture
        const endGesture = (): void => {
            for (const id of pointers.keys()) {
                if (stage.value?.hasPointerCapture(id)) stage.value.releasePointerCapture(id);
            }
            pointers.clear();
            begin = null;
            gesture.value = null;
        };

        // A press on the stage or on a handle; outside the frame it first brings the frame there
        const onPointerDown = (event: PointerEvent, side?: Side): void => {
            if (!ready.value || !stage.value || !frame.value || event.button !== 0 || pointers.size > 1) return;
            event.preventDefault();
            ((side ? event.currentTarget : stage.value) as HTMLElement).focus({ preventScroll: true });
            pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
            stage.value.setPointerCapture(event.pointerId);

            // how far the press is from the middle of the frame, in pixels of the image
            if (!side && pointers.size === 1) {
                const box = stage.value.getBoundingClientRect();
                const x = (event.clientX - box.left - box.width / 2) / view.value - frame.value.x;
                const y = (event.clientY - box.top - box.height / 2) / view.value - frame.value.y;
                const outside = Math.abs(x) > frame.value.width / 2 || Math.abs(y) > frame.value.height / 2;
                if (outside) place({ ...frame.value, x: frame.value.x + x, y: frame.value.y + y });
            }
            beginGesture(pointers.size === 1 ? side : undefined);
        };

        // The frame follows from where the gesture began, so nothing adds up
        const onPointerMove = (event: PointerEvent): void => {
            if (!begin || !view.value || !pointers.has(event.pointerId)) return;
            pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
            const at = measurePointers()!;
            const x = at.x - begin.x;
            const y = at.y - begin.y;
            if (begin.side) return resizeBy(begin.frame, begin.side, x, y);

            // a pinch zooms as much as the fingers moved apart
            const pinched = at.pinch && begin.distance > 0;
            const zoom = pinched ? Math.min(props.maxZoom, Math.max(1, begin.zoom * at.distance / begin.distance)) : begin.zoom;
            const width = begin.frame.width * begin.zoom / zoom;
            place({
                width,
                height: width / ratio.value,
                x: begin.frame.x + x / view.value,
                y: begin.frame.y + y / view.value,
            });
        };

        // A pointer is lifted; the one that stays goes on moving the frame
        const onPointerUp = (event: PointerEvent): void => {
            if (!pointers.delete(event.pointerId)) return;
            if (pointers.size) beginGesture();
            else endGesture();
        };
    // #endregion

    // #region WHEEL & KEYBOARD
        // The wheel zooms; on a page only while the stage has the focus, so the page can still be scrolled
        const onWheel = (event: WheelEvent): void => {
            if (!ready.value || !(props.wheelAlways || event.ctrlKey || stage.value?.contains(document.activeElement))) return;
            event.preventDefault();
            zoomTo(state.value.zoom * Math.exp(-event.deltaY * WHEEL_SPEED));
        };

        // The arrow keys move the frame (on a handle: its corner or side), + and - zoom
        const onKeydown = (event: KeyboardEvent, side?: Side): void => {
            if (!frame.value || event.ctrlKey || event.metaKey || event.altKey) return;
            const arrow = ARROWS[event.key];
            if (arrow) {
                const by = event.shiftKey ? PAN_STEP * 3 : PAN_STEP;
                if (side) resizeBy(frame.value, side, arrow.x * by, arrow.y * by);
                else panBy(arrow.x * by, arrow.y * by);
            }
            else if (['+', '='].includes(event.key)) zoomTo(state.value.zoom + ZOOM_STEP);
            else if (['-', '_'].includes(event.key)) zoomTo(state.value.zoom - ZOOM_STEP);
            else return;
            event.preventDefault();
            event.stopPropagation();
        };
    // #endregion

    // a new image, and telling the parent when it can be cropped
    watch(() => props.image, load, { immediate: true });
    watch(ready, (value) => emit('ready', value));

    // a crop from outside, not the one this component has just given
    watch(crop, (next) => {
        if (source.value && STRINGIFY(next) !== STRINGIFY(state.value)) restore(next);
    });

    // other proportions to choose from (not the same ones in a new array)
    watch(() => props.ratios, (next, before) => {
        if (source.value && STRINGIFY(next) !== STRINGIFY(before)) restore(state.value);
    });

    onBeforeUnmount(() => {
        clearTimeout(animationTimer);
        release();
    });

    defineExpose({
        render,
        reset,
        ready,
        focus: () => stage.value?.focus({ preventScroll: true }),
    });
</script>

<template>
    <div class="flex flex-col w-full gap-3">
        <!-- PROPORTIONS -->
        <ButtonsTabs v-if="ratios.length > 1" slim class="self-center max-w-full" :aria-label="$t('ui.imageCrop.ratio')"
            :tabs="ratioTabs" :model-value="chosenRatio" :disabled="!ready" @update:model-value="chooseRatio"/>

        <!-- STAGE: the whole image with the frame -->
        <div ref="stage" tabindex="0" role="group" :aria-label="$t('ui.imageCrop.stage')" :aria-describedby="`${fieldId}-hint`"
            :aria-busy="!source && !error"
            class="relative shrink-0 mx-auto overflow-hidden rounded-md outline-none select-none touch-none
                focus-visible:ring-2 focus-visible:ring-UI-primary-light dark:focus-visible:ring-UI-primary-dark"
            :class="[
                // cursor: the frame can be dragged, or is being dragged
                gesture === 'move' ? 'cursor-grabbing' : ready ? 'cursor-grab' : '',
            ]"
            :style="stageStyle"
            @pointerdown="onPointerDown($event)" @pointermove="onPointerMove" @pointerup="onPointerUp"
            @pointercancel="onPointerUp" @lostpointercapture="onPointerUp"
            @wheel="onWheel" @keydown="onKeydown($event)">

            <!-- IMAGE -->
            <img v-if="source" :src="source.src" crossorigin="anonymous" :alt="$t('ui.imageCrop.alt')" draggable="false"
                class="absolute top-1/2 left-1/2 max-w-none pointer-events-none"
                :class="[
                    // a turn
                    { 'motion-safe:transition-transform duration-240 ease-out': animated },
                ]"
                :style="imageStyle">

            <!-- FRAME -->
            <div v-if="ready" class="absolute -translate-x-1/2 -translate-y-1/2"
                :class="[
                    // a jump to another place or size
                    { 'motion-safe:transition-all duration-240 ease-out': animated },
                ]"
                :style="frameStyle">

                <!-- border; its shadow darkens what is left out -->
                <div class="absolute inset-0 border-2 border-white shadow-[0_0_0_100vmax_rgb(0_0_0/0.6)] pointer-events-none"
                    :class="{ 'rounded-[50%]': round }"/>

                <!-- the whole rectangle around a round frame -->
                <div v-if="round" class="absolute inset-0 border border-dashed border-white/50 pointer-events-none"/>

                <!-- thirds, while it changes -->
                <div aria-hidden="true" class="absolute inset-0 grid grid-cols-3 grid-rows-3 pointer-events-none transition-opacity duration-150"
                    :class="[
                        // only during a gesture
                        gesture ? 'opacity-100' : 'opacity-0',
                        // cut off to the round frame
                        { 'rounded-[50%] overflow-hidden': round },
                    ]">
                    <span v-for="cell in 9" :key="cell" class="border-white/50" :class="{ 'border-r': cell % 3, 'border-b': cell < 7 }"/>
                </div>

                <!-- handles: a larger area to press, with the white mark in it -->
                <button v-for="handle in handles" :key="handle.id" type="button"
                    :aria-label="`${$t('ui.imageCrop.resize')}: ${$t(`ui.imageCrop.sides.${handle.id}`)}`"
                    class="absolute size-7 rounded-sm outline-none touch-none
                        focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-UI-primary-light dark:focus-visible:ring-UI-primary-dark"
                    :class="handle.class"
                    @pointerdown.stop="onPointerDown($event, handle.side)" @keydown="onKeydown($event, handle.side)">
                    <span class="absolute size-5 border-white pointer-events-none"
                        :class="[
                            // place and lines
                            handle.mark,
                            // on a side: as long as the button
                            { 'w-auto': !handle.side.x, 'h-auto': !handle.side.y },
                        ]"/>
                </button>
            </div>

            <!-- LOADING -->
            <p v-else-if="!error" role="status" class="absolute inset-0 flex-center text-xs opacity-70">
                {{ $t('ui.imageCrop.loading') }}
            </p>
        </div>

        <!-- RESULT: its size, and a warning when it is small -->
        <div class="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 text-xs">
            <p :id="`${fieldId}-hint`" class="opacity-70">{{ $t('ui.imageCrop.hint') }}</p>
            <p v-if="result" class="flex items-center gap-1 whitespace-nowrap tabular-nums"
                :class="tooSmall ? 'text-UI-warning-light dark:text-UI-warning-dark' : 'opacity-70'">
                <Icon v-if="tooSmall" name="tabler:alert-triangle" class="text-base" aria-hidden="true"/>
                {{ $t('ui.imageCrop.size', result) }}
            </p>
        </div>
        <p v-if="tooSmall" role="status" class="text-xs text-UI-warning-light dark:text-UI-warning-dark">
            {{ $t('ui.imageCrop.small', { width: minWidth, height: minHeight }) }}
        </p>

        <!-- ERROR -->
        <InputsHelpersErrorMessage role="alert" aria-live="assertive" slim error-position="left" error-style="margin-block: 0"
            :error-message="error"/>

        <!-- TOOLS -->
        <div class="flex flex-wrap items-center gap-x-4 gap-y-3">
            <!-- zoom -->
            <div class="flex items-center grow basis-48 gap-3 min-w-0">
                <Icon name="tabler:photo" class="shrink-0 text-base opacity-70" aria-hidden="true"/>
                <Slider :model-value="shownZoom" class="ui-slider grow min-w-0 min-h-2 h-2 my-2"
                    :min="1" :max="maxZoom" :step="SLIDER_ZOOM_STEP" :lazy="false" :tooltips="false"
                    :disabled="!ready" :aria="{ 'aria-label': $t('ui.imageCrop.zoom') }" @update:model-value="slideZoom"/>
                <Icon name="tabler:photo" class="shrink-0 text-2xl opacity-70" aria-hidden="true"/>
            </div>

            <!-- straighten, and back to 0° -->
            <div class="flex items-center grow basis-48 gap-3 min-w-0">
                <Icon name="tabler:angle" class="shrink-0 text-base opacity-70" aria-hidden="true"/>
                <Slider :model-value="shownAngle" class="ui-slider grow min-w-0 min-h-2 h-2 my-2"
                    :min="-CROP_MAX_ANGLE" :max="CROP_MAX_ANGLE" :step="SLIDER_ANGLE_STEP" :lazy="false" :tooltips="false"
                    :disabled="!ready" :aria="{ 'aria-label': $t('ui.imageCrop.straighten') }" @update:model-value="slideAngle"/>
                <ButtonsButton v-tip="$t('ui.imageCrop.level')" slim outline color="neutral" class="shrink-0 w-14 px-0! tabular-nums"
                    :disabled="!ready || !angle" :aria-label="$t('ui.imageCrop.level')" @click="change({ angle: 0 })">
                    {{ angle }}°
                </ButtonsButton>
            </div>

            <!-- turn, mirror, reset -->
            <div class="flex items-center gap-1 mx-auto">
                <ButtonsButton v-tip="$t('ui.image.rotateLeft')" slim icon outline color="neutral"
                    :disabled="!ready" :aria-label="$t('ui.image.rotateLeft')" @click="rotate(false)">
                    <Icon name="tabler:rotate" class="text-base" aria-hidden="true"/>
                </ButtonsButton>
                <ButtonsButton v-tip="$t('ui.image.rotateRight')" slim icon outline color="neutral"
                    :disabled="!ready" :aria-label="$t('ui.image.rotateRight')" @click="rotate(true)">
                    <Icon name="tabler:rotate-clockwise" class="text-base" aria-hidden="true"/>
                </ButtonsButton>
                <ButtonsButton v-tip="$t('ui.image.flipX')" slim icon outline color="neutral"
                    :disabled="!ready" :aria-label="$t('ui.image.flipX')" @click="flip(false)">
                    <Icon name="tabler:flip-vertical" class="text-base" aria-hidden="true"/>
                </ButtonsButton>
                <ButtonsButton v-tip="$t('ui.image.flipY')" slim icon outline color="neutral"
                    :disabled="!ready" :aria-label="$t('ui.image.flipY')" @click="flip(true)">
                    <Icon name="tabler:flip-horizontal" class="text-base" aria-hidden="true"/>
                </ButtonsButton>
                <ButtonsButton v-tip="$t('common.reset')" slim icon outline color="warning" class="ml-2"
                    :disabled="!ready" :aria-label="$t('common.reset')" @click="reset">
                    <Icon name="tabler:restore" class="text-base" aria-hidden="true"/>
                </ButtonsButton>
            </div>
        </div>
    </div>
</template>
