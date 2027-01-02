<!-- @version-of ContainersMediaGallery (versioned with its parent, see utils/componentVersions.ts) -->
<script setup lang="ts">
    import type { PropType } from 'vue';

    // One embedded page of ContainersMediaGallery, only from the sites the app allows (foobar.mediaEmbedHosts in app.config)
    const props = defineProps({
        url:    { type: String, required: true },
        title:  { type: String, default: '', required: false },     // the frame's title
        height: { type: Number, default: 0, required: false },      // px, 0: by the proportions
        ratio:  { type: String as PropType<MediaRatio>, default: 'auto', required: false }, // auto: DEFAULT_HEIGHT
    });

    const { foobar } = useAppConfig();

    const DEFAULT_HEIGHT = 480;

    const allowed = computed(() => mediaEmbedAllowed(props.url, foobar.mediaEmbedHosts as string[]));
    const frameStyle = computed(() => {
        const height = props.height || (props.ratio === 'auto' ? DEFAULT_HEIGHT : 0);
        return height ? { height: `${height}px` } : {};
    });
</script>

<template>
    <iframe v-if="allowed" :src="url" :title="title || url" class="w-full rounded-lg border-0" :class="ratio !== 'auto' && !height ? mediaRatioClass(ratio) : ''"
        :style="frameStyle" sandbox="allow-scripts allow-same-origin allow-popups allow-forms allow-presentation" allow="fullscreen; clipboard-write"
        allowfullscreen referrerpolicy="strict-origin-when-cross-origin" loading="lazy"/>
    <p v-else class="text-xs opacity-60">{{ $t('ui.gallery.embedBlocked') }}</p>
</template>
