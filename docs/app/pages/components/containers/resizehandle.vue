<script setup lang="ts">
    const area = useTemplateRef<HTMLElement>('area');
    const sizes = ref([0.3, 0.4, 0.3]);
    // Moves a border; each part keeps at least a tenth
    const move = (index: number, delta: number) => { sizes.value = sizesResize(sizes.value, index, delta, 0.1); };

    const documentedProps = [
        { property: 'orientation', description: 'The handle\'s own direction.', type: '\'vertical\' | \'horizontal\'', default: '\'horizontal\'', required: false },
        { property: 'label', description: 'Aria-label and tooltip.', type: 'string', default: undefined, required: true },
        { property: 'value', description: 'The first part\'s share in percent (aria-valuenow)', type: 'number', default: 50, required: false },
    ];

    const documentedEvents = [
        { method: 'move', description: 'The handle was dragged, at most once per frame.', parameters: [{ name: 'delta', type: 'number', description: 'Pixels since the last move.', required: true, default: '' }], returns: 'void' },
        { method: 'step', description: 'An arrow key was pressed.', parameters: [{ name: 'direction', type: '-1 | 1', description: 'Back or forward.', required: true, default: '' }, { name: 'big', type: 'boolean', description: 'Shift was held.', required: true, default: '' }], returns: 'void' },
    ];

    const documentedFunctions = [
        { method: 'sizesResize(sizes, index, delta, min?)', description: 'Moves the border after part index; the growing part takes from its neighbour first, then from the ones beyond it.', parameters: [{ name: 'sizes', type: 'number[]', description: 'Shares that sum to 1.', required: true, default: '' }, { name: 'index', type: 'number', description: 'The part before the border.', required: true, default: '' }, { name: 'delta', type: 'number', description: 'Share of the whole.', required: true, default: '' }, { name: 'min', type: 'number | number[]', description: 'Least share, one for all or one each.', required: false, default: '0.1' }], returns: 'number[]' },
        { method: 'sizesSanitize(value, fallback)', description: 'Stored sizes when they fit the number of parts, else the fallback.', parameters: [{ name: 'value', type: 'unknown', description: 'What was stored.', required: true, default: '' }, { name: 'fallback', type: 'number[]', description: 'The default sizes.', required: true, default: '' }], returns: 'number[]' },
    ];

    const pageSections = [
        { id: 'overview', title: 'Overview' },
        { id: 'basic-usage', title: 'Basic Usage' },
        { id: 'events', title: 'Events' },
        { id: 'functions', title: 'Functions' },
        { id: 'props', title: 'Props' },
    ];

    const code = `<div ref="area" class="flex h-48">
    <div :style="{ flex: sizes[0] }">A</div>
    <ContainersResizeHandle orientation="vertical" label="Resize" :value="sizes[0] * 100"
        @move="(px) => sizes = sizesResize(sizes, 0, px / area.clientWidth)"
        @step="(way, big) => sizes = sizesResize(sizes, 0, way * (big ? 0.1 : 0.02))"/>
    <div :style="{ flex: sizes[1] }">B</div>
</div>`;
</script>

<template>
    <div class="flex gap-4">
        <DocsArticle title="ContainersResizeHandle">
            <template #header>
                <b>ContainersResizeHandle</b> stands between two parts and moves their border: by dragging, or with the arrow keys. It only
                says how far; the parent keeps the sizes.
            </template>
            <template #wip>
                <ul class="list-disc pl-4">
                    <li>ContainersPanels and ContainersResizableDiv have handles of their own; compare them in the review.</li>
                </ul>
            </template>

            <DocsArticleSection id="basic-usage" title="Basic Usage">
                <template #description>
                    A <b>vertical</b> handle stands between columns, a <b>horizontal</b> one between rows. Keep the sizes as shares that sum
                    to 1 and move them with <b>sizesResize</b>.
                </template>
                <DocsCodeExample eyebrow="Example" title="Basic usage" language="vue">{{ code }}</DocsCodeExample>
                <div ref="area" class="flex h-40 w-full">
                    <template v-for="(size, index) in sizes" :key="index">
                        <ContainersResizeHandle v-if="index" orientation="vertical" label="Resize" :value="sizes[index - 1]! * 100"
                            @move="(px) => move(index - 1, px / (area?.clientWidth || 1))" @step="(way, big) => move(index - 1, way * (big ? 0.1 : 0.02))"/>
                        <div class="flex-center min-w-0 rounded-lg text-xs tabular-nums bg-UI-bg-dark/5 dark:bg-UI-bg-light/5" :style="{ flex: `${size} 1 0` }">{{ Math.round(size * 100) }} %</div>
                    </template>
                </div>
            </DocsArticleSection>

            <DocsArticleSection id="events" title="Events">
                <DocsMethodsTable :rows="documentedEvents" title="Events"/>
            </DocsArticleSection>

            <DocsArticleSection id="functions" title="Functions">
                <DocsMethodsTable :rows="documentedFunctions" title="Functions"/>
            </DocsArticleSection>

            <DocsArticleSection id="props" title="Props">
                <DocsPropsTable :rows="documentedProps"/>
            </DocsArticleSection>
        </DocsArticle>

        <DocsOnThisPage :sections="pageSections"/>
    </div>
</template>
