<!-- @version-of AppNavigation (versioned with its parent, see utils/componentVersions.ts) -->
<script setup lang="ts">
    // The entries under one entry of the narrow bar, in a bubble beside it
    const menu = inject(NAVIGATION_CONTEXT)!;
    const themeStore = useThemeStore();

    const GAP = 6;    // px between the bar and the bubble
    const MARGIN = 8; // px kept from the window edges

    const bubble = useTemplateRef<HTMLElement>('bubble');
    const place = ref<Record<string, string>>({});
    const shown = computed(() => menu.flyout.value);

    // the page of the entry itself comes first
    const links = computed<NavigationLink[]>(() => {
        const link = shown.value?.link;
        if (!link) return [];
        const { children = [], ...own } = link;
        return own.route ? [{ ...own, count: undefined, dot: false, exact: true }, ...children] : children;
    });

    // Puts it beside its entry, inside the window
    const update = () => {
        if (!shown.value || !bubble.value) return;
        const anchor = shown.value.anchor.getBoundingClientRect();
        const top = Math.max(MARGIN, Math.min(anchor.top, window.innerHeight - bubble.value.offsetHeight - MARGIN));
        place.value = menu.right.value
            ? { top: `${top}px`, right: `${document.documentElement.clientWidth - anchor.left + GAP}px` }
            : { top: `${top}px`, left: `${anchor.right + GAP}px` };
    };

    // Closes it; from the keyboard the focus goes back to its entry
    const close = (isFocusBack = false) => {
        const anchor = shown.value?.anchor;
        menu.flyout.value = null;
        if (isFocusBack) anchor?.querySelector<HTMLElement>('[data-navigation-item]')?.focus();
    };

    watch(shown, async (now, before) => {
        if (!now) return;
        await nextTick();
        update();
        if (now.pinned && !before?.pinned) bubble.value?.querySelector<HTMLElement>('[data-navigation-item]')?.focus({ preventScroll: true });
    });

    const onKeydown = (event: KeyboardEvent) => {
        if (bubble.value && moveNavigationFocus(event, bubble.value)) return;
        if (event.key !== 'Escape' && event.key !== 'Tab' && event.key !== (menu.right.value ? 'ArrowRight' : 'ArrowLeft')) return;
        event.preventDefault();
        event.stopPropagation();
        close(true);
    };

    onClickOutside(bubble, () => close(), { ignore: [computed(() => shown.value?.anchor)] });
    useEventListener(window, 'resize', update);
    useEventListener(window, 'scroll', update, { capture: true, passive: true });
</script>

<template>
    <Teleport to="body">
        <Transition enter-active-class="transition-150" leave-active-class="transition-150" :enter-from-class="menu.right.value ? 'opacity-0 translate-x-1' : 'opacity-0 -translate-x-1'" leave-to-class="opacity-0">
            <div v-if="shown" ref="bubble" role="group" :aria-label="shown.link.name" data-hover-keep-open data-navigation-list class="fixed z-10 w-56" :class="{ 'dark': themeStore.isDarkMode }" :style="place"
                @pointerenter="menu.keepFlyout()" @pointerleave="menu.leaveFlyout()" @keydown="onKeydown">
                <ContainersBlock no-padding class="bg-UI-bg-light/90 dark:bg-UI-bg-dark/90 text-UI-text-dark dark:text-UI-text-light">
                    <div class="isolate flex flex-col gap-0.5 p-1.5">
                        <p class="px-3 pt-1 pb-0.5 text-2xs uppercase tracking-ultrawide font-semibold opacity-60 truncate">{{ shown.link.name }}</p>
                        <ul>
                            <AppNavigationItem v-for="link in links" :key="navigationKey(link)" :link="link" mode="wide">
                                <template v-if="$slots.item" #item="scope"><slot name="item" v-bind="scope"/></template>
                            </AppNavigationItem>
                        </ul>
                    </div>
                </ContainersBlock>
            </div>
        </Transition>
    </Teleport>
</template>
