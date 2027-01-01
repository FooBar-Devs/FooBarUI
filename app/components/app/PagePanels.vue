<!-- @version 0.1.0 (AppPagePanels, work in progress, see utils/componentVersions.ts) -->
<script setup lang="ts">
    // The panels of a page with its padding, and a button that lets them fill the whole space (the blocks inside then lose
    // their rounding and shadow: ContainersBlock reads pageExpanded)
    defineProps({
        paddedClass: { type: String, default: 'px-20 py-12 gap-4', required: false }, // the spacing while not expanded
    });
    const expanded = defineModel<boolean>('expanded', { default: false });

    const { t } = useI18n();

    // the toggle names the action it will take
    const label = computed(() => expanded.value ? t('ui.pagePanels.shrink') : t('ui.pagePanels.expand'));

    provide('pageExpanded', readonly(expanded));
</script>

<template>
    <div class="relative flex-full overflow-y-auto transition-300" :class="expanded ? 'p-0 gap-0' : paddedClass">
        <!-- EXPAND TOGGLE -->
        <ButtonsToggleButton v-model="expanded" slim alt-animation
            on-icon="tabler:arrows-minimize" off-icon="tabler:arrows-maximize"
            class="absolute! top-1 left-1 z-10 opacity-25 hover:opacity-100 focus-within:opacity-100"
            :label="label" v-tip="label"/>

        <slot/>
    </div>
</template>
