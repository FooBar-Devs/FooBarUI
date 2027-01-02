<!-- @version-of AppNavigation (versioned with its parent, see utils/componentVersions.ts) -->
<script setup lang="ts">
    import { NuxtLink } from '#components';

    // An entry of AppNavigation: an icon whose name slides out on hover and focus (bar), an icon and a name (wide), or a name
    // under the icon (tab). A link when it has a route, else a button; with entries under it, it opens them
    const props = defineProps({
        link:  { type: Object as PropType<NavigationLink>, required: true },
        mode:  { type: String as PropType<NavigationMode>, default: 'bar', required: false },
        child: { type: Boolean, default: false, required: false }, // it stands under another entry
    });

    defineSlots<{ item?: (scope: { link: NavigationLink; mode: NavigationMode; active: boolean; loading: boolean }) => unknown }>();

    const menu = inject(NAVIGATION_CONTEXT)!;
    const { t } = useI18n();

    const key = computed(() => navigationKey(props.link));
    const state = computed(() => menu.stateOf(props.link, props.mode));
    const isWide = computed(() => props.mode === 'wide');
    const children = computed(() => props.child ? [] : props.link.children ?? []);
    const isOpen = computed(() => menu.isOpen(key.value));
    const isFlyoutOpen = computed(() => menu.flyout.value?.link === props.link);
    const childrenId = useId();

    // in the bar and at the bottom an entry with others under it only opens them
    const opensOnly = computed(() => !!children.value.length && (!isWide.value || !props.link.route));
    const isLink = computed(() => !!props.link.route && !opensOnly.value);
    const isOutside = computed(() => isNavigationOutside(props.link.route));

    const hasCount = computed(() => !!props.link.count || !!props.link.dot);
    const label = computed(() => [
        props.link.name,
        props.link.count && String(props.link.count),
        isLink.value && props.link.newTab && t('ui.navigation.newTab'),
    ].filter(Boolean).join(', '));

    const row = useTemplateRef<HTMLElement>('row');

    // #region CHOOSE

        // Opens what is under it, or chooses it
        const onClick = (event: MouseEvent) => {
            if (!opensOnly.value || state.value.disabled) return menu.choose(props.link, event);
            if (isWide.value) menu.toggleOpen(key.value);
            else if (props.mode === 'tab') menu.openDrawer(props.link);
            else if (isFlyoutOpen.value && menu.flyout.value?.pinned) menu.flyout.value = null;
            else menu.openFlyout(props.link, row.value!, true);
        };

        // The arrow into the page opens what is under it, the other one closes it
        const onKeydown = (event: KeyboardEvent) => {
            if (!children.value.length || state.value.disabled || props.mode === 'tab') return;
            const isInward = event.key === (menu.right.value && !isWide.value ? 'ArrowLeft' : 'ArrowRight');
            if (!isInward && event.key !== 'ArrowLeft') return;
            event.preventDefault();
            if (!isWide.value) { if (isInward) menu.openFlyout(props.link, row.value!, true); }
            else if (isInward !== isOpen.value) menu.toggleOpen(key.value);
        };

        // The mouse on it shows what is under it after a moment
        let waiting: ReturnType<typeof setTimeout> | undefined;
        const onEnter = (event: PointerEvent) => {
            if (event.pointerType !== 'mouse' || props.mode !== 'bar' || !children.value.length || state.value.disabled) return;
            menu.keepFlyout();
            waiting = setTimeout(() => { if (!isFlyoutOpen.value && row.value) menu.openFlyout(props.link, row.value, false); }, 120);
        };
        const onLeave = () => {
            clearTimeout(waiting);
            if (isFlyoutOpen.value) menu.leaveFlyout();
        };
        onBeforeUnmount(() => clearTimeout(waiting));

    // #endregion

    // #region MARK: slides from the entry that had it

        const MARK_MS = 300;
        const mark = useTemplateRef<HTMLElement>('mark');
        const scopeOf = (element: HTMLElement) => element.closest('[data-navigation-list]');

        watch(() => state.value.active, (active) => {
            if (!active && mark.value) menu.lastMark = { scope: scopeOf(mark.value), rect: mark.value.getBoundingClientRect(), time: performance.now() };
        });
        watch(() => state.value.active, (active) => {
            const last = menu.lastMark;
            if (!active || !mark.value || !last) return;
            menu.lastMark = null;
            if (performance.now() - last.time > 100 || last.scope !== scopeOf(mark.value) || motionReduced()) return;
            const now = mark.value.getBoundingClientRect();
            if (!now.height || !last.rect.height) return;
            mark.value.animate([
                { transformOrigin: '0 0', transform: `translate(${last.rect.left - now.left}px, ${last.rect.top - now.top}px) scale(${last.rect.width / now.width}, ${last.rect.height / now.height})` },
                { transformOrigin: '0 0', transform: 'none' },
            ], { duration: MARK_MS, easing: 'cubic-bezier(0.22, 0.75, 0.2, 1)' });
        }, { flush: 'post' });

    // #endregion

    // #region LOOK

        const size = computed(() => {
            const isSlim = menu.slim.value;
            if (props.mode === 'tab') return 'h-14 w-full';
            if (isWide.value) return props.child ? (isSlim ? 'h-7 w-full' : 'h-9 w-full') : isSlim ? 'h-8 w-full' : 'h-11 w-full';
            return isSlim ? 'h-10 w-12' : 'h-14 w-17';
        });

        const markClass = computed(() => {
            const { marker, right, slim } = menu;
            if (marker.value === 'line') {
                if (props.mode === 'tab') return 'top-0 left-1/2 -ml-5 w-10 h-0.75 rounded-full bg-UI-primary-light dark:bg-UI-primary-dark';
                return ['w-0.75 inset-y-2 rounded-full bg-UI-primary-light dark:bg-UI-primary-dark', right.value ? 'right-0.5' : 'left-0.5'];
            }
            return [
                props.mode === 'tab' ? 'top-1.5 left-1/2 -ml-7 w-14 h-7 rounded-full' : ['rounded-lg', isWide.value ? 'inset-x-1.5 inset-y-0.5' : slim.value ? 'inset-1' : 'inset-x-1.5 inset-y-2'],
                marker.value === 'soft' ? 'bg-UI-primary-light/15 dark:bg-UI-primary-dark/20' : 'bg-UI-primary-light dark:bg-UI-primary-dark',
            ];
        });

        // on a filled mark the text is light; the name under an icon stands beside the mark
        const iconColor = computed(() => {
            if (state.value.active) return menu.marker.value === 'fill' ? 'text-UI-text-light dark:text-UI-text-dark' : NAVIGATION_TEXTS.primary;
            return props.link.color ? NAVIGATION_TEXTS[props.link.color] : '';
        });
        const textColor = computed(() => props.mode === 'tab' && state.value.active && menu.marker.value === 'fill' ? '' : iconColor.value);

    // #endregion
</script>

<template>
    <li class="relative" :class="mode === 'tab' ? 'grow basis-0 min-w-0' : isWide ? 'w-full' : 'w-fit'">
        <!-- ROW -->
        <div ref="row" class="group/item relative flex items-center pointer-events-auto" :class="[
                size,
                // under the pointer as large as the mark
                !state.active && !state.disabled && mode !== 'tab' ? ['before:absolute before:-z-10 before:rounded-lg before:transition-colors before:duration-300',
                    'hover:before:bg-UI-bg-dark/10 dark:hover:before:bg-UI-bg-light/10',
                    isWide ? 'before:inset-x-1.5 before:inset-y-0.5' : menu.slim.value ? 'before:inset-1' : 'before:inset-x-1.5 before:inset-y-2'] : '',
            ]" v-tip="state.tip" @pointerenter="onEnter" @pointerleave="onLeave">

            <!-- MARK -->
            <span v-if="state.active" ref="mark" aria-hidden="true" class="absolute -z-10" :class="[markClass, { 'opacity-25': state.disabled }]"/>

            <component :is="isLink ? NuxtLink : 'button'" data-navigation-item
                :to="isLink ? link.route : undefined" :target="isLink && link.newTab ? '_blank' : undefined" :type="isLink ? undefined : 'button'"
                :aria-label="label" :aria-description="state.tip || undefined"
                :aria-current="state.current && isLink && !state.loading ? 'page' : undefined"
                :aria-busy="state.loading || undefined" :aria-disabled="state.disabled || undefined"
                :aria-expanded="opensOnly && mode !== 'tab' ? (isWide ? isOpen : isFlyoutOpen) : undefined"
                :aria-controls="opensOnly && isWide ? childrenId : undefined"
                class="flex items-center min-w-0 h-full outline-none transition-300 rounded-lg
                    focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-UI-primary-light dark:focus-visible:ring-UI-primary-dark"
                :class="[
                    mode === 'tab' ? 'flex-col gap-0.5 pt-1.5 w-full' : 'grow',
                    isWide && child ? (menu.slim.value ? 'pl-6' : 'pl-8') : '',
                    state.disabled ? 'cursor-not-allowed opacity-25' : 'cursor-pointer',
                    textColor,
                ]" @click.capture="onClick" @keydown="onKeydown">
                <slot name="item" :link="link" :mode="mode" :active="state.active" :loading="state.loading">

                    <!-- ICON: a spinner while its page loads -->
                    <span class="flex-center shrink-0 transition-transform duration-300 ease-out motion-reduce:transition-none" :class="[
                            iconColor,
                            mode === 'tab' ? 'h-7 w-full' : isWide ? (menu.slim.value ? 'w-9' : child ? 'w-10' : 'w-13') : 'w-full',
                            // room for the name that slides out
                            mode === 'bar' && !opensOnly ? (menu.right.value
                                ? 'group-hover/item:translate-x-3 group-focus-within/item:translate-x-3'
                                : 'group-hover/item:-translate-x-3 group-focus-within/item:-translate-x-3') : '',
                        ]">
                        <TextPing :show="hasCount && (!isWide || !link.count)" :count="link.count || null" :color="link.countColor ?? 'error'" :pulse="false" slim border>
                            <Icon v-if="state.loading" name="tabler:loader-2" aria-hidden="true" class="animate-spin" :class="menu.slim.value || child ? 'text-lg' : 'text-2xl'"/>
                            <Icon v-else :name="link.icon" aria-hidden="true" class="transition-300 ease-out"
                                :class="[menu.slim.value || child ? 'text-lg' : 'text-2xl', link.spinIcon ? 'group-hover/item:-rotate-45' : '']"/>
                        </TextPing>
                    </span>

                    <!-- NAME -->
                    <span v-if="mode === 'tab'" aria-hidden="true" class="w-full px-0.5 text-center text-2xs truncate">{{ link.name }}</span>
                    <template v-else-if="isWide">
                        <span aria-hidden="true" class="navigation-name grow min-w-0 truncate text-left" :class="[menu.slim.value || child ? 'text-xs' : 'text-sm', { 'font-semibold': state.active }]">{{ link.name }}</span>
                        <TextPing v-if="link.count" :count="link.count" :color="link.countColor ?? 'error'" :pulse="false" position="inline" border class="ml-2 mr-3"/>
                        <Icon v-if="link.newTab || isOutside" name="tabler:external-link" aria-hidden="true" class="shrink-0 mr-3 text-sm opacity-60"/>
                        <Icon v-if="opensOnly" name="tabler:chevron-down" aria-hidden="true" class="shrink-0 mr-3 text-base opacity-60 transition-300" :class="{ 'rotate-180': isOpen }"/>
                    </template>
                </slot>
            </component>

            <!-- ENTRIES UNDER A LINK: their own button -->
            <button v-if="isWide && children.length && link.route" type="button" :disabled="state.disabled" :aria-expanded="isOpen" :aria-controls="childrenId"
                :aria-label="$t('ui.navigation.children', { name: link.name })"
                class="flex-center shrink-0 size-7 mr-1.5 rounded-md cursor-pointer outline-none opacity-60 transition-300 hover:opacity-100 disabled:opacity-25 disabled:cursor-not-allowed
                    focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-UI-primary-light dark:focus-visible:ring-UI-primary-dark"
                :class="textColor" @click="menu.toggleOpen(key)">
                <Icon name="tabler:chevron-down" aria-hidden="true" class="text-base transition-300" :class="{ 'rotate-180': isOpen }"/>
            </button>

            <!-- NAME IN THE BAR: slides out over the page, in the two background colours (the text ones are both light in some dark themes) -->
            <span v-if="mode === 'bar' && !opensOnly" aria-hidden="true" class="navigation-bubble absolute top-1/2 -translate-y-1/2 max-w-88 px-4 py-1 rounded-lg truncate text-sm pointer-events-none
                    bg-UI-bg-dark/90 dark:bg-UI-bg-light/90 text-UI-bg-light dark:text-UI-bg-dark"
                :class="menu.right.value ? ['navigation-bubble-right', menu.slim.value ? 'right-8' : 'right-10'] : menu.slim.value ? 'left-8' : 'left-10'">{{ link.name }}</span>
            <!-- there is more under it -->
            <Icon v-else-if="mode === 'bar'" :name="menu.right.value ? 'tabler:chevron-left' : 'tabler:chevron-right'" aria-hidden="true"
                class="absolute text-2xs opacity-60 pointer-events-none" :class="[menu.right.value ? 'left-0.5' : 'right-0.5', textColor && !state.active ? textColor : '']"/>
        </div>

        <!-- ENTRIES UNDER IT -->
        <MotionCollapse v-if="isWide && children.length" :id="childrenId" :expanded="isOpen">
            <ul class="flex flex-col">
                <AppNavigationItem v-for="entry in children" :key="navigationKey(entry)" :link="entry" mode="wide" child>
                    <template v-if="$slots.item" #item="scope"><slot name="item" v-bind="scope"/></template>
                </AppNavigationItem>
            </ul>
        </MotionCollapse>
    </li>
</template>

<style scoped>
    /* uncovered from the icon on; clipped, so it needs no width of its own */
    .navigation-bubble { clip-path: inset(0 100% 0 0 round 0.5rem); opacity: 0; transition: clip-path 300ms ease-out, opacity 300ms ease-out; }
    .navigation-bubble-right { clip-path: inset(0 0 0 100% round 0.5rem); }
    .group\/item:hover .navigation-bubble, .group\/item:has(:focus-visible) .navigation-bubble { clip-path: inset(0 round 0.5rem); opacity: 1; }

    .navigation-name { animation: navigation-name 300ms ease-out; }
    @keyframes navigation-name { from { opacity: 0; } }
    @media (prefers-reduced-motion: reduce) {
        .navigation-bubble { transition: none; }
        .navigation-name { animation: none; }
    }
</style>
