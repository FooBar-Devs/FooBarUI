<!-- @version-of ContainersMediaGallery (versioned with its parent, see utils/componentVersions.ts) -->
<script setup lang="ts">
    import type { PropType } from 'vue';

    // One video of ContainersMediaGallery or ContainersImageLightbox: a file, or a YouTube or Vimeo player that loads (and
    // contacts its site) only after a click on its picture. With a set height or proportions it is contained in a box of
    // that size; otherwise a player is 16:9 and a file keeps its own proportions
    const props = defineProps({
        // content
        url:    { type: String, required: true },
        title:  { type: String, default: '', required: false },         // the player's title
        poster: { type: String, default: '', required: false },         // the picture before it plays

        // size
        height: { type: Number, default: 0, required: false },          // px, 0: by the proportions
        ratio:  { type: String as PropType<MediaRatio>, default: 'auto', required: false },
        fill:   { type: Boolean, default: false, required: false },     // takes the size of what it is in

        // false: out of view, so it stops (a player is unloaded)
        active: { type: Boolean, default: true, required: false },
    });

    const emit = defineEmits<{ (e: 'playing', value: boolean): void }>();

    const started = ref(false); // the player has been asked for
    const box = ref<HTMLElement | null>(null);
    const file = ref<HTMLVideoElement | null>(null);
    const frame = ref<HTMLIFrameElement | null>(null);
    const { width, height: boxHeight } = useElementSize(box);

    const source = computed(() => mediaVideoSource(props.url));
    const boxed = computed(() => props.fill || !!props.height || props.ratio !== 'auto' || !source.value.file);
    const boxClass = computed(() => props.fill ? 'h-full' : props.height ? '' : mediaRatioClass(props.ratio));
    const boxStyle = computed(() => props.height && !props.fill ? { height: `${props.height}px` } : {});
    // the player inside the box, centred
    const playerStyle = computed(() => {
        const size = mediaContainPlayer({ width: width.value, height: boxHeight.value });
        return { width: `${size.width}px`, height: `${size.height}px` };
    });

    // Loads the player and starts it; the focus goes to it, as the button it was on is gone
    const start = async (): Promise<void> => {
        started.value = true;
        emit('playing', true);
        await nextTick();
        frame.value?.focus({ preventScroll: true });
    };

    // Stops the file or unloads the player
    const stop = (): void => {
        file.value?.pause();
        if (!started.value) return;
        started.value = false;
        emit('playing', false);
    };

    watch(() => [props.active, props.url], ([active], [, previousUrl]) => { if (!active || previousUrl !== props.url) stop(); });

    onBeforeUnmount(() => emit('playing', false));
</script>

<template>
    <div class="w-full" :class="{ 'h-full': fill }">
        <div ref="box" :class="boxed ? ['relative w-full overflow-hidden rounded-lg bg-black', boxClass] : ''" :style="boxStyle">
            <!-- A FILE: in the box, or with its own proportions -->
            <video v-if="source.file" ref="file" :src="source.file" :poster="poster || undefined" :aria-label="title || undefined" controls
                playsinline preload="metadata" :class="boxed ? 'absolute inset-0 size-full object-contain' : 'w-full rounded-lg bg-black'"
                @play="emit('playing', true)" @pause="emit('playing', false)" @ended="emit('playing', false)"/>

            <!-- A PLAYER: after the click -->
            <iframe v-else-if="started" ref="frame" :src="mediaAutoplayUrl(source.embed)" :title="title || $t('ui.video.video')"
                allow="autoplay; encrypted-media; fullscreen; picture-in-picture" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"
                class="absolute translate-center max-w-none border-0" :style="playerStyle"/>

            <!-- ITS PICTURE: a click plays it -->
            <button v-else type="button" class="group/play absolute inset-0 flex-center rounded-lg cursor-pointer outline-none
                    focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-UI-primary-light dark:focus-visible:ring-UI-primary-dark"
                :aria-label="`${$t('ui.gallery.play')}: ${title || source.provider}`" @click="start">
                <img v-if="poster" :src="poster" alt="" loading="lazy" decoding="async" class="absolute inset-0 wh-full object-cover">
                <span class="relative flex-center size-12 rounded-full transition-150 group-hover/play:scale-110
                    bg-UI-primary-light dark:bg-UI-primary-dark text-UI-text-light dark:text-UI-text-dark">
                    <Icon name="tabler:player-play-filled" class="text-xl" aria-hidden="true"/>
                </span>
                <span class="absolute bottom-2 left-2 px-2 py-0.5 rounded-md text-2xs text-white bg-black/50" aria-hidden="true">{{ source.provider }}</span>
            </button>
        </div>
    </div>
</template>
