<!-- @version-of AppNavigation (versioned with its parent, see utils/componentVersions.ts) -->
<script setup lang="ts">
    // The sidebar of AppNavigation: a glass strip with a collapse button on its left edge, or open only on hover
    const props = defineProps({
        openOnHover: { type: Boolean, default: false, required: false }, // opens under the pointer and folds when it leaves
        overlay:     { type: Boolean, default: false, required: false }, // lies over the page
    });
    const collapsed = defineModel<boolean>({ default: false });

    const { t } = useI18n();
    const label = computed(() => collapsed.value ? t('ui.navigation.show') : t('ui.navigation.hide'));

    // folded from the start of the hover mode
    watch(() => props.openOnHover, (hover) => { if (hover) collapsed.value = true; }, { immediate: true });

    // The pointer is on it
    function onEnter(): void {
        if (props.openOnHover) collapsed.value = false;
    }

    // The pointer left; a list that belongs to the sidebar but is teleported (data-hover-keep-open) still counts as inside
    function onLeave(event: MouseEvent): void {
        if (!props.openOnHover) return;
        if (event.relatedTarget instanceof Element && event.relatedTarget.closest('[data-hover-keep-open]')) return;
        collapsed.value = true;
    }
</script>

<template>
    <div class="isolate flex h-full z-100 transition-500 ease-out text-UI-text-dark dark:text-UI-text-light"
        :class="[overlay ? 'absolute left-0 top-0' : 'relative', collapsed ? 'w-3 min-w-3' : 'w-20 min-w-20']"
        @mouseenter="onEnter" @mouseleave="onLeave">

        <!-- GLASS -->
        <div class="absolute inset-0 -z-10 overflow-hidden shadow-dark dark:shadow-light">
            <ContainersBGEffect/>
        </div>

        <!-- COLLAPSE BUTTON -->
        <ButtonsCollapseButton v-model="collapsed" :label="label" v-tip="label"/>

        <!-- BODY -->
        <div class="flex flex-col min-w-0 pointer-events-none" :class="collapsed ? 'w-0' : 'w-full'" :inert="collapsed">
            <slot/>
        </div>
    </div>
</template>
