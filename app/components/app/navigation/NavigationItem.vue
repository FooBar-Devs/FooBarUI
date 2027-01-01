<!-- @version-of AppNavigation (versioned with its parent, see utils/componentVersions.ts) -->
<script setup lang="ts">
    import { NuxtLink } from '#components';

    // An entry of AppNavigation: an icon whose name slides out on hover and focus. A link with to, else a button
    const props = defineProps({
        name:      { type: String,  required: true },
        icon:      { type: String,  required: true },
        to:        { type: String,  default: undefined, required: false },
        collapsed: { type: Boolean, default: false, required: false }, // the sidebar is folded
        active:    { type: Boolean, default: false, required: false }, // marked
        loading:   { type: Boolean, default: false, required: false }, // its page is loading: a spinner instead of the icon
        disabled:  { type: Boolean, default: false, required: false }, // shown, but can't be chosen now
        spinIcon:  { type: Boolean, default: false, required: false }, // the icon turns a little on hover
    });
    const emit = defineEmits<{ (e: 'choose'): void }>();

    // A blocked entry does nothing; a button passes its click on
    function onClick(event: MouseEvent): void {
        if (props.disabled) {
            event.preventDefault();
            event.stopImmediatePropagation();
        } else if (!props.to) emit('choose');
    }
</script>

<template>
    <component :is="to ? NuxtLink : 'button'" :to="to" :type="to ? undefined : 'button'" :aria-label="name"
        :aria-current="active && to && !loading ? 'page' : undefined" :aria-busy="loading || undefined"
        :aria-disabled="disabled || undefined" :tabindex="disabled ? -1 : undefined"
        class="flex-center h-14 overflow-hidden pointer-events-auto outline-none transition-500 ease-out"
        :class="[collapsed ? 'w-0' : 'w-17', disabled ? 'cursor-not-allowed opacity-25' : 'cursor-pointer group/item']"
        @click.capture="onClick">
        <span class="flex-center transition-500 ease-out group-focus-visible/item:ring-2 group-focus-visible/item:ring-inset
                group-focus-visible/item:ring-UI-primary-light dark:group-focus-visible/item:ring-UI-primary-dark"
            :class="active
                ? 'w-14 h-10 rounded-lg bg-UI-primary-light dark:bg-UI-primary-dark text-UI-text-light dark:text-UI-text-dark'
                : 'w-17 h-full hover:bg-UI-bg-dark/10 dark:hover:bg-UI-bg-light/10'">

            <!-- ICON: a spinner while its page loads -->
            <Icon v-if="loading" name="tabler:loader-2" aria-hidden="true" class="text-2xl animate-spin"/>
            <Icon v-else :name="icon" aria-hidden="true"
                class="relative right-0 text-2xl transition-500 ease-out group-hover/item:right-3.5 group-focus-visible/item:right-3.5"
                :class="spinIcon ? 'group-hover/item:-rotate-45' : ''"/>

            <!-- NAME: slides out over the page (placed from the list around it, which is as wide as the longest name) -->
            <span aria-hidden="true" class="absolute left-12 flex-center w-0 max-w-fit rounded-lg overflow-hidden text-sm whitespace-nowrap transition-500 ease-out
                    bg-UI-bg-dark/90 dark:bg-UI-bg-light/90 text-UI-text-light dark:text-UI-text-dark
                    group-hover/item:left-9 group-hover/item:w-full group-hover/item:px-4 group-hover/item:py-1
                    group-focus-visible/item:left-9 group-focus-visible/item:w-full group-focus-visible/item:px-4 group-focus-visible/item:py-1">
                {{ name }}
            </span>
        </span>
    </component>
</template>
