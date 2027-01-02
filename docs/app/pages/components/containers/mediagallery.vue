<script setup lang="ts">
    // options as tabs
    const tabsOf = (values: readonly string[]) => values.map((value) => ({ value, label: value }));
    const pictures = [200, 260, 320, 20, 90].map((hue, index) => ({ url: docsSamplePicture(hue, String(index + 1)), caption: `Picture ${index + 1}`, alt: 'Hills under a sky' }));
    // pictures with different proportions, for masonry and justified rows
    const mixedSizes: [number, number][] = [[960, 600], [600, 800], [800, 800], [1200, 600], [600, 900], [960, 640], [800, 600], [700, 900]];
    const mixed: MediaEntry[] = mixedSizes.map(([width, height], index) => ({
        url: docsSamplePicture(index * 45, String(index + 1), width, height), alt: 'Hills under a sky', width, height,
    }));
    // pictures, videos and an embedded page together
    const kinds: MediaEntry[] = [
        pictures[0]!,
        { url: 'https://www.youtube.com/watch?v=aqz-KE-bpKQ', kind: 'video', caption: 'YouTube' },
        { url: 'https://vimeo.com/1084537', kind: 'video', caption: 'Vimeo', poster: pictures[3]!.url },
        { url: 'https://www.openstreetmap.org/export/embed.html?bbox=13.83%2C44.86%2C13.87%2C44.88', kind: 'embed', caption: 'Embedded page' },
    ];
    const layout = ref<MediaLayout>('carousel');
    const ratio = ref<MediaRatio>('16:9');
    const count = ref(8);
    const columns = ref(2);
    const gap = ref(12);
    const autoplay = ref(0);
    const loop = ref(true);
    const thumbnails = ref(true);
    const wrap = ref(false);
    const limit = ref(0);
    const perView = ref(1);
    const peek = ref(0);
    const rowHeight = ref(160);

    const documentedProps = [
        { property: 'index', description: 'The shown one of a carousel (v-model:index).', type: 'number', default: 0, required: false },
        { property: 'items', description: 'What is shown: { url, kind, caption, alt, thumb, poster, width, height }.', type: 'MediaEntry[]', default: '[]', required: false },
        { property: 'kind', description: 'What the items without their own kind are: pictures, videos (a file, YouTube or Vimeo address) or embedded pages.', type: 'MediaKind', default: '\'image\'', required: false },
        { property: 'limit', description: 'Shows only so many, the last with "+N" for the rest (0: all; not a carousel).', type: 'number', default: 0, required: false },
        { property: 'width', description: 'CSS width.', type: 'string', default: '100%', required: false },
        { property: 'align', description: 'Place when narrower.', type: '\'left\' | \'center\' | \'right\'', default: '\'center\'', required: false },
        { property: 'height', description: 'Height in px (0: by the proportions); wins over ratio.', type: 'number', default: 0, required: false },
        { property: 'ratio', description: 'Proportions (auto: its own; a video 16:9)', type: 'MediaRatio', default: '\'auto\'', required: false },
        { property: 'fit', description: 'How a picture fills a set height or ratio.', type: '\'contain\' | \'cover\' | \'fill\' | \'scale-down\' | \'none\'', default: '\'contain\'', required: false },
        { property: 'zoom', description: 'Pictures and videos can be enlarged.', type: 'boolean', default: true, required: false },
        { property: 'layout', description: 'Grid, side by side (row), one under another (stack), masonry, justified rows or a carousel.', type: 'MediaLayout', default: '\'grid\'', required: false },
        { property: 'columns', description: 'Grid and masonry: at most so many, 1 to 6.', type: 'number', default: 2, required: false },
        { property: 'minWidth', description: 'Grid, masonry and carousel: fewer next to each other when they would be narrower, in px (0: always as set).', type: 'number', default: 140, required: false },
        { property: 'rowHeight', description: 'Justified: about how high a row is in px.', type: 'number', default: 220, required: false },
        { property: 'gap', description: 'Space between them in px.', type: 'number', default: 12, required: false },
        { property: 'wrap', description: 'Row: onto more lines instead of scrolling.', type: 'boolean', default: false, required: false },
        { property: 'itemWidth', description: 'Row: width of each in px.', type: 'number', default: 240, required: false },
        { property: 'grow', description: 'Row: they grow to fill it.', type: 'boolean', default: false, required: false },
        { property: 'justify', description: 'Row: how they spread.', type: 'MediaJustify', default: '\'start\'', required: false },
        { property: 'itemsAlign', description: 'Row and stack: how they line up.', type: 'MediaItemsAlign', default: '\'start\'', required: false },
        { property: 'perView', description: 'Carousel: how many are in view.', type: 'number', default: 1, required: false },
        { property: 'peek', description: 'Carousel: how much of the next one shows in px.', type: 'number', default: 0, required: false },
        { property: 'autoplay', description: 'Turns every this many seconds (0: never)', type: 'number', default: 0, required: false },
        { property: 'loop', description: 'Goes round past the last one.', type: 'boolean', default: true, required: false },
        { property: 'arrows', description: 'Previous and next buttons.', type: 'boolean', default: true, required: false },
        { property: 'dots', description: 'A dot for each.', type: 'boolean', default: true, required: false },
        { property: 'counter', description: '"2 / 5".', type: 'boolean', default: true, required: false },
        { property: 'thumbnails', description: 'A strip of small pictures.', type: 'boolean', default: false, required: false },
    ];

    const pageSections = [
        { id: 'overview', title: 'Overview' },
        { id: 'basic-usage', title: 'Basic Usage' },
        { id: 'live-example', title: 'Live Example' },
        { id: 'kinds', title: 'Videos & Pages' },
        { id: 'layouts', title: 'Masonry, Rows & Limit' },
        { id: 'keys', title: 'Keyboard' },
        { id: 'props', title: 'Props' },
    ];

    const code = `<ContainersMediaGallery :items="pictures" layout="grid" :columns="3" ratio="4:3" fit="cover"/>
<ContainersMediaGallery :items="pictures" layout="carousel" :autoplay="5" thumbnails/>
<ContainersMediaGallery kind="video" :items="[{ url: 'https://youtu.be/…', caption: 'Intro' }]"/>`;

    const kindsCode = `<ContainersMediaGallery :items="[
    { url: '/picture.jpg', caption: 'Picture' },
    { url: 'https://youtu.be/…', kind: 'video', poster: '/poster.jpg' },
    { url: 'https://www.openstreetmap.org/export/embed.html?…', kind: 'embed' },
]" ratio="16:9" fit="cover"/>

// app/app.config.ts: the sites pages may be embedded from
export default defineAppConfig({ foobar: { mediaEmbedHosts: ['openstreetmap.org'] } });`;

    const layoutsCode = `<ContainersMediaGallery :items="pictures" layout="masonry" :columns="4"/>
<ContainersMediaGallery :items="pictures" layout="justified" :row-height="140" :limit="5"/>`;
</script>

<template>
    <div class="flex gap-4">
        <DocsArticle title="ContainersMediaGallery">
            <template #header>
                <b>ContainersMediaGallery</b> shows pictures, videos and embedded pages with captions: in a grid, side by side, one under
                another, as masonry, in justified rows or in a carousel. One lightbox browses through all the pictures and videos.
            </template>

            <DocsArticleSection id="basic-usage" title="Basic Usage">
                <template #description>
                    Give <b>items</b> with <b>url</b>, <b>caption</b> and <b>alt</b>, and pick a <b>layout</b>. With <b>kind="video"</b> an
                    item is a file, a YouTube or a Vimeo address. A set <b>height</b> wins over <b>ratio</b>.
                </template>
                <DocsCodeExample eyebrow="Example" title="Basic usage" language="vue">{{ code }}</DocsCodeExample>
                <ContainersMediaGallery :items="pictures" layout="grid" :columns="3" ratio="4:3" fit="cover"/>
            </DocsArticleSection>

            <DocsArticleSection id="live-example" title="Live Example">
                <div class="grid grid-cols-1 @3xl/article:grid-cols-2 gap-4">
                    <DocsPanel icon="tabler:adjustments-horizontal" eyebrow="Playground" title="Controls" body-class="p-4">
                        <div class="grid grid-cols-2 gap-2">
                            <InputsHelpersInputWrapper slim label="Layout" class="col-span-2">
                                <template #input><ButtonsTabs v-model="layout" :tabs="tabsOf(['grid', 'masonry', 'justified', 'row', 'stack', 'carousel'])" slim/></template>
                            </InputsHelpersInputWrapper>
                            <InputsHelpersInputWrapper slim label="Ratio" class="col-span-2">
                                <template #input><ButtonsTabs v-model="ratio" :tabs="tabsOf(['auto', '16:9', '4:3', '1:1'])" slim/></template>
                            </InputsHelpersInputWrapper>
                            <InputsNumber v-model="count" slim label="Pictures" name="galleryCount" :min="0" :max="8"/>
                            <InputsNumber v-model="columns" slim label="Columns" name="galleryColumns" :min="1" :max="6"/>
                            <InputsNumber v-model="gap" slim label="Gap" name="galleryGap" :min="0" :max="64" :increment="4"/>
                            <InputsNumber v-model="autoplay" slim label="Autoplay (s)" name="galleryAutoplay" :min="0" :max="10"/>
                            <InputsNumber v-model="perView" slim label="In view (carousel)" name="galleryPerView" :min="1" :max="4"/>
                            <InputsNumber v-model="peek" slim label="Peek (carousel)" name="galleryPeek" :min="0" :max="96" :increment="8"/>
                            <InputsNumber v-model="rowHeight" slim label="Row height (justified)" name="galleryRowHeight" :min="80" :max="320" :increment="20"/>
                            <InputsNumber v-model="limit" slim label="Limit (+N)" name="galleryLimit" :min="0" :max="8"/>
                            <InputsCheckBox v-model="loop" slim label="Loop" name="galleryLoop"/>
                            <InputsCheckBox v-model="thumbnails" slim label="Thumbnails" name="galleryThumbnails"/>
                            <InputsCheckBox v-model="wrap" slim label="Wrap (row)" name="galleryWrap"/>
                        </div>
                    </DocsPanel>

                    <DocsPanel icon="tabler:test-pipe" eyebrow="Preview" title="Rendered Component" body-class="p-4">
                        <ContainersMediaGallery :items="mixed.slice(0, count)" :layout="layout" :ratio="ratio" fit="cover" :columns="columns" :gap="gap" :autoplay="autoplay" :loop="loop" :thumbnails="thumbnails" :wrap="wrap"
                            :limit="limit" :per-view="perView" :peek="peek" :row-height="rowHeight"/>
                    </DocsPanel>
                </div>
            </DocsArticleSection>

            <DocsArticleSection id="kinds" title="Videos & Pages">
                <template #description>
                    An item's own <b>kind</b> wins over the gallery's. A YouTube or Vimeo player loads only after a click, so nothing is sent to
                    its site before; give a <b>poster</b> for a picture. Embedded pages come only from <b>foobar.mediaEmbedHosts</b> in the
                    app's config (none by default) and are left out of the lightbox.
                </template>
                <DocsCodeExample eyebrow="Example" title="Mixed items" language="vue">{{ kindsCode }}</DocsCodeExample>
                <ContainersMediaGallery :items="kinds" ratio="16:9" fit="cover"/>
            </DocsArticleSection>

            <DocsArticleSection id="layouts" title="Masonry, Rows & Limit">
                <template #description>
                    Give <b>width</b> and <b>height</b> with the pictures, so their places are right before they load (without
                    them masonry and justified rows can move while loading). With a <b>limit</b> the last
                    one shows how many more there are and opens the lightbox; a gallery the lightbox can not show whole opens in place.
                </template>
                <DocsCodeExample eyebrow="Example" title="Different proportions" language="vue">{{ layoutsCode }}</DocsCodeExample>
                <ContainersMediaGallery :items="mixed" layout="masonry" :columns="4"/>
                <ContainersMediaGallery :items="mixed" layout="justified" :row-height="140" :limit="5"/>
            </DocsArticleSection>

            <DocsArticleSection id="keys" title="Keyboard">
                <template #description>
                    In a carousel <b>⇐/⇒</b> turn it and <b>Home / End</b> go to the first and the last. It does not turn by itself while the
                    pointer or the keyboard focus is on it, while a video plays, under the lightbox, off the screen or with reduced motion.
                </template>
            </DocsArticleSection>

            <DocsArticleSection id="props" title="Props">
                <DocsPropsTable :rows="documentedProps"/>
            </DocsArticleSection>
        </DocsArticle>

        <DocsOnThisPage :sections="pageSections"/>
    </div>
</template>
