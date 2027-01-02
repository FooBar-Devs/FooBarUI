<!-- @version 1.0.0 (AppNavigation, see utils/componentVersions.ts) -->
<script setup lang="ts">
    defineOptions({ inheritAttrs: false });

    // The app's menu in a sidebar that folds away: icons whose names slide out, or with the names, in groups, with entries under
    // entries and some at the bottom (settings, sign out). On a phone a drawer or a bar at the bottom. While a page is loading
    // (usePageLoading) its link shows a spinner; another one can still be chosen
    const props = defineProps({
        // content
        groups:            { type: Array as PropType<(NavigationLink[] | NavigationGroup)[]>, default: () => [], required: false }, // lists of entries, or { title, links, collapsible, closed }; a line between them
        bottom:            { type: Array as PropType<NavigationLink[]>, default: () => [], required: false }, // entries at the bottom

        // look
        slim:              { type: Boolean, default: false,  required: false }, // narrower, with lower entries
        right:             { type: Boolean, default: false,  required: false }, // stands on the right of the page
        marker:            { type: String as PropType<NavigationMarker>, default: 'fill', required: false }, // mark of the open page: fill, line or soft
        expandable:        { type: Boolean, default: false,  required: false }, // a button at the bottom shows the names (wide)

        // phones
        mobile:            { type: String as PropType<NavigationMobile>, default: 'none', required: false }, // on a narrow screen: drawer, bottom (a bar) or none (the sidebar stays)
        mobileWidth:       { type: Number,  default: 768,    required: false }, // px: a window narrower than this is a phone
        mobileCount:       { type: Number,  default: 4,      required: false }, // entries in the bar at the bottom (those with main, else the first ones)
        contained:         { type: Boolean, default: false,  required: false }, // the drawer and the bar stay in the nearest positioned parent (a preview)

        // behaviour
        openOnHover:       { type: Boolean, default: false,  required: false }, // folded, and open only while the pointer or the focus is in it
        overlay:           { type: Boolean, default: false,  required: false }, // lies over the page instead of taking its space
        locked:            { type: Boolean, default: false,  required: false }, // nothing can be chosen now
        lockedTip:         { type: String,  default: '',     required: false }, // why it is locked (tooltip)
        blockWhileLoading: { type: Boolean, default: false,  required: false }, // the other links wait while a page is loading
        remember:          { type: String,  default: '',     required: false }, // a name under which this browser remembers what is folded, wide and open
        shortcut:          { type: String,  default: '',     required: false }, // a letter: with Ctrl it folds and opens the sidebar, e.g. b
        hideFromSearch:    { type: Boolean, default: false,  required: false }, // its pages are not added to the runner (Ctrl+K)
    });
    const emit = defineEmits<{
        (e: 'action', id: string): void;                            // an entry without a route was chosen
        (e: 'choose', link: NavigationLink, event: Event): void;    // before that, and before a link is followed: event.preventDefault() stops it
    }>();
    const collapsed = defineModel<boolean>('collapsed', { default: false });
    const wide = defineModel<boolean>('wide', { default: false });
    const drawer = defineModel<boolean>('drawer', { default: false });

    const route = useRoute();
    const router = useRouter();
    const { t } = useI18n();
    const pageLoading = usePageLoading();
    const slots = useSlots();

    const shownGroups = computed(() => navigationGroups(props.groups));
    const topLinks = computed(() => shownGroups.value.flatMap((group) => group.links));
    const allLinks = computed(() => navigationFlat([...topLinks.value, ...props.bottom]));

    // #region WHAT IS MARKED

        // the entry of the open page: the one that fits it best
        const currentKey = computed(() => {
            let best = { key: '', fit: -1 };
            for (const link of allLinks.value) {
                if (!link.route || isNavigationOutside(link.route)) continue;
                const fit = navigationFit(router.resolve(link.route), route, link.exact);
                if (fit > best.fit) best = { key: navigationKey(link), fit };
            }
            return best.key;
        });
        const loadingKey = computed(() => {
            if (!pageLoading.visible.value || !pageLoading.target.value) return '';
            const link = allLinks.value.find((entry) => entry.route && !isNavigationOutside(entry.route) && router.resolve(entry.route).path === pageLoading.target.value);
            return link ? navigationKey(link) : '';
        });
        const markedKey = computed(() => loadingKey.value || currentKey.value);

        // What an entry shows now
        const stateOf = (link: NavigationLink, mode: NavigationMode): NavigationState => {
            const key = navigationKey(link);
            const isLoading = !!loadingKey.value && loadingKey.value === key;
            const isWaiting = props.blockWhileLoading && pageLoading.visible.value && !!pageLoading.target.value && !isLoading;
            // an entry stands for those under it while they are not in sight
            const isStandIn = (mode !== 'wide' || !isOpen(key)) && !!link.children?.some((child) => navigationKey(child) === markedKey.value || child.selected);
            return {
                active: !!link.selected || (!!key && key === markedKey.value) || isStandIn,
                current: key === currentKey.value,
                loading: isLoading,
                disabled: props.locked || !!link.disabled || isWaiting,
                tip: props.locked ? props.lockedTip : isWaiting ? t('ui.pageLoading.menuBusy') : link.tip ?? '',
            };
        };

    // #endregion

    // #region OPEN ENTRIES AND GROUPS

        // open entries by key, and closed groups as closed:<group>
        const opened = ref(new Set<string>(shownGroups.value.flatMap((group, index) => group.collapsible && group.closed ? [`closed:group:${group.title ?? index}`] : [])));
        const isOpen = (key: string) => opened.value.has(key);
        const setOpen = (key: string, open: boolean) => {
            if (opened.value.has(key) === open) return;
            const next = new Set(opened.value);
            if (open) next.add(key);
            else next.delete(key);
            opened.value = next;
        };
        const toggleOpen = (key: string) => setOpen(key, !isOpen(key));

    // #endregion

    // #region REMEMBER

        type Remembered = { collapsed: boolean; wide: boolean; opened: string[] };
        if (props.remember) {
            const remembered = useLocalStorage<Record<string, Remembered>>('foobar-navigation', {});
            const last = remembered.value[props.remember];
            if (last) {
                if (!props.openOnHover) collapsed.value = last.collapsed;
                wide.value = last.wide;
                opened.value = new Set(last.opened);
            }
            watch([collapsed, wide, opened], () => {
                // in the hover mode it folds by itself: that is not a choice
                const isFolded = props.openOnHover ? remembered.value[props.remember]?.collapsed ?? false : collapsed.value;
                remembered.value = { ...remembered.value, [props.remember]: { collapsed: isFolded, wide: wide.value, opened: [...opened.value] } };
            });
        }

        // the entry of the open page is in sight
        watch(currentKey, (key) => {
            const parent = allLinks.value.find((link) => link.children?.some((child) => navigationKey(child) === key));
            if (parent) setOpen(navigationKey(parent), true);
        }, { immediate: true });

    // #endregion

    // #region FLYOUT: entries under one of the narrow bar

        const LEAVE_MS = 250;
        const flyout = shallowRef<NavigationContext['flyout']['value']>(null);
        const leaving = useTimeoutFn(() => { if (!flyout.value?.pinned) flyout.value = null; }, LEAVE_MS, { immediate: false });
        const openFlyout = (link: NavigationLink, anchor: HTMLElement, pinned: boolean) => {
            leaving.stop();
            flyout.value = { link, anchor, pinned };
        };
        watch([collapsed, wide, () => route.fullPath], () => { flyout.value = null; });

    // #endregion

    // #region PHONES

        const { width: windowWidth } = useWindowSize();
        const isMobile = computed(() => props.mobile !== 'none' && windowWidth.value < props.mobileWidth);
        const tabs = computed(() => {
            const main = allLinks.value.filter((link) => link.main);
            return (main.length ? main : topLinks.value).slice(0, props.mobileCount);
        });
        const hasMore = computed(() => allLinks.value.some((link) => !tabs.value.includes(link)) || !!slots.user || !!slots.bottom);

        // Opens the drawer, also at the entries under one
        const openDrawer = (link?: NavigationLink) => {
            if (link) setOpen(navigationKey(link), true);
            drawer.value = true;
        };
        const closeDrawer = () => { drawer.value = false; };
        watch([isMobile, () => route.fullPath], closeDrawer);

        const triggerAttrs = computed(() => ({ 'aria-haspopup': 'dialog' as const, 'aria-expanded': drawer.value, 'aria-label': t('ui.navigation.open') }));

    // #endregion

    // Follows a link or runs an action, unless it is blocked or the app stops it
    const choose = (link: NavigationLink, event: Event) => {
        if (link.id === 'navigation-more') return;
        if (stateOf(link, 'wide').disabled) {
            event.preventDefault();
            event.stopImmediatePropagation();
            return;
        }
        emit('choose', link, event);
        if (event.defaultPrevented) return;
        if (!link.route) emit('action', link.id ?? link.name);
        flyout.value = null;
        closeDrawer();
    };

    provide(NAVIGATION_CONTEXT, {
        slim: toRef(props, 'slim'), right: toRef(props, 'right'), marker: toRef(props, 'marker'),
        lastMark: null, flyout, stateOf, isOpen, toggleOpen, choose,
        openFlyout, leaveFlyout: () => { leaving.start(); }, keepFlyout: () => leaving.stop(), openDrawer,
    });

    // Folds and opens the sidebar, or the drawer on a phone
    const toggle = () => {
        if (isMobile.value) drawer.value = !drawer.value;
        else collapsed.value = !collapsed.value;
    };

    // Ctrl and the letter, but not where text is written (Ctrl+B is bold there)
    useEventListener('keydown', (event: KeyboardEvent) => {
        if (!props.shortcut || event.key?.toLowerCase() !== props.shortcut.toLowerCase() || !(event.ctrlKey || event.metaKey) || event.shiftKey || event.altKey) return;
        if (event.defaultPrevented || (event.target as HTMLElement).closest?.('input, textarea, select, [contenteditable]')) return;
        event.preventDefault();
        toggle();
    });

    // its pages can be found in the runner (Ctrl+K)
    const searchId = Symbol('navigation');
    watchEffect(() => {
        const links = props.hideFromSearch || props.locked ? [] : allLinks.value.filter((link) => link.route && !link.disabled && !isNavigationOutside(link.route));
        setRunnerPages(searchId, links.map((link) => ({ title: link.name, path: link.route!, icon: link.icon })));
    });
    onBeforeUnmount(() => setRunnerPages(searchId, []));

    defineExpose({ toggle, openDrawer: () => openDrawer(), closeDrawer });
</script>

<template>
    <!-- SIDEBAR -->
    <AppNavigationSidebar v-if="!isMobile" v-bind="$attrs" v-model="collapsed" :wide="wide" :open-on-hover="openOnHover" :overlay="overlay" :keep-open="!!flyout">
        <AppNavigationBody :groups="shownGroups" :bottom="bottom" :mode="wide ? 'wide' : 'bar'" :expandable="expandable" @widen="wide = !wide">
            <template v-for="(_, name) in $slots" :key="name" #[name]="scope"><slot :name="name" v-bind="scope"/></template>
        </AppNavigationBody>
    </AppNavigationSidebar>
    <AppNavigationFlyout v-if="!isMobile"><template v-if="$slots.item" #item="scope"><slot name="item" v-bind="scope"/></template></AppNavigationFlyout>

    <!-- PHONE -->
    <template v-if="isMobile">
        <AppNavigationTabs v-if="mobile === 'bottom'" v-bind="$attrs" :links="tabs" :more="hasMore" :contained="contained">
            <template v-if="$slots.item" #item="scope"><slot name="item" v-bind="scope"/></template>
        </AppNavigationTabs>
        <slot v-else name="trigger" :open="drawer" :toggle="toggle" :attrs="triggerAttrs">
            <ButtonsButton icon outline color="neutral" v-bind="{ ...$attrs, ...triggerAttrs }" v-tip="$t('ui.navigation.open')" class="top-3 z-100 size-10! min-w-10! min-h-10!"
                :class="[contained ? 'absolute!' : 'fixed!', right ? 'right-3' : 'left-3']" @click="toggle">
                <Icon name="tabler:menu-2" class="text-xl" aria-hidden="true"/>
            </ButtonsButton>
        </slot>
        <AppNavigationDrawer v-model:open="drawer" :contained="contained">
            <AppNavigationBody :groups="shownGroups" :bottom="bottom" mode="wide">
                <template v-for="(_, name) in $slots" :key="name" #[name]="scope"><slot :name="name" v-bind="scope"/></template>
            </AppNavigationBody>
        </AppNavigationDrawer>
    </template>
</template>
