<script setup lang="ts">
    const picture = docsSamplePicture(200, 'Crop me');
    const open = ref(false);
    const result = ref('');
    const crop = ref<ImageCrop | null>(null);

    // Keeps the cropped picture and where the frame was
    const save = (value: ImageCropResult) => {
        result.value = value.image;
        crop.value = value.crop;
        open.value = false;
    };

    // The same from code
    const avatar = ref('');
    const cropAvatar = async () => {
        const cropped = await cropImage(picture, { round: true, minWidth: 256, title: 'Profile picture' });
        if (cropped) avatar.value = cropped.image;
    };

    const documentedProps = [
        { property: 'image', description: 'An address, a data URL or a file. An image from another server needs CORS.', type: 'string | Blob', default: undefined, required: true },
        { property: 'width', description: 'Width of the result\'s proportions (16 of 16:9).', type: 'number', default: 1, required: false },
        { property: 'height', description: 'Height of the proportions (9 of 16:9).', type: 'number', default: 1, required: false },
        { property: 'ratios', description: 'Proportions to choose from, such as \'1:1\', \'16:9\' and \'free\'. Wins over width and height.', type: 'string[]', default: '[]', required: false },
        { property: 'round', description: 'A round frame. The result is the whole rectangle, unless output.transparentCorners is set.', type: 'boolean', default: false, required: false },
        { property: 'maxZoom', description: 'The largest zoom: how small the frame can be.', type: 'number', default: 4, required: false },
        { property: 'crop', description: 'Where the frame starts (a saved crop).', type: 'Partial<ImageCrop> | null', default: null, required: false },
        { property: 'output', description: 'Limits and kind of the result: maxWidth and maxHeight (1600 px when left out), maxLength (data URL), maxBytes (file), type, name, transparentCorners.', type: 'ImageCropOutput', default: '{}', required: false },
        { property: 'minWidth', description: 'A narrower result gets a warning (px).', type: 'number', default: 0, required: false },
        { property: 'minHeight', description: 'A lower result gets a warning (px).', type: 'number', default: 0, required: false },
        { property: 'title', description: 'Heading (default: "Crop the image", translated).', type: 'string', default: '', required: false },
    ];

    const documentedEvents = [
        { method: 'confirm', description: 'Apply was pressed.', parameters: [{ name: 'value', type: 'ImageCropResult', description: '{ image, file, crop, width, height }: the cropped image as a data URL and a file, where the frame was, and the size.', required: true, default: '' }], returns: 'void' },
        { method: 'cancel', description: 'Closed without a change (the buttons, Escape, a click outside).', parameters: [], returns: 'void' },
    ];

    const pageSections = [
        { id: 'overview', title: 'Overview' },
        { id: 'basic-usage', title: 'Basic Usage' },
        { id: 'from-code', title: 'From Code' },
        { id: 'events', title: 'Events' },
        { id: 'props', title: 'Props' },
    ];

    const code = `<AppImageCropDialog v-if="open" :image="original" :width="16" :height="9" :crop="crop"
    :output="{ maxWidth: 1600, maxLength: 700_000 }" @confirm="save" @cancel="open = false"/>`;

    const functionCode = `const result = await cropImage(file, { ratios: ['free', '1:1', '16:9'], output: { maxBytes: 500_000 } });
if (result) upload(result.file);   // null: cancelled`;
</script>

<template>
    <div class="flex gap-4">
        <DocsArticle title="AppImageCropDialog">
            <template #header>
                <b>AppImageCropDialog</b> crops an image in a dialog, with everything
                <NuxtLink to="/components/containers/imagecrop" class="text-link">ContainersImageCrop</NuxtLink> can do. <b>cropImage()</b> opens it from code.
            </template>
            <template #wip>
                <ul class="list-disc pl-4">
                    <li>An image from another server needs CORS, otherwise it can't be cropped.</li>
                </ul>
            </template>

            <DocsArticleSection id="basic-usage" title="Basic Usage">
                <template #description>
                    Render it while it is open. <b>width</b> and <b>height</b> are the proportions of the result; <b>confirm</b> gives the cropped
                    image as a data URL and a file, and the <b>crop</b>, which opens it again in the same place.
                </template>
                <DocsCodeExample eyebrow="Example" title="Basic usage" language="vue">{{ code }}</DocsCodeExample>
                <div class="flex flex-wrap items-center gap-4">
                    <ButtonsButton slim @click="open = true">Crop the picture</ButtonsButton>
                    <img v-if="result" :src="result" alt="The cropped picture" class="h-32 rounded-lg">
                </div>
            </DocsArticleSection>

            <DocsArticleSection id="from-code" title="From Code">
                <template #description>
                    <b>cropImage(image, options)</b> needs no state or <b>v-if</b>: it gives the result, or <b>null</b> when cancelled. The options are the
                    props below. <b>InputsFile</b> uses it with its <b>crop</b> prop.
                </template>
                <DocsCodeExample eyebrow="Example" title="cropImage" language="typescript">{{ functionCode }}</DocsCodeExample>
                <div class="flex flex-wrap items-center gap-4">
                    <ButtonsButton slim outline @click="cropAvatar">Choose a profile picture</ButtonsButton>
                    <img v-if="avatar" :src="avatar" alt="The cropped profile picture" class="size-24 rounded-full">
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
