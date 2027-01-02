<!-- @version 1.0.0 (MotionAccordion, see utils/componentVersions.ts) -->
<script setup lang="ts">
    // Several titles below each other, each opening its own content (MotionCollapse): one at a time, or more. The arrow keys go
    // from title to title
    const props = defineProps({
        // parts
        items:      { type: Array as PropType<AccordionItem[]>, default: () => [], required: false },            // { value, title, icon, text, disabled }; the slot named like the value is its content
        multiple:   { type: Boolean, default: false,  required: false },                                         // more than one can be open

        // look
        separate:   { type: Boolean, default: false,  required: false },                                         // every part on its own, with some room between
        slim:       { type: Boolean, default: false,  required: false },                                         // smaller
        effect:     { type: String as PropType<CollapseEffect>, default: 'fade', required: false },              // fade, slide or none

        // content
        level:      { type: Number,  default: 3,      required: false },                                         // level of the titles as headings
        render:     { type: String as PropType<CollapseRender>, default: 'lazy', required: false },              // in the page from the first opening on (lazy), always, or only while open
        searchable: { type: Boolean, default: false,  required: false },                                         // the browser's search finds closed content and opens it
        linked:     { type: Boolean, default: false,  required: false },                                         // an address with #id of something in a part opens it
    });

    const opened = defineModel<string[]>('opened', { default: () => [] }); // values of the open parts

    const root = useTemplateRef<HTMLElement>('root');

    const SURFACE = 'rounded-lg border border-UI-bg-dark/10 dark:border-UI-bg-light/10 bg-UI-bg-light/25 dark:bg-UI-bg-dark/25';

    // Opens or closes a part; without multiple the others close
    const setOpen = (value: string, isOpen: boolean) => {
        const others = opened.value.filter((other) => other !== value);
        opened.value = isOpen ? [...(props.multiple ? others : []), value] : others;
    };

    // Opens all parts that can be opened (only with multiple)
    const openAll = () => { if (props.multiple) opened.value = props.items.filter((item) => !item.disabled || opened.value.includes(item.value)).map((item) => item.value); };
    const closeAll = () => { opened.value = []; };

    // The arrow keys, Home and End go between the titles (not those of an accordion inside this one)
    const onKeydown = (event: KeyboardEvent) => {
        const from = (event.target as HTMLElement).closest('[data-collapse-trigger]');
        const titles = [...root.value?.querySelectorAll<HTMLButtonElement>('[data-collapse-trigger]:not(:disabled)') ?? []].filter((title) => title.closest('[data-accordion]') === root.value);
        const index = titles.findIndex((title) => title === from);
        if (index < 0) return;
        const to = { ArrowDown: index + 1, ArrowUp: index - 1, Home: 0, End: titles.length - 1 }[event.key];
        if (to === undefined) return;
        event.preventDefault();
        titles.at(to % titles.length)?.focus();
    };

    defineExpose({ openAll, closeAll });
</script>

<template>
    <div ref="root" data-accordion class="flex flex-col w-full min-w-0" :class="separate ? 'gap-2' : SURFACE" @keydown="onKeydown">
        <MotionCollapse v-for="item in items" :key="item.value" :expanded="opened.includes(item.value)" :title="item.title" :icon="item.icon" :disabled="item.disabled" :level="level" :slim="slim"
            :effect="effect" :render="render" :searchable="searchable" :linked="linked" :class="[slim ? 'px-3' : 'px-4', separate ? SURFACE : 'not-first:border-t border-UI-bg-dark/10 dark:border-UI-bg-light/10']"
            @update:expanded="setOpen(item.value, $event)">
            <template #title="{ expanded }"><slot name="title" :item="item" :expanded="expanded">{{ item.title }}</slot></template>
            <div :class="slim ? 'pb-2 text-xs' : 'pb-3 text-sm'"><slot :name="item.value" :item="item"><slot :item="item">{{ item.text }}</slot></slot></div>
        </MotionCollapse>
    </div>
</template>
