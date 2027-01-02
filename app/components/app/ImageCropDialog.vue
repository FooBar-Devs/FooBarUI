<!-- @version 1.0.0 (AppImageCropDialog, see utils/componentVersions.ts) -->
<script setup lang="ts">
    import type { PropType } from 'vue';

    // ContainersImageCrop in a dialog. Rendered while it is open (v-if), or opened from code with cropImage(); confirm gives
    // the cropped image (a file and a data URL) and the crop itself, so it can be opened again where it was.
    const props = defineProps({
        // image
        image:     { type: [String, Blob] as PropType<string | Blob>, required: true }, // an address, a data URL or a file
        crop:      { type: Object as PropType<Partial<ImageCrop> | null>, default: null, required: false }, // where the frame starts (a saved crop)

        // frame
        width:     { type: Number,  default: 1,             required: false }, // width of the result's proportions (16 of 16:9)
        height:    { type: Number,  default: 1,             required: false }, // height of the result's proportions (9 of 16:9)
        ratios:    { type: Array as PropType<string[]>, default: () => [], required: false }, // proportions to choose from: '1:1', '16:9', 'free' (wins over width and height)
        round:     { type: Boolean, default: false,         required: false }, // a round frame (the result is the whole rectangle, unless output.transparentCorners)
        maxZoom:   { type: Number,  default: CROP_MAX_ZOOM, required: false }, // the largest zoom (how small the frame can be)

        // result
        output:    { type: Object as PropType<ImageCropOutput>, default: () => ({}), required: false }, // maxWidth, maxHeight, maxLength, maxBytes, type, name, transparentCorners
        minWidth:  { type: Number,  default: 0,             required: false }, // a narrower result gets a warning (px)
        minHeight: { type: Number,  default: 0,             required: false }, // a lower result gets a warning (px)

        // look
        title:     { type: String,  default: '',            required: false }, // heading (default: "Crop the image", translated)
    });

    const emit = defineEmits<{
        (e: 'confirm', value: ImageCropResult): void;
        (e: 'cancel'): void;
    }>();

    // what the dialog uses of the work area
    type Editor = { render: () => Promise<ImageCropResult | null>; focus: () => void };

    const fieldId = useId();

    const panel = ref<HTMLElement | null>(null);
    const editor = shallowRef<Editor | null>(null);

    const open = ref(false);    // set once mounted, so the dialog fades in
    const ready = ref(false);   // the image has loaded
    const saving = ref(false);  // the cropped image is being made

    let result: ImageCropResult | null = null;  // what the dialog closes with (null: cancelled)
    let pressedOutside = false;                 // the last press began on the backdrop

    // Closes without a change
    const cancel = (): void => {
        if (!saving.value) open.value = false;
    };

    // Makes the cropped image and closes; when that fails, the work area says why and the dialog stays
    const confirm = async (): Promise<void> => {
        if (!editor.value || !ready.value || saving.value || !open.value) return;
        saving.value = true;
        result = await editor.value.render();
        saving.value = false;
        if (result) open.value = false;
    };

    // Tells the parent once the dialog has faded out
    const onClosed = (): void => {
        if (result) emit('confirm', result);
        else emit('cancel');
    };

    // Remembers whether a press begins on the backdrop
    const onPointerDown = (event: PointerEvent): void => {
        pressedOutside = event.target === event.currentTarget;
    };

    // A press that begins and ends on the backdrop closes it (not a drag that ends there)
    const onBackdropClick = (): void => {
        if (pressedOutside) cancel();
        pressedOutside = false;
    };

    // focus starts on the work area, so the keyboard moves the frame at once
    useDialog(panel, open, cancel, {
        initialFocus: () => {
            editor.value?.focus();
            return document.activeElement as HTMLElement;
        },
    });

    onMounted(() => { open.value = true; });
</script>

<template>
    <Teleport to="#app-root">
        <Transition name="blur-fade" @after-leave="onClosed">
            <!-- BACKDROP: above the question dialogs, as one of their fields may open it; below popups and tooltips -->
            <div v-if="open" class="fixed inset-0 z-7600 flex-center p-4 backdrop-blur-sm bg-UI-bg-dark/30 dark:bg-UI-bg-dark/50"
                @pointerdown="onPointerDown" @click.self="onBackdropClick">

                <div ref="panel" tabindex="-1" role="dialog" aria-modal="true" :aria-labelledby="`${fieldId}-title`"
                    class="w-full max-w-2xl outline-none">
                    <!-- limited to the screen: on a low one the work area scrolls inside the block -->
                    <ContainersBlock class="w-full max-h-[calc(100dvh-2rem)] bg-UI-bg-light/90 dark:bg-UI-bg-dark/90">
                        <div class="flex-col-full gap-4" :inert="saving">

                            <!-- HEADER -->
                            <div class="flex items-center gap-2">
                                <Icon name="tabler:crop" class="shrink-0 text-2xl text-UI-primary-light dark:text-UI-primary-dark" aria-hidden="true"/>
                                <h2 :id="`${fieldId}-title`" class="font-bold">{{ title || $t('ui.imageCrop.title') }}</h2>
                                <ButtonsButton v-tip="$t('ui.imageCrop.close')" slim icon color="neutral" class="ml-auto"
                                    :aria-label="$t('ui.imageCrop.close')" @click="cancel">
                                    <Icon name="tabler:x" class="text-lg" aria-hidden="true"/>
                                </ButtonsButton>
                            </div>

                            <!-- WORK AREA -->
                            <ContainersImageCrop ref="editor" wheel-always :image="image" :crop="crop"
                                :width="width" :height="height" :ratios="ratios" :round="round" :max-zoom="maxZoom"
                                :output="output" :min-width="minWidth" :min-height="minHeight"
                                @ready="ready = $event"/>

                            <!-- ACTIONS -->
                            <div class="flex justify-between gap-3">
                                <ButtonsButton slim outline color="neutral" @click="cancel">
                                    {{ $t('common.cancel') }}
                                </ButtonsButton>
                                <ButtonsButton slim text-class="gap-1.5" :disabled="!ready || saving" @click="confirm">
                                    <Icon v-if="saving" name="tabler:loader-2" class="text-base animate-spin" aria-hidden="true"/>
                                    {{ $t('ui.imageCrop.apply') }}
                                </ButtonsButton>
                            </div>

                        </div>
                    </ContainersBlock>
                </div>
            </div>
        </Transition>
    </Teleport>
</template>
