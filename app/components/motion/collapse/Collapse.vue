<!-- @version 1.0.0 (MotionCollapse, see utils/componentVersions.ts) -->
<script setup lang="ts">
    // Opens and closes its content with an animated height (or width). On its own it is only the moving part, for a button
    // anywhere else; with a title it brings the button too, and with peek it shows the first lines and "Show more"
    defineOptions({ inheritAttrs: false });

    const props = defineProps({
        // button
        title:        { type: String,  default: '',         required: false },                                 // a button with this text above the content
        icon:         { type: String,  default: '',         required: false },                                 // before the title
        level:        { type: Number,  default: 0,          required: false },                                 // the title is a heading of this level (0: only a button)
        disabled:     { type: Boolean, default: false,      required: false },                                 // the buttons do nothing
        slim:         { type: Boolean, default: false,      required: false },                                 // smaller title

        // show more
        peek:         { type: [Number, String] as PropType<number | string>, default: '', required: false },   // closed it still shows this much: lines (3), or a CSS size ('6rem')
        moreText:     { type: String,  default: '',         required: false },                                 // peek: the button while closed (default: "Show more", translated)
        lessText:     { type: String,  default: '',         required: false },                                 // peek: the button while open (default: "Show less", translated)
        hideMore:     { type: Boolean, default: false,      required: false },                                 // peek: without that button

        // motion
        horizontal:   { type: Boolean, default: false,      required: false },                                 // the width moves, not the height
        effect:       { type: String as PropType<CollapseEffect>, default: 'fade', required: false },          // fade, slide (in with the edge) or none (only uncovered)
        duration:     { type: Number as PropType<number | null>, default: null, required: false },             // ms (default: 200 to 500, by the distance)
        adapt:        { type: Boolean, default: false,      required: false },                                 // the height also follows changes of the content smoothly
        appear:       { type: Boolean, default: false,      required: false },                                 // opens with the animation when it is mounted open

        // content
        render:       { type: String as PropType<CollapseRender>, default: 'lazy', required: false },          // in the page from the first opening on (lazy), always, or only while open
        searchable:   { type: Boolean, default: false,      required: false },                                 // the browser's search (Ctrl+F) finds closed content and opens it
        linked:       { type: Boolean, default: false,      required: false },                                 // an address with #id of something in it opens it
        remember:     { type: String,  default: '',         required: false },                                 // a name under which this browser remembers whether it is open
        contentClass: { type: String,  default: '',         required: false },                                 // classes of the element around the content
    });

    const expanded = defineModel<boolean>('expanded', { default: false }); // open or closed

    const emit = defineEmits<{
        (e: 'opened'): void;    // the animation is over
        (e: 'closed'): void;
    }>();

    const slots = useSlots();
    const outer = useTemplateRef<HTMLElement>('outer');
    const panel = useTemplateRef('panel');
    const panelId = useId();
    const titleId = useId();

    const hasTrigger = computed(() => !!props.title || !!slots.title || !!slots.trigger);
    const isShort = ref(false); // peek: all of it is shown anyway
    const hasMore = computed(() => !!props.peek && !props.hideMore);

    // #region OPEN AND CLOSE

        const open = () => { expanded.value = true; };
        const close = () => { expanded.value = false; };
        const toggle = () => { expanded.value = !expanded.value; };

        // what a button of your own needs
        const triggerAttrs = computed(() => ({ 'aria-expanded': expanded.value, 'aria-controls': panelId }));

    // #endregion

    // #region REMEMBER

        if (props.remember) {
            const remembered = useLocalStorage<Record<string, boolean>>('foobar-collapse', {});
            const last = remembered.value[props.remember];
            if (last !== undefined && last !== expanded.value) expanded.value = last;
            watch(expanded, (isOpen) => { remembered.value = { ...remembered.value, [props.remember]: isOpen }; });
        }

    // #endregion

    // #region LINK

        const route = props.linked ? useRoute() : null;

        // Opens when the address points to something in it (or to it), and goes there
        const openLinked = async () => {
            const id = decodeURIComponent(route?.hash.slice(1) ?? '');
            const target = id ? document.getElementById(id) : null;
            const own = outer.value ?? (panel.value?.$el as HTMLElement | undefined);
            if (!target || !own?.contains(target)) return;
            if (!expanded.value) panel.value?.revealNow();
            await nextTick();
            requestAnimationFrame(() => target.scrollIntoView({ behavior: motionScrollBehavior() }));
        };
        if (route) {
            onMounted(openLinked);
            watch(() => route.hash, openLinked, { flush: 'post' });
        }

    // #endregion

    // the props of the moving part, the same with and without the button
    const panelProps = computed(() => ({
        expanded: expanded.value, horizontal: props.horizontal, effect: props.effect, duration: props.duration, peek: props.peek, adapt: props.adapt, appear: props.appear,
        render: props.linked ? 'always' as const : props.render, searchable: props.searchable, contentClass: props.contentClass,
    }));
    const panelEvents = { opened: () => emit('opened'), closed: () => emit('closed'), reveal: open, short: (value: boolean) => { isShort.value = value; } };

    defineExpose({ open, close, toggle });
</script>

<template>
    <div v-if="hasTrigger || hasMore" ref="outer" v-bind="$attrs">
        <!-- TITLE -->
        <slot v-if="hasTrigger" name="trigger" :expanded="expanded" :toggle="toggle" :attrs="triggerAttrs">
            <div :role="level ? 'heading' : undefined" :aria-level="level || undefined">
                <button :id="titleId" type="button" data-collapse-trigger v-bind="triggerAttrs" :disabled="disabled"
                    class="flex items-center gap-2 w-full text-left font-semibold rounded-md outline-none cursor-pointer transition-300 disabled:opacity-50 disabled:cursor-not-allowed
                        not-disabled:hover:text-UI-primary-light dark:not-disabled:hover:text-UI-primary-dark focus-visible:ring-2 ring-UI-primary-light dark:ring-UI-primary-dark"
                    :class="slim ? 'py-1 text-xs' : 'py-2 text-sm'" @click="toggle">
                    <Icon v-if="icon" :name="icon" class="shrink-0 opacity-70" :class="slim ? 'text-base' : 'text-lg'" aria-hidden="true"/>
                    <span class="grow min-w-0"><slot name="title" :expanded="expanded">{{ title }}</slot></span>
                    <Icon name="tabler:chevron-down" class="shrink-0 text-base opacity-60 transition-transform duration-300 motion-reduce:transition-none" :class="{ 'rotate-180': expanded }" aria-hidden="true"/>
                </button>
            </div>
        </slot>

        <MotionCollapsePanel :id="panelId" ref="panel" v-bind="panelProps" :role="title || $slots.title ? 'region' : undefined" :aria-labelledby="title || $slots.title ? titleId : undefined" v-on="panelEvents"><slot/></MotionCollapsePanel>

        <!-- SHOW MORE -->
        <slot v-if="hasMore && !isShort" name="more" :expanded="expanded" :toggle="toggle" :attrs="triggerAttrs">
            <button type="button" v-bind="triggerAttrs" :disabled="disabled"
                class="flex items-center gap-1 mt-1 text-xs font-semibold rounded-md outline-none cursor-pointer transition-300 text-UI-primary-light dark:text-UI-primary-dark opacity-80
                    not-disabled:hover:opacity-100 disabled:opacity-50 disabled:cursor-not-allowed focus-visible:ring-2 ring-UI-primary-light dark:ring-UI-primary-dark" @click="toggle">
                {{ expanded ? lessText || $t('ui.collapse.less') : moreText || $t('ui.collapse.more') }}
                <Icon name="tabler:chevron-down" class="text-sm transition-transform duration-300 motion-reduce:transition-none" :class="{ 'rotate-180': expanded }" aria-hidden="true"/>
            </button>
        </slot>
    </div>

    <MotionCollapsePanel v-else ref="panel" v-bind="{ ...$attrs, ...panelProps }" v-on="panelEvents"><slot/></MotionCollapsePanel>
</template>
