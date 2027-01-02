<!-- @version-of ContainersPanelsMenu (versioned with its parent, see utils/componentVersions.ts) -->
<script setup lang="ts">
    // A small drawing of a ContainersPanels layout: its groups as boxes, with a line for each tab
    defineProps({
        node: { type: Object as PropType<PanelsNode>, required: true },
    });
</script>

<template>
    <span v-if="node.type === 'split'" aria-hidden="true" class="flex gap-0.5 min-w-0 min-h-0 wh-full" :class="node.direction === 'column' ? 'flex-col' : ''">
        <span v-for="(child, index) in node.children" :key="child.id" class="flex min-w-0 min-h-0 basis-0"
            :style="{ flexGrow: child.type === 'group' && child.collapsed ? 0.1 : Math.max(0.1, node.sizes[index] ?? 0) }">
            <ContainersPanelsPreview :node="child"/>
        </span>
    </span>
    <span v-else aria-hidden="true" class="flex items-start gap-0.5 min-w-0 min-h-0 wh-full p-0.5 overflow-hidden rounded-xs bg-UI-text-dark/15 dark:bg-UI-text-light/15">
        <span v-for="tab in node.tabs" :key="tab" class="max-w-2 h-0.5 grow rounded-full" :class="tab === node.active ? 'bg-UI-primary-light dark:bg-UI-primary-dark' : 'bg-UI-text-dark/30 dark:bg-UI-text-light/30'"/>
    </span>
</template>
