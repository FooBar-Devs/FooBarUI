<!-- @version 0.1.0 (ContainersMediaGallery, work in progress, see utils/componentVersions.ts) -->
<script setup lang="ts">
    import type { PropType } from 'vue';

    // Pictures or videos with captions, laid out in a grid, side by side, one under another or in a carousel (turning by
    // itself when asked; the pointer or the focus on it pauses it). Enlarged pictures browse through all of them
    const props = defineProps({
        // content
        items:      { type: Array as PropType<MediaEntry[]>, default: () => [], required: false }, // what is shown: { url, caption, alt }
        kind:       { type: String as PropType<'image' | 'video'>, default: 'image', required: false }, // pictures or videos (a file, YouTube or Vimeo address)

        // size and place of the whole
        width:      { type: String, default: '100%', required: false },   // CSS width
        align:      { type: String as PropType<'left' | 'center' | 'right'>, default: 'center', required: false }, // place when narrower

        // each picture or video
        height:     { type: Number, default: 0, required: false },        // height in px (0: by the proportions); wins over ratio
        ratio:      { type: String as PropType<MediaRatio>, default: 'auto', required: false }, // proportions (auto: its own; a video 16:9)
        fit:        { type: String as PropType<'contain' | 'cover' | 'fill' | 'scale-down' | 'none'>, default: 'contain', required: false }, // how a picture fills a set height or ratio
        zoom:       { type: Boolean, default: true, required: false },    // a click enlarges a picture

        // layout
        layout:     { type: String as PropType<MediaLayout>, default: 'grid', required: false }, // grid, side by side (row), one under another (stack) or a carousel
        columns:    { type: Number, default: 2, required: false },        // grid: 1 to 6
        gap:        { type: Number, default: 12, required: false },       // space between them in px
        wrap:       { type: Boolean, default: false, required: false },   // row: onto more lines instead of scrolling
        itemWidth:  { type: Number, default: 240, required: false },      // row: width of each in px
        grow:       { type: Boolean, default: false, required: false },   // row: they grow to fill it
        justify:    { type: String as PropType<MediaJustify>, default: 'start', required: false },      // row: how they spread
        itemsAlign: { type: String as PropType<MediaItemsAlign>, default: 'start', required: false },   // row and stack: how they line up

        // carousel
        autoplay:   { type: Number, default: 0, required: false },        // turns every this many seconds (0: never)
        loop:       { type: Boolean, default: true, required: false },    // goes round past the last one
        arrows:     { type: Boolean, default: true, required: false },    // previous and next buttons
        dots:       { type: Boolean, default: true, required: false },    // a dot for each
        counter:    { type: Boolean, default: true, required: false },    // "2 / 5"
        thumbnails: { type: Boolean, default: false, required: false },   // a strip of small pictures
    });
    const index = defineModel<number>('index', { default: 0 }); // the carousel's shown one

    const { t } = useI18n();

    const ALIGN_CLASSES = { left: 'self-start', center: 'self-center', right: 'self-end' };

    const paused = ref(false); // the pointer or the focus is on the carousel
    let timer: ReturnType<typeof setInterval> | undefined;

    const entries = computed(() => props.items.filter((entry) => entry.url.trim()));
    const carousel = computed(() => props.layout === 'carousel' && entries.value.length > 1);
    // what is on screen: the carousel's one, or all of them
    const visible = computed(() => {
        const all = entries.value.map((entry, position) => ({ entry, position }));
        return carousel.value ? all.filter(({ position }) => position === index.value) : all;
    });
    const layout = computed(() => mediaLayout({ ...props, count: entries.value.length }));
    // as wide as its widest text, so nothing around it moves
    const counterStyle = computed(() => ({ minWidth: `${String(entries.value.length).length * 2 + 3}ch` }));
    const controls = computed(() => carousel.value && (props.arrows || props.dots || props.counter));
    const thumbnailsShown = computed(() => carousel.value && props.kind === 'image' && props.thumbnails);
    const sized = computed(() => !!props.height || props.ratio !== 'auto');
    const heightStyle = computed(() => props.height ? { height: `${props.height}px` } : {});
    const imageAspect = computed(() => props.height ? '' : mediaAspect(props.ratio));
    const pictures = computed(() => props.kind === 'image' ? entries.value.map((entry) => entry.url) : []);
    const positionText = computed(() => t('ui.gallery.position', { n: index.value + 1, total: entries.value.length }));

    // Shows the next (1) or previous (-1) one: round the end, or stopping there without loop
    function step(by: number): void {
        const count = entries.value.length;
        index.value = props.loop ? (index.value + by + count) % count : Math.min(count - 1, Math.max(0, index.value + by));
    }

    // Turns the carousel by itself (not while paused or when motion is reduced; without loop it stops at the last)
    function restartTimer(): void {
        if (timer) clearInterval(timer);
        timer = undefined;
        if (!carousel.value || props.autoplay <= 0) return;
        timer = setInterval(() => {
            if (paused.value || motionReduced() || (!props.loop && index.value === entries.value.length - 1)) return;
            step(1);
        }, props.autoplay * 1000);
    }

    // a removed picture never leaves the carousel past the end
    watch(() => entries.value.length, (length) => { if (index.value >= length) index.value = Math.max(0, length - 1); });
    watch(() => [carousel.value, props.autoplay], restartTimer, { immediate: true });

    onBeforeUnmount(() => { if (timer) clearInterval(timer); });
</script>

<template>
    <div class="flex flex-col w-full">
        <!-- NOTHING YET -->
        <p v-if="!entries.length" class="text-xs opacity-60">{{ $t('ui.gallery.empty') }}</p>

        <!-- PICTURES OR VIDEOS -->
        <div v-else class="flex flex-col max-w-full gap-2" :class="ALIGN_CLASSES[align]" :style="{ width }"
            @pointerenter="paused = true" @pointerleave="paused = false" @focusin="paused = true" @focusout="paused = false">
            <div :class="layout.listClass" :style="layout.listStyle">
                <figure v-for="{ entry, position } in visible" :key="`${position}:${entry.url}`" class="flex flex-col min-w-0 gap-1.5" :style="layout.itemStyle">
                    <!-- PICTURE: its height and fit; a click enlarges it (browsing all of them) when allowed -->
                    <ContainersImagePreview v-if="kind === 'image'" :key="`${entry.url}:${height || imageAspect}`" :image="entry.url"
                        :alt="entry.alt || entry.caption || ''" :aspect="imageAspect" :fit="sized ? fit : 'contain'" :fullscreen="zoom" :gallery="pictures"
                        class="w-full min-h-24 rounded-lg overflow-hidden" :style="heightStyle"/>

                    <!-- VIDEO: its height or proportions -->
                    <ContainersMediaGalleryVideo v-else :url="entry.url" :title="entry.caption || entry.alt || ''" :height="height" :ratio="ratio"/>

                    <figcaption v-if="entry.caption" class="text-xs text-center opacity-70">{{ entry.caption }}</figcaption>
                </figure>
            </div>

            <!-- CAROUSEL: small pictures to pick one -->
            <div v-if="thumbnailsShown" class="flex gap-1.5 overflow-x-auto pb-1" role="group" :aria-label="$t('ui.gallery.thumbnails')">
                <button v-for="(entry, i) in entries" :key="`thumb:${i}:${entry.url}`" type="button"
                    class="shrink-0 w-16 h-12 overflow-hidden rounded-md cursor-pointer transition-150 outline-none ring-2
                        focus-visible:ring-UI-primary-light dark:focus-visible:ring-UI-primary-dark"
                    :class="i === index ? 'ring-UI-primary-light dark:ring-UI-primary-dark' : 'ring-transparent opacity-60 hover:opacity-100'"
                    :aria-label="$t('ui.gallery.show', { n: i + 1 })" :aria-current="i === index" @click="index = i">
                    <img :src="entry.url" alt="" class="size-full object-cover" loading="lazy">
                </button>
            </div>

            <!-- CAROUSEL: previous, dots, where it is, next (as set) -->
            <div v-if="controls" class="flex items-center justify-center gap-2" role="group" :aria-label="$t('ui.gallery.carousel')">
                <ButtonsButton v-if="arrows" icon slim outline color="neutral" :disabled="!loop && index === 0"
                    :aria-label="$t('ui.gallery.previous')" v-tip="$t('ui.gallery.previous')" @click="step(-1)">
                    <Icon name="tabler:chevron-left" class="text-base" aria-hidden="true"/>
                </ButtonsButton>
                <div v-if="dots" class="flex items-center gap-1.5">
                    <button v-for="(entry, i) in entries" :key="`${i}:${entry.url}`" type="button"
                        class="size-2 rounded-full cursor-pointer transition-150 outline-none focus-visible:ring-2 focus-visible:ring-UI-primary-light dark:focus-visible:ring-UI-primary-dark"
                        :class="i === index ? 'bg-UI-primary-light dark:bg-UI-primary-dark' : 'bg-UI-bg-dark/25 dark:bg-UI-bg-light/25 hover:bg-UI-bg-dark/50 dark:hover:bg-UI-bg-light/50'"
                        :aria-label="$t('ui.gallery.show', { n: i + 1 })" :aria-current="i === index" @click="index = i"/>
                </div>
                <span v-if="counter" class="text-2xs text-center tabular-nums opacity-60" :style="counterStyle" aria-live="polite">{{ positionText }}</span>
                <ButtonsButton v-if="arrows" icon slim outline color="neutral" :disabled="!loop && index === entries.length - 1"
                    :aria-label="$t('ui.gallery.next')" v-tip="$t('ui.gallery.next')" @click="step(1)">
                    <Icon name="tabler:chevron-right" class="text-base" aria-hidden="true"/>
                </ButtonsButton>
            </div>
        </div>
    </div>
</template>
