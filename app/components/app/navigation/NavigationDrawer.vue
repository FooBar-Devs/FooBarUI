<!-- @version-of AppNavigation (versioned with its parent, see utils/componentVersions.ts) -->
<script setup lang="ts">
    // The menu of AppNavigation over the page, on a phone: closes with a click beside it, Escape, its button or a finger
    const props = defineProps({
        contained: { type: Boolean, default: false, required: false }, // stays in its positioned parent
    });
    const open = defineModel<boolean>('open', { default: false });

    const menu = inject(NAVIGATION_CONTEXT)!;
    const themeStore = useThemeStore();

    const panel = useTemplateRef<HTMLElement>('panel');
    const close = () => { open.value = false; };
    useDialog(panel, open, close, { initialFocus: () => panel.value?.querySelector<HTMLElement>('[aria-current="page"]') ?? panel.value?.querySelector<HTMLElement>('[data-navigation-item]') });

    useSwipe(panel, {
        threshold: 50,
        onSwipeEnd: (_, way) => { if (way === (menu.right.value ? 'right' : 'left')) close(); },
    });
</script>

<template>
    <Teleport to="body" :disabled="contained">
        <Transition name="navigation-drawer">
            <div v-if="open" class="navigation-drawer inset-0 flex overflow-hidden backdrop-blur-xs bg-UI-bg-dark/30 dark:bg-UI-bg-dark/50" @click.self="close"
                :class="[props.contained ? 'absolute z-100' : 'fixed z-3000', { 'dark': themeStore.isDarkMode, 'justify-end navigation-drawer-right': menu.right.value }]">
                <div ref="panel" role="dialog" aria-modal="true" :aria-label="$t('ui.navigation.label')" tabindex="-1"
                    class="navigation-drawer-panel relative isolate flex flex-col w-[min(18rem,85%)] h-full outline-none shadow-xl touch-pan-y
                        bg-UI-bg-light/80 dark:bg-UI-bg-dark/80 text-UI-text-dark dark:text-UI-text-light">
                    <div class="absolute inset-0 -z-10 overflow-hidden"><ContainersBGEffect/></div>
                    <ButtonsButton slim icon outline color="neutral" class="absolute! z-1 right-3" :class="menu.slim.value ? 'top-2.5' : 'top-5'" :aria-label="$t('ui.navigation.close')" v-tip="$t('ui.navigation.close')" @click="close">
                        <Icon name="tabler:x" class="text-base" aria-hidden="true"/>
                    </ButtonsButton>
                    <slot/>
                </div>
            </div>
        </Transition>
    </Teleport>
</template>

<style scoped>
    .navigation-drawer { --navigation-away: -100%; }
    .navigation-drawer-right { --navigation-away: 100%; }
    .navigation-drawer-enter-active, .navigation-drawer-leave-active { transition: opacity 250ms ease-out; }
    .navigation-drawer-enter-active .navigation-drawer-panel, .navigation-drawer-leave-active .navigation-drawer-panel { transition: transform 250ms cubic-bezier(0.22, 0.75, 0.2, 1); }
    .navigation-drawer-enter-from, .navigation-drawer-leave-to { opacity: 0; }
    .navigation-drawer-enter-from .navigation-drawer-panel, .navigation-drawer-leave-to .navigation-drawer-panel { transform: translateX(var(--navigation-away)); }
    @media (prefers-reduced-motion: reduce) {
        .navigation-drawer-enter-active .navigation-drawer-panel, .navigation-drawer-leave-active .navigation-drawer-panel { transition: none; }
    }
</style>
