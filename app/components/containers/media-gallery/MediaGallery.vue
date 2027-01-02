<!-- @version 1.0.1 (ContainersMediaGallery, see utils/componentVersions.ts) -->
<script setup lang="ts">
    import type { PropType } from 'vue';

    // Pictures, videos and embedded pages with captions: in a grid, side by side, one under another, as masonry, in
    // justified rows or in a carousel (swiped, turned with the arrow keys or by itself). One lightbox enlarges them all
    const props = defineProps({
        // content
        items:      { type: Array as PropType<MediaEntry[]>, default: () => [], required: false }, // what is shown: { url, kind, caption, alt, thumb, poster, width, height }
        kind:       { type: String as PropType<MediaKind>, default: 'image', required: false }, // what the items without their own kind are: pictures, videos (a file, YouTube or Vimeo address) or embedded pages
        limit:      { type: Number, default: 0, required: false },        // shows only so many, the last with "+N" for the rest (0: all; not a carousel)

        // size and place of the whole
        width:      { type: String, default: '100%', required: false },   // CSS width
        align:      { type: String as PropType<'left' | 'center' | 'right'>, default: 'center', required: false }, // place when narrower

        // each picture or video
        height:     { type: Number, default: 0, required: false },        // height in px (0: by the proportions); wins over ratio
        ratio:      { type: String as PropType<MediaRatio>, default: 'auto', required: false }, // proportions (auto: its own; a video 16:9)
        fit:        { type: String as PropType<'contain' | 'cover' | 'fill' | 'scale-down' | 'none'>, default: 'contain', required: false }, // how a picture fills a set height or ratio
        zoom:       { type: Boolean, default: true, required: false },    // pictures and videos can be enlarged

        // layout
        layout:     { type: String as PropType<MediaLayout>, default: 'grid', required: false }, // grid, side by side (row), one under another (stack), masonry, justified rows or a carousel
        columns:    { type: Number, default: 2, required: false },        // grid and masonry: at most so many, 1 to 6
        minWidth:   { type: Number, default: 140, required: false },      // grid, masonry, carousel: fewer next to each other when they would be narrower, in px (0: always as set)
        rowHeight:  { type: Number, default: 220, required: false },      // justified: about how high a row is in px
        gap:        { type: Number, default: 12, required: false },       // space between them in px
        wrap:       { type: Boolean, default: false, required: false },   // row: onto more lines instead of scrolling
        itemWidth:  { type: Number, default: 240, required: false },      // row: width of each in px
        grow:       { type: Boolean, default: false, required: false },   // row: they grow to fill it
        justify:    { type: String as PropType<MediaJustify>, default: 'start', required: false },      // row: how they spread
        itemsAlign: { type: String as PropType<MediaItemsAlign>, default: 'start', required: false },   // row and stack: how they line up

        // carousel
        perView:    { type: Number, default: 1, required: false },        // how many are in view
        peek:       { type: Number, default: 0, required: false },        // how much of the next one shows in px
        autoplay:   { type: Number, default: 0, required: false },        // turns every this many seconds (0: never)
        loop:       { type: Boolean, default: true, required: false },    // goes round past the last one
        arrows:     { type: Boolean, default: true, required: false },    // previous and next buttons
        dots:       { type: Boolean, default: true, required: false },    // a dot for each
        counter:    { type: Boolean, default: true, required: false },    // "2 / 5"
        thumbnails: { type: Boolean, default: false, required: false },   // a strip of small pictures
    });
    const index = defineModel<number>('index', { default: 0 }); // the carousel's shown one

    const { t } = useI18n();
    const pageVisibility = useDocumentVisibility();

    const ALIGN_CLASSES = { left: 'self-start', center: 'self-center', right: 'self-end' };
    const DEFAULT_RATIO = 3 / 2;    // justified: a picture whose size is not known yet
    const PLAYER_RATIO = 16 / 9;    // justified: a video or an embedded page
    const MIN_SLIDE_GAP = 4;        // carousel: the next one never touches the one in view

    const hovered = ref(false);     // the pointer is on the gallery
    const focused = ref(false);     // the keyboard focus is in it
    const stopped = ref(false);     // the carousel was stopped with its button
    const expanded = ref(false);    // "+N" was opened in place
    const lightboxOpen = ref(false);
    const lightboxIndex = ref(0);
    const playing = reactive(new Set<number>());                // positions of the videos that play
    const naturalSizes = reactive(new Map<string, MediaBox>()); // of the pictures that have loaded, by address
    const figureHeights = ref<number[]>([]);                    // masonry: measured, captions included

    const root = ref<HTMLElement | null>(null);
    const list = ref<HTMLElement | null>(null);
    const strip = ref<HTMLElement | null>(null);
    const figures = ref<HTMLElement[]>([]);
    const { width: listWidth } = useElementSize(list);
    const onScreen = useElementVisibility(root);

    // what is shown
    const entries = computed(() => props.items.filter((entry) => entry.url?.trim()).map((entry) => ({ ...entry, kind: entry.kind ?? props.kind })));
    const carousel = computed(() => props.layout === 'carousel' && entries.value.length > 1);
    const limited = computed(() => !carousel.value && !expanded.value && props.limit > 0 && props.limit < entries.value.length);
    const shown = computed(() => limited.value ? entries.value.slice(0, props.limit) : entries.value);
    const hiddenCount = computed(() => entries.value.length - shown.value.length);

    // size of each
    const sized = computed(() => !!props.height || props.ratio !== 'auto');
    const masonry = computed(() => props.layout === 'masonry' && shown.value.length > 1);
    const justified = computed(() => props.layout === 'justified' && shown.value.length > 1);
    const masonryColumns = computed(() => mediaColumns(listWidth.value, props.columns, props.gap, props.minWidth));
    const masonryPlaces = computed(() => mediaMasonry(shown.value.map((_, at) => figureHeights.value[at] ?? 0), masonryColumns.value, props.gap));
    const justifiedSizes = computed(() => justified.value && listWidth.value
        ? mediaJustified(shown.value.map((entry) => ratioOf(entry)), listWidth.value, props.rowHeight, props.gap) : []);

    // carousel
    const slideGap = computed(() => Math.max(MIN_SLIDE_GAP, props.gap));
    const inViewCount = computed(() => Math.min(entries.value.length, mediaColumns(listWidth.value, props.perView, slideGap.value, props.minWidth)));
    const slideStyle = computed(() => {
        const taken = (inViewCount.value - 1) * slideGap.value + (props.peek > 0 ? props.peek + slideGap.value : 0);
        return { flex: `0 0 calc((100% - ${taken}px) / ${inViewCount.value})` };
    });
    const { seen, lastIndex, turning, inView, goTo, step, onScroll, onGrab } = useMediaCarousel(list, index, {
        enabled: () => carousel.value,
        count: () => entries.value.length,
        perView: () => inViewCount.value,
        measured: () => listWidth.value > 0,
        loop: () => props.loop,
        autoplay: () => props.autoplay,
        paused: () => hovered.value || focused.value || stopped.value || lightboxOpen.value || playing.size > 0
            || !onScreen.value || pageVisibility.value !== 'visible',
        preload: () => onScreen.value,
    });
    const controls = computed(() => carousel.value && (props.arrows || props.dots || props.counter || props.autoplay > 0));
    const positionText = computed(() => {
        const last = index.value + inViewCount.value;
        return t('ui.gallery.position', { n: inViewCount.value > 1 ? `${index.value + 1}–${last}` : last, total: entries.value.length });
    });

    // the list's classes and style by layout
    const plainLayout = computed(() => mediaLayout({ ...props, count: shown.value.length }));
    const listLayout = computed(() => {
        if (carousel.value) return {
            // the padding leaves room for the focus ring
            listClass: 'relative flex items-center -m-0.5 p-0.5 scroll-p-0.5 overflow-x-auto overscroll-x-contain snap-x snap-mandatory scrollbar-none outline-none',
            listStyle: { gap: `${slideGap.value}px` },
        };
        if (masonry.value) return { listClass: 'relative', listStyle: { height: `${masonryPlaces.value.height}px` } };
        if (justified.value) return { listClass: 'flex flex-wrap', listStyle: { gap: `${props.gap}px` } };
        return plainLayout.value;
    });

    // what the lightbox shows: all but embedded pages
    const enlargeable = computed(() => props.zoom ? entries.value.map((_, at) => at).filter((at) => entries.value[at]!.kind !== 'embed') : []);
    const lightboxItems = computed(() => enlargeable.value.map((at) => entries.value[at]!));

    // A picture's natural size: given with it, or known since it has loaded
    const sizeOf = (entry: MediaEntry): MediaBox | undefined =>
        entry.width && entry.height ? { width: entry.width, height: entry.height } : naturalSizes.get(entry.url);

    // Width / height one takes in a justified row
    const ratioOf = (entry: MediaEntry): number => {
        const set = mediaRatioValue(props.ratio);
        if (set) return set;
        if (entry.kind !== 'image') return PLAYER_RATIO;
        const size = sizeOf(entry);
        return size ? size.width / size.height : DEFAULT_RATIO;
    };

    // The place and size of one in the list
    const figureStyle = (position: number): Record<string, string> => {
        if (carousel.value) return slideStyle.value;
        if (justified.value) return { width: justifiedSizes.value[position] ? `${justifiedSizes.value[position].width}px` : '100%' };
        if (!masonry.value) return plainLayout.value.itemStyle;
        const columns = masonryColumns.value;
        const { column, top } = masonryPlaces.value.places[position]!;
        const width = `(100% - ${(columns - 1) * props.gap}px) / ${columns}`;
        return { position: 'absolute', top: `${top}px`, left: `calc((${width} + ${props.gap}px) * ${column})`, width: `calc(${width})` };
    };

    // The set height in px (0: by the proportions); a justified row sets its own
    const heightOf = (position: number): number => justified.value ? justifiedSizes.value[position]?.height ?? props.rowHeight : props.height;

    // A picture's proportions for ContainersImagePreview: none with a height, else the set ones or its own
    const aspectOf = (entry: MediaEntry, position: number): string => {
        if (heightOf(position)) return '';
        const size = sizeOf(entry);
        return props.ratio === 'auto' && size ? `${size.width}/${size.height}` : mediaAspect(props.ratio);
    };

    // What is read out for one and shown as the title of its player
    const nameOf = (entry: MediaEntry): string => entry.alt || entry.caption || '';

    // The small picture of one in the strip ('' : an icon stands for it)
    const thumbOf = (entry: MediaEntry): string => entry.thumb || entry.poster || (entry.kind === 'image' ? entry.url : '');

    // Remembers a loaded picture's size, so layouts can place it
    const rememberSize = (entry: MediaEntry, { width, height }: MediaBox): void => {
        if (width && height) naturalSizes.set(entry.url, { width, height });
    };

    // Masonry: how high each one is (from the list, as the refs of a v-for have no fixed order)
    const measureFigures = (): void => {
        if (masonry.value && list.value) figureHeights.value = Array.from(list.value.children, (figure) => (figure as HTMLElement).offsetHeight);
    };

    // Keeps the list of videos that play
    const setPlaying = (position: number, value: boolean): void => {
        if (value) playing.add(position);
        else playing.delete(position);
    };

    // Opens the lightbox on this one
    const enlarge = (position: number): void => {
        const at = enlargeable.value.indexOf(position);
        if (at < 0) return;
        lightboxIndex.value = at;
        lightboxOpen.value = true;
    };

    // "+N": the lightbox when it can show all the hidden ones, otherwise they open in place
    const showMore = async (): Promise<void> => {
        const last = shown.value.length - 1;
        const lightboxShowsAll = entries.value.every((_, at) => at < last || enlargeable.value.includes(at));
        if (lightboxShowsAll) return enlarge(last);
        expanded.value = true;
        await nextTick();
        (list.value?.children[last] as HTMLElement | undefined)?.focus({ preventScroll: true });
    };

    // Puts the focus on the slide in view (the one that had it may have left it)
    const focusSlide = async (): Promise<void> => {
        await nextTick();
        list.value?.children[index.value]?.querySelector<HTMLElement>('[role="button"], button')?.focus({ preventScroll: true });
    };

    // The arrow keys turn the carousel, except inside a player
    const onKeydown = (event: KeyboardEvent): void => {
        const target = event.target as HTMLElement;
        if (!carousel.value || event.ctrlKey || event.metaKey || event.altKey || target.closest('video')) return;
        if (event.key === 'ArrowLeft') step(-1);
        else if (event.key === 'ArrowRight') step(1);
        else if (event.key === 'Home') goTo(0);
        else if (event.key === 'End') goTo(lastIndex.value);
        else return;
        event.preventDefault();
        if (target !== list.value && list.value?.contains(target)) focusSlide();
    };

    // Only the keyboard focus pauses: a clicked arrow keeps the focus after the pointer has left
    const onFocusIn = (event: FocusEvent): void => { focused.value = (event.target as HTMLElement).matches(':focus-visible'); };

    // The focus left the gallery, not only moved inside it
    const onFocusOut = (event: FocusEvent): void => {
        if (!root.value?.contains(event.relatedTarget as Node | null)) focused.value = false;
    };

    // masonry: measured before the paint, so nothing jumps
    useResizeObserver(figures, measureFigures);
    watch([masonry, () => shown.value.length], measureFigures, { flush: 'post' });

    // the carousel follows the lightbox, and after it the focus goes to the one it ended on
    watch(lightboxIndex, (at) => {
        const position = enlargeable.value[at];
        if (lightboxOpen.value && carousel.value && position !== undefined && !inView(position)) goTo(position);
    });
    watch(lightboxOpen, (open) => { if (!open && carousel.value) focusSlide(); });

    // the strip keeps the shown one in its middle
    watch(index, () => {
        const thumb = strip.value?.children[index.value] as HTMLElement | undefined;
        if (!strip.value || !thumb) return;
        strip.value.scrollTo({ left: thumb.offsetLeft - (strip.value.clientWidth - thumb.clientWidth) / 2, behavior: motionReduced() ? 'instant' : 'smooth' });
    }, { flush: 'post' });
</script>

<template>
    <div class="flex flex-col w-full">
        <!-- NOTHING YET -->
        <p v-if="!entries.length" class="text-xs opacity-60">{{ $t('ui.gallery.empty') }}</p>

        <!-- PICTURES, VIDEOS AND PAGES -->
        <div v-else ref="root" class="flex flex-col max-w-full gap-2" :class="ALIGN_CLASSES[align]" :style="{ width }"
            @pointerenter="hovered = true" @pointerleave="hovered = false" @focusin="onFocusIn" @focusout="onFocusOut" @keydown="onKeydown">
            <div ref="list" :class="listLayout.listClass" :style="listLayout.listStyle" :tabindex="carousel ? (zoom ? -1 : 0) : undefined"
                @scroll.passive="onScroll" @wheel.passive="onGrab" @pointerdown="onGrab">
                <figure v-for="(entry, position) in shown" :key="`${position}:${entry.url}`" ref="figures" tabindex="-1"
                    class="flex flex-col min-w-0 gap-1.5 outline-none" :class="{ 'snap-start': carousel }"
                    :style="figureStyle(position)" :inert="carousel && !inView(position)">
                    <div v-if="!carousel || seen.has(position)" class="group/media relative w-full">
                        <div :inert="limited && position === shown.length - 1">
                            <!-- PICTURE: its height and fit; a click enlarges it -->
                            <ContainersImagePreview v-if="entry.kind === 'image'" :image="entry.url" :alt="nameOf(entry)"
                                :aspect="aspectOf(entry, position)" :fit="sized || justified ? fit : 'contain'"
                                :placeholder="entry.thumb ? 'blur' : 'skeleton'" :placeholder-image="entry.thumb" :loading="carousel && onScreen ? 'eager' : 'lazy'"
                                :fullscreen="zoom" :lightbox="false" class="w-full rounded-lg overflow-hidden" :class="{ 'min-h-24': !justified }"
                                :style="heightOf(position) ? { height: `${heightOf(position)}px` } : {}"
                                @load="rememberSize(entry, $event)" @open="enlarge(position)"/>

                            <!-- VIDEO: stops out of view and under the lightbox -->
                            <template v-else-if="entry.kind === 'video'">
                                <ContainersMediaGalleryVideo :url="entry.url" :title="nameOf(entry)" :poster="entry.poster || entry.thumb" :height="heightOf(position)"
                                    :ratio="ratio" :active="!lightboxOpen && (!carousel || inView(position))" @playing="setPlaying(position, $event)"/>
                                <div v-if="zoom && !playing.has(position)" class="absolute top-1.5 right-1.5 p-1 rounded-lg backdrop-blur-sm
                                    bg-UI-bg-light/75 dark:bg-UI-bg-dark/75 transition-150 opacity-0 pointer-coarse:opacity-100
                                    group-hover/media:opacity-100 group-focus-within/media:opacity-100">
                                    <ButtonsButton slim icon outline color="primary" :aria-label="`${$t('ui.gallery.enlarge')}: ${nameOf(entry)}`"
                                        v-tip="$t('ui.gallery.enlarge')" @click="enlarge(position)">
                                        <Icon name="tabler:arrows-maximize" class="text-sm" aria-hidden="true"/>
                                    </ButtonsButton>
                                </div>
                            </template>

                            <!-- EMBEDDED PAGE -->
                            <ContainersMediaGalleryEmbed v-else :url="entry.url" :title="nameOf(entry)" :height="heightOf(position)" :ratio="ratio"/>
                        </div>

                        <!-- HOW MANY MORE -->
                        <button v-if="limited && position === shown.length - 1" type="button" class="absolute inset-0 flex-center rounded-lg
                                text-lg font-bold text-white bg-black/50 hover:bg-black/60 cursor-pointer outline-none transition-300
                                focus-visible:ring-2 focus-visible:ring-UI-primary-light dark:focus-visible:ring-UI-primary-dark"
                            :aria-label="$t('ui.gallery.more', { n: hiddenCount })" v-tip="$t('ui.gallery.more', { n: hiddenCount })" @click="showMore">
                            +{{ hiddenCount }}
                        </button>
                    </div>

                    <figcaption v-if="entry.caption" class="text-xs text-center opacity-70">{{ entry.caption }}</figcaption>
                </figure>
            </div>

            <!-- CAROUSEL: small pictures to pick one -->
            <div v-if="carousel && thumbnails" ref="strip" class="relative flex gap-1.5 p-0.5 pb-1 overflow-x-auto" role="group" :aria-label="$t('ui.gallery.thumbnails')">
                <button v-for="(entry, i) in entries" :key="`thumb:${i}:${entry.url}`" type="button"
                    class="shrink-0 flex-center w-16 h-12 overflow-hidden rounded-md cursor-pointer input-bg outline-none ring-2 transition-150
                        focus-visible:opacity-100 focus-visible:ring-UI-primary-light dark:focus-visible:ring-UI-primary-dark"
                    :class="inView(i) ? 'ring-UI-primary-light dark:ring-UI-primary-dark' : 'ring-transparent opacity-60 hover:opacity-100'"
                    :aria-label="$t('ui.gallery.show', { n: i + 1 })" :aria-current="inView(i)" @click="goTo(i)">
                    <img v-if="thumbOf(entry)" :src="thumbOf(entry)" alt="" class="size-full object-cover" loading="lazy" decoding="async">
                    <Icon v-else :name="entry.kind === 'video' ? 'tabler:video' : 'tabler:app-window'" class="text-xl opacity-70" aria-hidden="true"/>
                </button>
            </div>

            <!-- CAROUSEL: pause, previous, dots, where it is, next (as set) -->
            <ContainersMediaGalleryControls v-if="controls" :index="index" :places="lastIndex + 1" :text="positionText" :total="entries.length"
                :arrows="arrows" :dots="dots" :counter="counter" :loop="loop" :autoplay="autoplay > 0" :stopped="stopped" :turning="turning"
                @step="step" @go="goTo" @toggle="stopped = !stopped"/>

            <!-- LIGHTBOX: one for all of them -->
            <ContainersImageLightbox v-if="zoom" v-model:open="lightboxOpen" v-model:index="lightboxIndex" :items="lightboxItems"/>
        </div>
    </div>
</template>
