<script setup lang="ts">
    // Marks something in progress (not yet reviewed in detail): a labelled mark, or only its icon in a list
    defineProps<{
        iconOnly?: boolean;
    }>();

    const TIP = 'Work in progress: not reviewed in detail yet, it may still change';
</script>

<template>
    <span v-if="iconOnly" role="img" aria-label="Work in progress" v-tip="TIP"
        class="inline-flex shrink-0 text-UI-warning-light dark:text-UI-warning-dark">
        <Icon name="tabler:barrier-block" aria-hidden="true" class="size-3.5"/>
    </span>
    <TextMark v-else color="warning" icon="tabler:barrier-block" v-tip="TIP">Work in progress</TextMark>
</template>
