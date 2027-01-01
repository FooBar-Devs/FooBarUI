<!-- @version 0.1.0 (TextPing, work in progress, see utils/componentVersions.ts) -->
<script lang="ts">
    // module-level: built once for all instances
    const PING_COLORS = {
        primary:   'bg-UI-primary-light dark:bg-UI-primary-dark',
        secondary: 'bg-UI-secondary-light dark:bg-UI-secondary-dark',
        confirm:   'bg-UI-confirm-light dark:bg-UI-confirm-dark',
        warning:   'bg-UI-warning-light dark:bg-UI-warning-dark',
        error:     'bg-UI-error-light dark:bg-UI-error-dark',
    };
    // corners of the positioned parent, or in the text
    const PING_POSITIONS = {
        'top-right':    'absolute -top-0.5 -right-0.5',
        'top-left':     'absolute -top-0.5 -left-0.5',
        'bottom-right': 'absolute -bottom-0.5 -right-0.5',
        'bottom-left':  'absolute -bottom-0.5 -left-0.5',
        'inline':       'relative inline-flex align-middle',
    };

    export type PingColor = keyof typeof PING_COLORS;
    export type PingPosition = keyof typeof PING_POSITIONS;
</script>

<script setup lang="ts">
    // A dot with an expanding ring that points to something new (still when motion is reduced). Its parent is positioned
    // (relative), unless it stands inline in a text
    defineProps({
        color:    { type: String as PropType<PingColor>, default: 'primary', required: false },      // theme colour
        position: { type: String as PropType<PingPosition>, default: 'top-right', required: false }, // corner of the parent, or inline
        label:    { type: String, default: '', required: false },                                    // text for screen readers ('' = decorative)
    });
</script>

<template>
    <span class="flex-center size-2 pointer-events-none" :class="PING_POSITIONS[position]"
        :role="label ? 'img' : undefined" :aria-label="label || undefined" :aria-hidden="label ? undefined : true">
        <!-- RING -->
        <span class="absolute size-2 rounded-full opacity-75 animate-ping motion-reduce:animate-none" :class="PING_COLORS[color]"/>
        <!-- DOT -->
        <span class="relative size-2 rounded-full" :class="PING_COLORS[color]"/>
    </span>
</template>
