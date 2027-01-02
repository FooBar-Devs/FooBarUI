<!-- @version-of MotionSwap (versioned with its parent, see utils/componentVersions.ts) -->
<script setup lang="ts">
    // One kept content of MotionSwap. It keeps its own key, so a content that is not shown still draws its own slot
    defineProps({
        name: { type: [String, Number] as PropType<SwapKey>, required: true }, // the key of this content
    });
</script>

<template>
    <div>
        <slot v-if="$slots[String(name)]" :name="String(name)" :current="name"/>
        <slot v-else :current="name"/>
    </div>
</template>
