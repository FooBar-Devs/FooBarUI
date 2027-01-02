<!-- @version-of AppNavigation (versioned with its parent, see utils/componentVersions.ts) -->
<script setup lang="ts">
    // What stands in the sidebar and in the drawer of AppNavigation: the logo, the groups, the user and the entries at the bottom
    const props = defineProps({
        groups:      { type: Array as PropType<NavigationGroup[]>, default: () => [], required: false },
        bottom:      { type: Array as PropType<NavigationLink[]>, default: () => [], required: false },
        mode:        { type: String as PropType<NavigationMode>, default: 'bar', required: false },
        expandable:  { type: Boolean, default: false, required: false }, // the button for the names
    });
    const emit = defineEmits<{ (e: 'widen'): void }>();

    const menu = inject(NAVIGATION_CONTEXT)!;
    const { t } = useI18n();
    const id = useId();

    const root = useTemplateRef<HTMLElement>('root');
    const isWide = computed(() => props.mode === 'wide');
    const widenLabel = computed(() => isWide.value ? t('ui.navigation.narrow') : t('ui.navigation.widen'));
    const width = computed(() => isWide.value ? 'w-full' : menu.slim.value ? 'w-12' : 'w-17');

    // the names slide out over the page, so the lists are wider than the bar there
    const listWidth = computed(() => isWide.value ? 'w-full px-1.5' : 'w-[min(28rem,90vw)]');

    const groupKey = (group: NavigationGroup, index: number) => `group:${group.title ?? index}`;
</script>

<template>
    <div ref="root" class="flex flex-col w-full h-full min-h-0 pointer-events-none" :class="menu.right.value && !isWide ? 'items-end' : 'items-start'"
        @keydown="root && moveNavigationFocus($event, root)">

        <!-- LOGO -->
        <div v-if="$slots.logo" class="flex items-center shrink-0 overflow-hidden pointer-events-auto" :class="[width, isWide ? 'px-3 gap-3' : 'justify-center', menu.slim.value ? 'h-12' : 'h-17']">
            <slot name="logo" :mode="mode"/>
        </div>

        <!-- GROUPS -->
        <nav :aria-label="$t('ui.navigation.label')" data-navigation-list class="relative isolate flex flex-col grow min-h-0 overflow-y-auto overflow-x-hidden scrollbar-none"
            :class="[listWidth, menu.right.value && !isWide ? 'items-end' : 'items-start']">
            <template v-for="(group, index) in groups" :key="groupKey(group, index)">
                <div v-if="index" class="shrink-0" :class="[width, isWide ? 'my-1.5 opacity-50' : '']"><TextLine :thickness="isWide ? 1 : 2"/></div>

                <!-- TITLE -->
                <component :is="group.collapsible ? 'button' : 'p'" v-if="group.title && isWide" :id="`${id}-${index}`" :type="group.collapsible ? 'button' : undefined"
                    :aria-expanded="group.collapsible ? !menu.isOpen(`closed:${groupKey(group, index)}`) : undefined"
                    class="flex items-center gap-2 w-full px-3 py-1.5 rounded-md text-2xs text-left uppercase tracking-ultrawide font-semibold opacity-60 outline-none transition-300"
                    :class="group.collapsible ? 'pointer-events-auto cursor-pointer hover:opacity-100 focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-UI-primary-light dark:focus-visible:ring-UI-primary-dark' : ''"
                    @click="group.collapsible && menu.toggleOpen(`closed:${groupKey(group, index)}`)">
                    <span class="grow min-w-0 truncate">{{ group.title }}</span>
                    <Icon v-if="group.collapsible" name="tabler:chevron-down" aria-hidden="true" class="text-sm transition-300" :class="{ 'rotate-180': !menu.isOpen(`closed:${groupKey(group, index)}`) }"/>
                </component>

                <!-- ENTRIES: a closed group is closed only where its title is in sight -->
                <MotionCollapse :expanded="!isWide || !group.collapsible || !menu.isOpen(`closed:${groupKey(group, index)}`)" class="shrink-0 w-full">
                    <ul class="flex flex-col" :class="menu.right.value && !isWide ? 'items-end' : 'items-start'" :aria-label="group.title || undefined">
                        <AppNavigationItem v-for="link in group.links" :key="navigationKey(link)" :link="link" :mode="mode">
                            <template v-if="$slots.item" #item="scope"><slot name="item" v-bind="scope"/></template>
                        </AppNavigationItem>
                    </ul>
                </MotionCollapse>
            </template>
        </nav>

        <!-- USER AND BOTTOM -->
        <div v-if="bottom.length || expandable || $slots.user || $slots.bottom" class="relative isolate flex flex-col shrink-0 pb-1" data-navigation-list
            :class="[listWidth, menu.right.value && !isWide ? 'items-end' : 'items-start']">
            <div :class="[width, isWide ? 'my-1.5 opacity-50' : '']"><TextLine :thickness="isWide ? 1 : 2"/></div>
            <div v-if="$slots.user" class="pointer-events-auto overflow-hidden" :class="width"><slot name="user" :mode="mode"/></div>
            <ul v-if="bottom.length || expandable" class="flex flex-col w-full" :class="menu.right.value && !isWide ? 'items-end' : 'items-start'">
                <AppNavigationItem v-for="link in bottom" :key="navigationKey(link)" :link="link" :mode="mode">
                    <template v-if="$slots.item" #item="scope"><slot name="item" v-bind="scope"/></template>
                </AppNavigationItem>
                <li v-if="expandable" :class="width">
                    <button type="button" data-navigation-item :aria-label="widenLabel" :aria-pressed="isWide" v-tip="widenLabel"
                        class="flex items-center w-full rounded-lg pointer-events-auto cursor-pointer outline-none opacity-60 transition-300 hover:opacity-100 hover:bg-UI-bg-dark/10 dark:hover:bg-UI-bg-light/10
                            focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-UI-primary-light dark:focus-visible:ring-UI-primary-dark"
                        :class="menu.slim.value ? 'h-8' : 'h-10'" @click="emit('widen')">
                        <span class="flex-center shrink-0" :class="!isWide ? 'w-full' : menu.slim.value ? 'w-9' : 'w-13'">
                            <Icon :name="isWide !== menu.right.value ? 'tabler:chevrons-left' : 'tabler:chevrons-right'" aria-hidden="true" class="text-lg"/>
                        </span>
                    </button>
                </li>
            </ul>
            <div v-if="$slots.bottom" class="pointer-events-auto" :class="width"><slot name="bottom" :mode="mode"/></div>
        </div>
    </div>
</template>
