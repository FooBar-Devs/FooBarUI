<!-- @version 0.1.1 (AppImageCropDialog, work in progress, see utils/componentVersions.ts) -->
<script setup lang="ts">
    import type { PropType } from 'vue';

    // Crops an image: the whole image with a frame of the wanted proportions that is dragged, zoomed and turned with the
    // image. Rendered while it is open (v-if); confirm gives the cropped image as a data URL and the crop itself, so it can be
    // opened again where it was. A native modal dialog: everything behind it is out of reach
    const props = defineProps({
        image:  { type: String, required: true },                                                    // URL or data URL
        width:  { type: Number, default: 1, required: false },                                       // width of the result's proportions (16 of 16:9)
        height: { type: Number, default: 1, required: false },                                       // height of the proportions (9 of 16:9)
        crop:   { type: Object as PropType<Partial<ImageCrop> | null>, default: null, required: false }, // where the frame starts (a saved crop)
        output: { type: Object as PropType<ImageCropOutput>, default: () => ({}), required: false }, // limits of the result: maxWidth, maxHeight, maxLength
        title:  { type: String, default: '', required: false },                                      // heading (default: "Crop the image", translated)
    });
    const emit = defineEmits<{
        (e: 'confirm', value: { image: string; crop: ImageCrop }): void;
        (e: 'cancel'): void;
    }>();

    const { t } = useI18n();
    const fieldId = useId();

    const CLOSE_MS = 160;
    const ZOOM_STEP = 0.1;  // a press of + or -
    const PAN_STEP = 10;    // px of an arrow key, three times as much with Shift

    const dialog = ref<HTMLDialogElement | null>(null);
    const stage = ref<HTMLElement | null>(null);
    const { width: stageWidth, height: stageHeight } = useElementSize(stage);

    const source = shallowRef<HTMLImageElement | null>(null);
    const error = ref('');
    const state = ref<ImageCrop>(cropOf(props.crop));
    const turned = ref<number>(state.value.rotation);   // the shown angle: keeps growing, so it always turns the same way
    const closing = ref(false);
    const dragging = ref(false);

    let loading: HTMLImageElement | null = null;
    let pointer: { id: number; x: number; y: number } | null = null;
    let pressedOutside = false;
    let closeTimer: ReturnType<typeof setTimeout> | undefined;

    const ratio = computed(() => props.width > 0 && props.height > 0 ? props.width / props.height : 1);
    const size = computed(() => source.value && cropTurnedSize(source.value.naturalWidth, source.value.naturalHeight, state.value.rotation));
    const imageRatio = computed(() => size.value ? size.value.width / size.value.height : 4 / 3);

    // the stage has the image's proportions, within the window; the dialog follows it, but stays wide enough for its buttons
    const stageStyle = computed(() => ({ width: `min(100%, ${50 * imageRatio.value}vh, ${28 * imageRatio.value}rem)`, aspectRatio: `${imageRatio.value}` }));
    const dialogStyle = computed(() => ({
        width: size.value
            ? `min(42rem, 94vw, max(24rem, min(calc(${50 * imageRatio.value}vh + var(--crop-gutters)), calc(${28 * imageRatio.value}rem + var(--crop-gutters)))))`
            : 'min(42rem, 94vw)',
    }));

    // the frame in the stage's pixels
    const frame = computed(() => size.value && stageWidth.value > 0 && stageHeight.value > 0
        ? cropSelection({ width: stageWidth.value, height: stageHeight.value }, ratio.value, state.value) : null);
    const frameStyle = computed(() => frame.value ? {
        width: `${frame.value.width}px`, height: `${frame.value.height}px`,
        left: `calc(50% + ${frame.value.offsetX}px)`, top: `calc(50% + ${frame.value.offsetY}px)`, transform: 'translate(-50%, -50%)',
    } : {});
    const imageStyle = computed(() => {
        const sideways = state.value.rotation % 180 !== 0;
        return {
            width: `${sideways ? stageHeight.value : stageWidth.value}px`, height: `${sideways ? stageWidth.value : stageHeight.value}px`,
            left: '50%', top: '50%', transform: `translate(-50%, -50%) rotate(${turned.value}deg)`,
        };
    });

    // Stops waiting for an image
    function stopLoading(): void {
        if (loading) loading.onload = loading.onerror = null;
        loading = null;
    }

    // Loads the image to crop; the frame starts from the saved crop
    function load(url: string): void {
        stopLoading();
        source.value = null;
        error.value = '';
        state.value = cropOf(props.crop);
        turned.value = state.value.rotation;
        if (!url) {
            error.value = t('ui.imageCrop.noImage');
            return;
        }
        const next = loading = new Image();
        next.crossOrigin = 'anonymous';     // before src: otherwise the canvas could not be read
        next.onload = () => {
            stopLoading();
            if (next.naturalWidth && next.naturalHeight) source.value = next;
            else error.value = t('ui.imageCrop.loadFailed');
        };
        next.onerror = () => {
            stopLoading();
            error.value = t('ui.imageCrop.loadFailed');
        };
        next.src = url;
    }

    // Changes the crop within its limits
    function change(next: Partial<ImageCrop>): void {
        state.value = cropOf({ ...state.value, ...next });
        error.value = '';
    }

    // Moves the frame by pixels of the stage
    function panBy(x: number, y: number): void {
        const { offsetX, offsetY, maxX, maxY } = frame.value ?? { offsetX: 0, offsetY: 0, maxX: 0, maxY: 0 };
        change({ panX: maxX ? (offsetX + x) / maxX : 0, panY: maxY ? (offsetY + y) / maxY : 0 });
    }

    // Turns the image a quarter clockwise
    function rotate(): void {
        endDrag();
        change({ rotation: (state.value.rotation + 90) % 360 as ImageCrop['rotation'] });
        turned.value += 90;
    }

    // Back to the largest part in the middle, not turned
    function reset(): void {
        endDrag();
        change({ zoom: 1, panX: 0, panY: 0, rotation: 0 });
        turned.value = Math.round(turned.value / 360) * 360;
    }

    // Starts dragging; a press outside the frame first brings it there
    function beginDrag(event: PointerEvent): void {
        if (!frame.value || !stage.value || !event.isPrimary || event.button !== 0 || pointer) return;
        event.preventDefault();
        stage.value.focus({ preventScroll: true });
        const box = stage.value.getBoundingClientRect();
        const x = event.clientX - box.left - box.width / 2 - frame.value.offsetX;
        const y = event.clientY - box.top - box.height / 2 - frame.value.offsetY;
        if (Math.abs(x) > frame.value.width / 2 || Math.abs(y) > frame.value.height / 2) panBy(x, y);
        stage.value.setPointerCapture(event.pointerId);
        pointer = { id: event.pointerId, x: event.clientX, y: event.clientY };
        dragging.value = true;
    }

    // Moves the frame with the pointer
    function moveDrag(event: PointerEvent): void {
        if (pointer?.id !== event.pointerId) return;
        panBy(event.clientX - pointer.x, event.clientY - pointer.y);
        pointer = { id: event.pointerId, x: event.clientX, y: event.clientY };
    }

    // Ends dragging
    function endDrag(event?: PointerEvent): void {
        if (!pointer || (event && event.pointerId !== pointer.id)) return;
        const { id } = pointer;
        pointer = null;
        dragging.value = false;
        if (stage.value?.hasPointerCapture(id)) stage.value.releasePointerCapture(id);
    }

    // The arrow keys move the frame, + and - zoom
    function onKeydown(event: KeyboardEvent): void {
        if (!source.value || event.ctrlKey || event.metaKey || event.altKey) return;
        const by = event.shiftKey ? PAN_STEP * 3 : PAN_STEP;
        const keys: Record<string, () => void> = {
            'ArrowLeft': () => panBy(-by, 0), 'ArrowRight': () => panBy(by, 0), 'ArrowUp': () => panBy(0, -by), 'ArrowDown': () => panBy(0, by),
            '+': () => change({ zoom: state.value.zoom + ZOOM_STEP }), '=': () => change({ zoom: state.value.zoom + ZOOM_STEP }), '-': () => change({ zoom: state.value.zoom - ZOOM_STEP }),
        };
        if (!keys[event.key]) return;
        event.preventDefault();
        keys[event.key]!();
    }

    // Closes with an animation, then tells the parent
    function finish(done: () => void): void {
        if (closing.value) return;
        closing.value = true;
        endDrag();
        stopLoading();
        if (motionReduced()) return done();
        closeTimer = setTimeout(done, CLOSE_MS);
    }
    const cancel = () => finish(() => emit('cancel'));

    // Gives the cropped image
    function confirm(): void {
        if (!source.value || closing.value) return;
        try {
            const value = { image: renderImageCrop(source.value, ratio.value, state.value, props.output), crop: { ...state.value } };
            finish(() => emit('confirm', value));
        } catch {
            error.value = t('ui.imageCrop.cropFailed');
        }
    }

    // A press that starts and ends on the backdrop closes it (not a drag that ends there)
    const isOutside = (event: MouseEvent) => event.target === dialog.value;
    function onBackdropClick(event: MouseEvent): void {
        if (pressedOutside && isOutside(event)) cancel();
        pressedOutside = false;
    }

    watch(() => props.image, load, { immediate: true });
    onMounted(() => dialog.value?.showModal());
    onBeforeUnmount(() => {
        clearTimeout(closeTimer);
        stopLoading();
        dialog.value?.close();  // gives the focus back to what opened it
    });
</script>

<template>
    <Teleport to="body">
        <dialog ref="dialog" :style="dialogStyle" :aria-labelledby="`${fieldId}-title`"
            class="image-crop-dialog max-h-[90vh] p-0 rounded-2xl border border-UI-primary-light/20 dark:border-UI-primary-dark/20 bg-UI-bg-light dark:bg-UI-bg-dark
                text-UI-text-dark dark:text-UI-text-light"
            :class="{ 'image-crop-closing': closing, 'image-crop-dragging': dragging }"
            @cancel.prevent="cancel" @pointerdown="pressedOutside = isOutside($event)" @click="onBackdropClick">
            <div :inert="closing" class="flex flex-col gap-4 p-4 sm:p-5 max-h-[90vh] overflow-y-auto">

                <!-- HEADER -->
                <div class="image-crop-header flex items-center justify-between gap-3 shrink-0">
                    <h2 :id="`${fieldId}-title`" class="font-semibold">{{ title || $t('ui.imageCrop.title') }}</h2>
                    <ButtonsButton slim icon color="neutral" :aria-label="$t('ui.imageCrop.close')" @click="cancel">
                        <Icon name="tabler:x" class="text-lg" aria-hidden="true"/>
                    </ButtonsButton>
                </div>

                <!-- STAGE: the whole image with the frame -->
                <div ref="stage" tabindex="0" role="group" :aria-label="$t('ui.imageCrop.stage')" :aria-describedby="`${fieldId}-hint`" :aria-busy="!source && !error"
                    class="image-crop-viewport relative shrink-0 mx-auto overflow-hidden rounded-md outline-none
                        focus-visible:ring-2 focus-visible:ring-UI-primary-light dark:focus-visible:ring-UI-primary-dark"
                    :class="dragging ? 'cursor-grabbing' : source ? 'cursor-grab' : ''" :style="stageStyle"
                    @pointerdown="beginDrag" @pointermove="moveDrag" @pointerup="endDrag" @pointercancel="endDrag" @lostpointercapture="endDrag" @keydown="onKeydown">
                    <img v-if="source" data-crop-image :src="source.src" crossorigin="anonymous" :alt="$t('ui.imageCrop.alt')" draggable="false"
                        class="absolute max-w-none pointer-events-none select-none" :style="imageStyle">
                    <div v-if="frame" class="image-crop-selection absolute" :style="frameStyle" aria-hidden="true"/>
                    <p v-else-if="!error" role="status" class="absolute inset-0 flex-center text-xs opacity-70">{{ $t('ui.imageCrop.loading') }}</p>
                </div>
                <p :id="`${fieldId}-hint`" class="text-xs opacity-70 shrink-0">{{ $t('ui.imageCrop.hint') }}</p>
                <InputsHelpersErrorMessage role="alert" aria-live="assertive" slim error-position="left" class="shrink-0" :error-message="error"/>

                <!-- ZOOM AND TURN -->
                <div class="image-crop-tools flex items-center gap-4 shrink-0">
                    <div class="image-crop-zoom flex items-center gap-3 grow min-w-0">
                        <Icon name="tabler:photo" class="shrink-0 text-base opacity-70" aria-hidden="true"/>
                        <Slider :model-value="state.zoom" class="ui-slider grow min-w-0 min-h-2 h-2 my-2" :min="1" :max="CROP_MAX_ZOOM" :step="0.01" :lazy="false" :tooltips="false"
                            :disabled="!source" :aria="{ 'aria-label': $t('ui.imageCrop.zoom') }" @update:model-value="(zoom: number) => change({ zoom })"/>
                        <Icon name="tabler:photo" class="shrink-0 text-2xl opacity-70" aria-hidden="true"/>
                    </div>
                    <ButtonsButton slim outline color="neutral" :disabled="!source" text-class="gap-1.5" @click="rotate">
                        <Icon name="tabler:rotate-clockwise" class="text-base" aria-hidden="true"/>
                        {{ $t('ui.imageCrop.rotate') }}
                    </ButtonsButton>
                </div>

                <!-- ACTIONS -->
                <div class="image-crop-actions flex flex-wrap items-center justify-end gap-2 shrink-0">
                    <ButtonsButton slim outline color="warning" class="mr-auto" :disabled="!source" @click="reset">{{ $t('common.reset') }}</ButtonsButton>
                    <ButtonsButton slim outline color="neutral" @click="cancel">{{ $t('common.cancel') }}</ButtonsButton>
                    <ButtonsButton slim :disabled="!frame" @click="confirm">{{ $t('ui.imageCrop.apply') }}</ButtonsButton>
                </div>
            </div>
        </dialog>
    </Teleport>
</template>

<style scoped>
    .image-crop-dialog { margin: auto; --crop-gutters: 2rem; container-type: inline-size; }
    .image-crop-dialog { transition: width 260ms cubic-bezier(.22, 1, .36, 1); }
    .image-crop-dialog[open] { animation: image-crop-arrive 240ms cubic-bezier(.22, 1, .36, 1); }
    .image-crop-dialog.image-crop-closing { animation: image-crop-leave 160ms cubic-bezier(.4, 0, 1, 1) forwards; }
    .image-crop-dialog[open]::backdrop { animation: image-crop-backdrop-arrive 220ms ease-out; }
    .image-crop-dialog.image-crop-closing::backdrop { animation: image-crop-backdrop-leave 160ms ease-in forwards; }
    [data-crop-image] { animation: image-crop-image-arrive 180ms ease-out; transition: transform 240ms cubic-bezier(.22, 1, .36, 1); }
    .image-crop-selection { transition: left 130ms ease-out, top 130ms ease-out, width 130ms ease-out, height 130ms ease-out; }
    .image-crop-dragging .image-crop-selection { transition: none; }
    @keyframes image-crop-arrive { from { opacity: 0; transform: translateY(12px) scale(.97); } to { opacity: 1; transform: translateY(0) scale(1); } }
    @keyframes image-crop-leave { to { opacity: 0; transform: translateY(8px) scale(.98); } }
    @keyframes image-crop-image-arrive { from { opacity: 0; } to { opacity: 1; } }
    @keyframes image-crop-backdrop-arrive { from { background: rgb(0 0 0 / 0); backdrop-filter: blur(0); } to { background: rgb(0 0 0 / .55); backdrop-filter: blur(5px); } }
    @keyframes image-crop-backdrop-leave { to { background: rgb(0 0 0 / 0); backdrop-filter: blur(0); } }
    @media(min-width:640px) { .image-crop-dialog { --crop-gutters: 2.5rem; } }
    @container(max-width:20rem) {
        .image-crop-header { align-items: flex-start; gap: .5rem; }
        .image-crop-header h2 { font-size: .875rem; }
        .image-crop-tools { flex-wrap: wrap; gap: .5rem; justify-content: flex-end; }
        .image-crop-zoom { flex-basis: 100%; }
        .image-crop-actions { display: grid; grid-template-columns: minmax(0, 1fr); }
        .image-crop-actions :deep(button) { width: 100%; margin-right: 0; padding-inline: .5rem; }
    }
    .image-crop-dialog::backdrop { background: rgb(0 0 0 / .55); backdrop-filter: blur(5px); }
    .image-crop-viewport { touch-action: none; user-select: none; }
    .image-crop-selection { border: 3px solid white; box-sizing: border-box; box-shadow: 0 0 0 100vmax rgb(0 0 0 / .6); }
    @media(prefers-reduced-motion:reduce) {
        .image-crop-dialog, .image-crop-dialog::backdrop,
        .image-crop-dialog :deep(*) { animation: none !important; transition: none !important; }
    }
</style>
