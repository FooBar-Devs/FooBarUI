<!-- @version-of AppNavigation (versioned with its parent, see utils/componentVersions.ts) -->
<script setup lang="ts">
    // The bar of AppNavigation at the bottom of a phone: the main entries, and More for the drawer with all of them
    const props = defineProps({
        links:     { type: Array as PropType<NavigationLink[]>, default: () => [], required: false },
        more:      { type: Boolean, default: false, required: false }, // there are others
        contained: { type: Boolean, default: false, required: false }, // stays in its positioned parent
    });

    const menu = inject(NAVIGATION_CONTEXT)!;
    const { t } = useI18n();
    const root = useTemplateRef<HTMLElement>('root');

    const moreLink = computed<NavigationLink>(() => ({ id: 'navigation-more', name: t('ui.navigation.more'), icon: 'tabler:dots' }));

    // how much room it takes: an app's page keeps clear of it with pb-(--navigation-bottom)
    const { height } = useElementSize(root, undefined, { box: 'border-box' });
    watch([height, () => props.contained], ([size, isContained]) => {
        if (!isContained && size) document.documentElement.style.setProperty('--navigation-bottom', `${size}px`);
    });
    onBeforeUnmount(() => document.documentElement.style.removeProperty('--navigation-bottom'));
</script>

<template>
    <nav ref="root" :aria-label="$t('ui.navigation.label')" data-navigation-list class="isolate inset-x-0 bottom-0 z-100 pb-[env(safe-area-inset-bottom)] text-UI-text-dark dark:text-UI-text-light"
        :class="contained ? 'absolute' : 'fixed'" @keydown="root && moveNavigationFocus($event, root, true)">
        <div class="absolute inset-0 -z-20 overflow-hidden shadow-dark dark:shadow-light"><ContainersBGEffect/></div>
        <ul class="flex w-full max-w-xl mx-auto px-1">
            <AppNavigationItem v-for="link in links" :key="navigationKey(link)" :link="link" mode="tab">
                <template v-if="$slots.item" #item="scope"><slot name="item" v-bind="scope"/></template>
            </AppNavigationItem>
            <AppNavigationItem v-if="more" :link="moreLink" mode="tab" aria-haspopup="dialog" @click="menu.openDrawer()"/>
        </ul>
    </nav>
</template>
