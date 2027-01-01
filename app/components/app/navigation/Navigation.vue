<!-- @version 0.1.0 (AppNavigation, work in progress, see utils/componentVersions.ts) -->
<script setup lang="ts">
    import type { PropType } from 'vue';

    // The app's menu in a sidebar that folds away: groups of links separated by lines, and entries at the bottom (settings,
    // sign out). While a page is loading (AppPageLoading) its link shows a spinner and the others wait
    const props = defineProps({
        // content
        groups: { type: Array as PropType<NavigationLink[][]>, default: () => [], required: false }, // links from the top, a line between groups
        bottom: { type: Array as PropType<NavigationLink[]>, default: () => [], required: false },   // entries at the bottom

        // behaviour
        openOnHover: { type: Boolean, default: false, required: false }, // folded, and open only while the pointer is on it
        overlay:     { type: Boolean, default: false, required: false }, // lies over the page instead of taking its space
        locked:      { type: Boolean, default: false, required: false }, // nothing can be chosen now
        lockedTip:   { type: String, default: '', required: false },     // why it is locked (tooltip)
    });
    const emit = defineEmits<{ (e: 'action', id: string): void }>();
    const collapsed = defineModel<boolean>('collapsed', { default: false });

    const route = useRoute();
    const { t } = useI18n();
    const pageLoading = usePageLoading();

    const shownGroups = computed(() => props.groups.filter((group) => group.length));

    // Whether the entry leads to the page that is loading
    function isLoading(link: NavigationLink): boolean {
        return pageLoading.visible.value && !!link.route && pageLoading.target.value === link.route;
    }

    // Whether the entry can't be chosen now
    function isBlocked(link: NavigationLink): boolean {
        return props.locked || !!link.disabled || (pageLoading.visible.value && !isLoading(link));
    }

    // The entry's tooltip: why it can't be chosen, else its own
    function tipOf(link: NavigationLink): string {
        if (props.locked) return props.lockedTip;
        if (pageLoading.visible.value && !isLoading(link)) return t('ui.pageLoading.menuBusy');
        return link.tip ?? '';
    }

    // Whether the entry is marked: its page or one under it is open
    function isActive(link: NavigationLink): boolean {
        if (link.selected || isLoading(link)) return true;
        if (!link.route) return false;
        return route.path === link.route || (!link.exact && link.route !== '/' && route.path.startsWith(`${link.route}/`));
    }

    // What an entry needs to show
    const itemOf = (link: NavigationLink) => ({
        name: link.name, icon: link.icon, to: link.route, spinIcon: link.spinIcon, collapsed: collapsed.value,
        active: isActive(link), loading: isLoading(link), disabled: isBlocked(link),
    });
</script>

<template>
    <AppNavigationSidebar v-model="collapsed" :open-on-hover="openOnHover" :overlay="overlay">

        <!-- LOGO -->
        <div v-if="$slots.logo" class="flex-center shrink-0 h-17 overflow-hidden transition-500 ease-out"
            :class="collapsed ? 'w-0' : 'w-17 pointer-events-auto'">
            <slot name="logo"/>
        </div>

        <!-- LINKS: wider than the sidebar, so the names can slide out over the page -->
        <nav :aria-label="$t('ui.navigation.label')" class="relative grow min-h-0 pointer-events-none overflow-y-auto overflow-x-hidden scrollbar-none transition-500"
            :class="collapsed ? 'w-0' : 'w-64'">
            <template v-for="(group, index) in shownGroups" :key="index">
                <TextLine v-if="index" :thickness="2" :class="collapsed ? 'max-w-0' : 'max-w-17'"/>
                <AppNavigationItem v-for="link in group" :key="link.route ?? link.id ?? link.name" v-bind="itemOf(link)" v-tip="tipOf(link)"
                    @choose="emit('action', link.id ?? link.name)"/>
            </template>
        </nav>

        <!-- BOTTOM -->
        <div v-if="bottom.length || $slots.bottom" class="relative shrink-0 pointer-events-none" :class="collapsed ? 'w-0' : 'w-64'">
            <TextLine :thickness="2" :class="collapsed ? 'max-w-0' : 'max-w-17'"/>
            <AppNavigationItem v-for="link in bottom" :key="link.route ?? link.id ?? link.name" v-bind="itemOf(link)" v-tip="tipOf(link)"
                @choose="emit('action', link.id ?? link.name)"/>
            <slot name="bottom"/>
        </div>
    </AppNavigationSidebar>
</template>
