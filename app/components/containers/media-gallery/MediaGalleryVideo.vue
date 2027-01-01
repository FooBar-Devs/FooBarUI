<!-- @version-of ContainersMediaGallery (versioned with its parent, see utils/componentVersions.ts) -->
<script setup lang="ts">
    import type { PropType } from 'vue';

    // One video of ContainersMediaGallery: a YouTube or Vimeo player or a file. With a set height or proportions it is
    // contained in a box of that size; otherwise a player is 16:9 and a file keeps its own proportions
    const props = defineProps({
        url:    { type: String, required: true },
        title:  { type: String, default: '', required: false },     // the player's title
        height: { type: Number, default: 0, required: false },      // px, 0: by the proportions
        ratio:  { type: String as PropType<MediaRatio>, default: 'auto', required: false },
    });

    const box = ref<HTMLElement | null>(null);
    const { width, height: boxHeight } = useElementSize(box);

    const source = computed(() => mediaVideoSource(props.url));
    const sized = computed(() => !!props.height || props.ratio !== 'auto');
    // the player inside the box, centred
    const playerStyle = computed(() => {
        const size = mediaContainPlayer({ width: width.value, height: boxHeight.value });
        return { width: `${size.width}px`, height: `${size.height}px` };
    });
</script>

<template>
    <div class="w-full">
        <!-- A FILE WITH NOTHING SET: its own proportions -->
        <video v-if="source.file && !sized" :src="source.file" :aria-label="title || undefined" controls class="w-full rounded-lg bg-black"/>

        <!-- A BOX OF THE SET SIZE: the file or the player centred in it -->
        <div v-else ref="box" class="relative w-full overflow-hidden rounded-lg bg-black" :class="height ? '' : mediaRatioClass(ratio)"
            :style="height ? { height: `${height}px` } : {}">
            <video v-if="source.file" :src="source.file" :aria-label="title || undefined" controls class="absolute inset-0 size-full object-contain"/>
            <iframe v-else :src="source.embed" :title="title || $t('ui.video.video')" allowfullscreen loading="lazy"
                class="absolute translate-center max-w-none border-0" :style="playerStyle"/>
        </div>
    </div>
</template>
