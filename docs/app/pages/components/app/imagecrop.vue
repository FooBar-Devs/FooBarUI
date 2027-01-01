<script setup lang="ts">
    const picture = docsSamplePicture(200, 'Crop me');
    const open = ref(false);
    const result = ref('');
    const crop = ref<ImageCrop | null>(null);

    // Keeps the cropped picture and where the frame was
    const save = (value: { image: string; crop: ImageCrop }) => {
        result.value = value.image;
        crop.value = value.crop;
        open.value = false;
    };

    const documentedProps = [
        { property: 'image', description: 'URL or data URL.', type: 'string', default: undefined, required: true },
        { property: 'width', description: 'Width of the result\'s proportions (16 of 16:9)', type: 'number', default: 1, required: false },
        { property: 'height', description: 'Height of the proportions (9 of 16:9)', type: 'number', default: 1, required: false },
        { property: 'crop', description: 'Where the frame starts (a saved crop)', type: 'Partial<ImageCrop> | null', default: null, required: false },
        { property: 'output', description: 'Limits of the result: maxWidth, maxHeight, maxLength.', type: 'ImageCropOutput', default: '{}', required: false },
        { property: 'title', description: 'Heading (default: "Crop the image", translated)', type: 'string', default: '', required: false },
    ];

    const documentedEvents = [
        { method: 'confirm', description: 'Apply was pressed.', parameters: [{ name: 'value', type: '{ image: string, crop: ImageCrop }', description: 'The cropped image (data URL) and where the frame was.', required: true, default: '' }], returns: 'void' },
        { method: 'cancel', description: 'Closed without a change (the buttons, Escape, a click outside).', parameters: [], returns: 'void' },
    ];

    const pageSections = [
        { id: 'overview', title: 'Overview' },
        { id: 'basic-usage', title: 'Basic Usage' },
        { id: 'events', title: 'Events' },
        { id: 'props', title: 'Props' },
    ];

    const code = `<AppImageCropDialog v-if="open" :image="original" :width="16" :height="9" :crop="crop"
    :output="{ maxWidth: 1600, maxLength: 700_000 }" @confirm="save" @cancel="open = false"/>`;
</script>

<template>
    <div class="flex gap-4">
        <DocsArticle title="AppImageCropDialog">
            <template #header>
                <b>AppImageCropDialog</b> crops an image to given proportions. The whole image stays visible with a frame on it that is
                dragged or moved with the arrow keys; the image can be zoomed and turned.
            </template>
            <template #wip>
                <ul class="list-disc pl-4">
                    <li>A native modal dialog, unlike the other dialogs: popups and tooltips can't appear above it.</li>
                    <li>An image from another server needs CORS, otherwise it can't be cropped.</li>
                </ul>
            </template>

            <DocsArticleSection id="basic-usage" title="Basic Usage">
                <template #description>
                    Render it while it is open. <b>width</b> and <b>height</b> are the proportions of the result; <b>confirm</b> gives the cropped
                    image as a data URL and the <b>crop</b>, which opens it again in the same place.
                </template>
                <DocsCodeExample eyebrow="Example" title="Basic usage" language="vue">{{ code }}</DocsCodeExample>
                <div class="flex flex-wrap items-center gap-4">
                    <ButtonsButton slim @click="open = true">Crop the picture</ButtonsButton>
                    <img v-if="result" :src="result" alt="The cropped picture" class="h-32 rounded-lg">
                </div>
            </DocsArticleSection>

            <DocsArticleSection id="events" title="Events">
                <DocsMethodsTable :rows="documentedEvents" title="Events"/>
            </DocsArticleSection>

            <DocsArticleSection id="props" title="Props">
                <DocsPropsTable :rows="documentedProps"/>
            </DocsArticleSection>
        </DocsArticle>

        <DocsOnThisPage :sections="pageSections"/>
        <AppImageCropDialog v-if="open" :image="picture" :width="16" :height="9" :crop="crop" @confirm="save" @cancel="open = false"/>
    </div>
</template>
