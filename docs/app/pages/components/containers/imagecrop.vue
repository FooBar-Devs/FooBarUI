<script setup lang="ts">
    const picture = docsSamplePicture(200, 'Crop me');
    const RATIOS = ['free', '1:1', '4:3', '16:9'];

    const editor = ref<{ render: () => Promise<ImageCropResult | null> } | null>(null);
    const crop = ref<Partial<ImageCrop> | null>(null);
    const result = ref<ImageCropResult | null>(null);
    const choose = ref(true);
    const round = ref(false);
    const minWidth = ref(400);

    // Makes the cropped picture
    const apply = async () => {
        result.value = await editor.value?.render() ?? null;
    };

    const documentedProps = [
        { property: 'image', description: 'An address, a data URL or a file. An image from another server needs CORS.', type: 'string | Blob', default: undefined, required: true },
        { property: 'width', description: 'Width of the result\'s proportions (16 of 16:9).', type: 'number', default: 1, required: false },
        { property: 'height', description: 'Height of the proportions (9 of 16:9).', type: 'number', default: 1, required: false },
        { property: 'ratios', description: 'Proportions to choose from, such as \'1:1\', \'16:9\' and \'free\'. Wins over width and height.', type: 'string[]', default: '[]', required: false },
        { property: 'round', description: 'A round frame. The result is the whole rectangle, unless output.transparentCorners is set.', type: 'boolean', default: false, required: false },
        { property: 'maxZoom', description: 'The largest zoom: how small the frame can be.', type: 'number', default: 4, required: false },
        { property: 'crop', description: 'Where the frame is (v-model:crop); a saved one opens it in the same place.', type: 'Partial<ImageCrop> | null', default: null, required: false },
        { property: 'output', description: 'Limits and kind of the result: maxWidth and maxHeight (1600 px when left out), maxLength (data URL), maxBytes (file), type, name, transparentCorners.', type: 'ImageCropOutput', default: '{}', required: false },
        { property: 'minWidth', description: 'A narrower result gets a warning (px).', type: 'number', default: 0, required: false },
        { property: 'minHeight', description: 'A lower result gets a warning (px).', type: 'number', default: 0, required: false },
        { property: 'wheelAlways', description: 'The wheel zooms also without the focus. On a page it would stop the scrolling.', type: 'boolean', default: false, required: false },
    ];

    const documentedMethods = [
        { method: 'render', description: 'Makes the cropped image; null when it can not be made (the reason shows under the image).', parameters: [], returns: 'Promise<ImageCropResult | null>' },
        { method: 'reset', description: 'Back to the largest part in the middle, not turned.', parameters: [], returns: 'void' },
        { method: 'focus', description: 'Puts the focus on the image.', parameters: [], returns: 'void' },
    ];

    const documentedEvents = [
        { method: 'ready', description: 'The image has loaded and can be cropped (true), or another one is loading (false).', parameters: [{ name: 'value', type: 'boolean', description: 'Whether it can be cropped.', required: true, default: '' }], returns: 'void' },
    ];

    const pageSections = [
        { id: 'overview', title: 'Overview' },
        { id: 'basic-usage', title: 'Basic Usage' },
        { id: 'live-example', title: 'Live Example' },
        { id: 'keys', title: 'Pointer & Keyboard' },
        { id: 'events', title: 'Events' },
        { id: 'methods', title: 'Methods' },
        { id: 'props', title: 'Props' },
    ];

    const code = `<ContainersImageCrop ref="editor" v-model:crop="crop" :image="file" :ratios="['free', '1:1', '16:9']"/>

const { file, image, width, height } = await editor.value.render();`;
</script>

<template>
    <div class="flex gap-4">
        <DocsArticle title="ContainersImageCrop">
            <template #header>
                <b>ContainersImageCrop</b> is a work area that crops an image inside a page: a frame that is dragged, resized, zoomed, turned,
                mirrored and straightened. For a dialog use <NuxtLink to="/components/app/imagecrop" class="text-link">AppImageCropDialog</NuxtLink> or <b>cropImage()</b>.
            </template>
            <template #wip>
                <ul class="list-disc pl-4">
                    <li>An image from another server needs CORS, otherwise it can't be cropped.</li>
                </ul>
            </template>

            <DocsArticleSection id="basic-usage" title="Basic Usage">
                <template #description>
                    Give an <b>image</b> and the proportions: <b>width</b> and <b>height</b>, or <b>ratios</b> to choose from. <b>render()</b> gives the
                    result as a file and a data URL. Keep <b>crop</b> with the original image to open it in the same place again.
                </template>
                <DocsCodeExample eyebrow="Example" title="Basic usage" language="vue">{{ code }}</DocsCodeExample>
            </DocsArticleSection>

            <DocsArticleSection id="live-example" title="Live Example">
                <div class="grid grid-cols-1 @3xl/article:grid-cols-2 gap-4">
                    <DocsPanel icon="tabler:adjustments-horizontal" eyebrow="Playground" title="Controls" body-class="p-4">
                        <div class="flex flex-col gap-3">
                            <InputsCheckBox v-model="choose" slim label="Choose the proportions" name="cropChoose"/>
                            <InputsCheckBox v-model="round" slim label="Round" name="cropRound"/>
                            <InputsNumber v-model="minWidth" slim label="Recommended width" name="cropMinWidth" :min="0" :max="1600" :increment="100"/>
                            <ButtonsButton slim class="self-start" @click="apply">Crop the picture</ButtonsButton>
                            <figure v-if="result" class="flex flex-col items-start gap-1">
                                <img :src="result.image" alt="The cropped picture" class="max-h-40 rounded-lg">
                                <figcaption class="text-xs opacity-70">{{ result.file.name }}, {{ result.width }} × {{ result.height }} px, {{ Math.ceil(result.file.size / 1024) }} KB</figcaption>
                            </figure>
                            <pre class="text-2xs opacity-70 whitespace-pre-wrap">{{ crop }}</pre>
                        </div>
                    </DocsPanel>

                    <DocsPanel icon="tabler:test-pipe" eyebrow="Preview" title="Rendered Component" body-class="p-4">
                        <ContainersImageCrop ref="editor" v-model:crop="crop" :image="picture" :ratios="choose ? RATIOS : []" :round="round" :min-width="minWidth"/>
                    </DocsPanel>
                </div>
            </DocsArticleSection>

            <DocsArticleSection id="keys" title="Pointer & Keyboard">
                <template #description>
                    Drag the frame, or press next to it to bring it there. Two fingers and the wheel zoom (the wheel while the image has the focus, or
                    with Ctrl). The <b>arrow keys</b> move the frame, or the corner or side that has the focus; <b>Shift</b> makes bigger steps and
                    <b>+ / -</b> zoom.
                </template>
            </DocsArticleSection>

            <DocsArticleSection id="events" title="Events">
                <DocsMethodsTable :rows="documentedEvents" title="Events"/>
            </DocsArticleSection>

            <DocsArticleSection id="methods" title="Methods">
                <DocsMethodsTable :rows="documentedMethods"/>
            </DocsArticleSection>

            <DocsArticleSection id="props" title="Props">
                <DocsPropsTable :rows="documentedProps"/>
            </DocsArticleSection>
        </DocsArticle>

        <DocsOnThisPage :sections="pageSections"/>
    </div>
</template>
