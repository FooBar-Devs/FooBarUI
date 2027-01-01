<!-- @version-of DataLoading (versioned with its parent, see utils/componentVersions.ts) -->
<script setup lang="ts">
    // One grey shape of a skeleton, also for your own ones: its size comes from classes (h-3 w-1/2, size-10…)
    defineProps({
        circle: { type: Boolean, default: false, required: false }, // round, e.g. for a picture of a person
        box:    { type: Boolean, default: false, required: false }, // rounder corners, for pictures, inputs and buttons
    });
</script>

<template>
    <div aria-hidden="true" class="shrink-0 max-w-full bg-UI-bg-dark/10 dark:bg-UI-bg-light/10" :class="circle ? 'rounded-full' : box ? 'rounded-md' : 'rounded-sm'"/>
</template>
