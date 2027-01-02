<!-- @version-of AppNavigation (versioned with its parent, see utils/componentVersions.ts) -->
<script setup lang="ts">
    // The sidebar of AppNavigation: a glass strip with a collapse button on its outer edge, or open only on hover and focus
    const props = defineProps({
        wide:        { type: Boolean, default: false, required: false }, // with the names
        openOnHover: { type: Boolean, default: false, required: false }, // opens under the pointer or the focus, folds when it leaves
        overlay:     { type: Boolean, default: false, required: false }, // lies over the page
        keepOpen:    { type: Boolean, default: false, required: false }, // something that belongs to it is open (the entries under one)
    });
    const collapsed = defineModel<boolean>({ default: false });

    const menu = inject(NAVIGATION_CONTEXT)!;
    const { t } = useI18n();
    const label = computed(() => collapsed.value ? t('ui.navigation.show') : t('ui.navigation.hide'));

    // #region HOVER AND FOCUS

        const root = useTemplateRef<HTMLElement>('root');
        let isPointerIn = false;

        // folded from the start of the hover mode
        watch(() => props.openOnHover, (hover) => { if (hover) collapsed.value = true; }, { immediate: true });

        // what belongs to the sidebar but stands elsewhere in the page (a list, an opened panel)
        const belongs = (target: EventTarget | null) => target instanceof Element && (!!root.value?.contains(target) || !!target.closest('[data-hover-keep-open]'));

        const open = () => { if (props.openOnHover) collapsed.value = false; };
        // Folds when neither the pointer nor the keyboard is in it
        const fold = () => {
            const active = document.activeElement;
            if (!props.openOnHover || props.keepOpen || isPointerIn || (belongs(active) && active?.matches(':focus-visible'))) return;
            collapsed.value = true;
        };

        const onEnter = () => { isPointerIn = true; open(); };
        const onLeave = (event: MouseEvent) => {
            isPointerIn = false;
            if (!belongs(event.relatedTarget)) fold();
        };
        const onFocusIn = (event: FocusEvent) => { if ((event.target as HTMLElement).matches(':focus-visible')) open(); };
        const onFocusOut = (event: FocusEvent) => { if (event.relatedTarget && !belongs(event.relatedTarget)) fold(); };
        watch(() => props.keepOpen, (keep) => { if (!keep) fold(); }, { flush: 'post' });

    // #endregion

    // #region MOVE

        // names may slide out of the open bar, but on the way nothing sticks out of it
        const MOVE_MS = 300;
        const isMoving = ref(false);
        const { start } = useTimeoutFn(() => { isMoving.value = false; }, MOVE_MS + 50, { immediate: false });
        watch([collapsed, () => props.wide], () => {
            isMoving.value = true;
            start();
        });

        const width = computed(() => {
            if (collapsed.value) return menu.slim.value ? 'w-2 min-w-2' : 'w-3 min-w-3';
            if (props.wide) return menu.slim.value ? 'w-52 min-w-52' : 'w-64 min-w-64';
            return menu.slim.value ? 'w-14 min-w-14' : 'w-20 min-w-20';
        });
        // the content is as wide as in the open sidebar all the time, so nothing in it moves
        const bodyWidth = computed(() => props.wide ? (menu.slim.value ? 'w-50' : 'w-61') : menu.slim.value ? 'w-12' : 'w-17');

    // #endregion
</script>

<template>
    <div ref="root" class="isolate flex h-full z-100 transition-[width,min-width] duration-300 ease-out motion-reduce:transition-none text-UI-text-dark dark:text-UI-text-light"
        :class="[overlay ? ['absolute top-0', menu.right.value ? 'right-0' : 'left-0'] : 'relative', menu.right.value ? 'flex-row-reverse' : '', width]"
        @mouseenter="onEnter" @mouseleave="onLeave" @focusin="onFocusIn" @focusout="onFocusOut">

        <!-- GLASS -->
        <div class="absolute inset-0 -z-10 overflow-hidden shadow-dark dark:shadow-light">
            <ContainersBGEffect/>
        </div>

        <!-- COLLAPSE BUTTON: its arrow points where the sidebar goes -->
        <ButtonsCollapseButton v-model="collapsed" :flip="menu.right.value" :slim="menu.slim.value" :label="label" v-tip="label" class="shrink-0"
            :wrapper-class="menu.right.value ? '[&_.iconify]:rotate-0!' : '[&_.iconify]:rotate-180'"/>

        <!-- BODY -->
        <div class="flex grow min-w-0 pointer-events-none" :class="[menu.right.value ? 'justify-end' : '', collapsed || isMoving || wide ? 'overflow-clip' : '']" :inert="collapsed">
            <div class="shrink-0 h-full" :class="bodyWidth"><slot/></div>
        </div>
    </div>
</template>
