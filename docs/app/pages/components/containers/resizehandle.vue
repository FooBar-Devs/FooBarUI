<script setup lang="ts">
    const tabsOf = (values: readonly string[]) => values.map((value) => ({ value, label: value }));
    const PARTS = ['Files', 'Editor', 'Preview'];

    // basic usage
    const basicArea = useTemplateRef<HTMLElement>('basicArea');
    const basic = useResizeSizes(basicArea, { initial: [1, 2] });

    // live example
    const area = useTemplateRef<HTMLElement>('area');
    const orientation = ref<'vertical' | 'horizontal'>('vertical');
    const variant = ref<'grip' | 'line'>('grip');
    const showValue = ref(true);
    const disabled = ref(false);
    const collapsible = ref(true);
    const snapping = ref(true);
    const remember = ref(false);
    const layout = useResizeSizes(area, {
        initial:     [0.25, 0.5, 0.25],
        orientation,
        min:         0.15,
        collapsible: () => [collapsible.value, false, collapsible.value],
        snap:        () => snapping.value ? [0.25, 0.5, 0.75] : [],
        storageKey:  () => remember.value ? 'docs-resize-handle' : '',
    });

    // #region API

        const documentedProps = [
            { property: 'orientation', description: 'The handle\'s own direction: vertical between columns, horizontal between rows.', type: '\'vertical\' | \'horizontal\'', default: '\'horizontal\'', required: false },
            { property: 'label', description: 'Aria-label and tooltip.', type: 'string', default: undefined, required: true },
            { property: 'hideTip', description: 'No tooltip.', type: 'boolean', default: false, required: false },
            { property: 'value', description: 'The border\'s position in percent (aria-valuenow).', type: 'number', default: 50, required: false },
            { property: 'min', description: 'The least position in percent (aria-valuemin).', type: 'number', default: 0, required: false },
            { property: 'max', description: 'The greatest position in percent (aria-valuemax).', type: 'number', default: 100, required: false },
            { property: 'valueText', description: 'The value in words, for screen readers and showValue; empty = "50 %".', type: 'string', default: '\'\'', required: false },
            { property: 'variant', description: 'A short line in a gap, or a hairline along the whole border.', type: '\'grip\' | \'line\'', default: '\'grip\'', required: false },
            { property: 'showValue', description: 'Shows the value while dragging.', type: 'boolean', default: false, required: false },
            { property: 'disabled', description: 'Cannot be moved or focused.', type: 'boolean', default: false, required: false },
        ];

        const documentedEvents = [
            { method: 'start', description: 'A drag begins, with the first movement.', parameters: [], returns: 'void' },
            { method: 'move', description: 'The handle was dragged, at most once per frame.', parameters: [{ name: 'offset', type: 'number', description: 'Pixels since the start of the drag.', required: true, default: '' }], returns: 'void' },
            { method: 'end', description: 'The drag is over.', parameters: [{ name: 'cancelled', type: 'boolean', description: 'Escape was pressed: go back to the sizes before.', required: true, default: '' }], returns: 'void' },
            { method: 'step', description: 'An arrow key was pressed.', parameters: [{ name: 'direction', type: '-1 | 1', description: 'Back or forward.', required: true, default: '' }, { name: 'big', type: 'boolean', description: 'Shift was held.', required: true, default: '' }], returns: 'void' },
            { method: 'jump', description: 'Home or End was pressed: as far as it goes.', parameters: [{ name: 'direction', type: '-1 | 1', description: 'Back or forward.', required: true, default: '' }], returns: 'void' },
            { method: 'reset', description: 'Double click.', parameters: [], returns: 'void' },
            { method: 'toggle', description: 'Enter was pressed: collapse or open a part.', parameters: [], returns: 'void' },
        ];

        const documentedOptions = [
            { property: 'initial', description: 'The sizes to start from, in any unit (1, 2, 1).', type: 'number[]', default: undefined, required: true },
            { property: 'orientation', description: 'The handles\' direction.', type: '\'vertical\' | \'horizontal\'', default: '\'vertical\'', required: false },
            { property: 'min', description: 'Least share, one for all or one each.', type: 'number | number[]', default: 0.1, required: false },
            { property: 'collapsible', description: 'Parts that can collapse to nothing, one for all or one each.', type: 'boolean | boolean[]', default: false, required: false },
            { property: 'snap', description: 'Positions a dragged border sticks to, as shares of the whole.', type: 'number[]', default: '[]', required: false },
            { property: 'snapDistance', description: 'How near a snap position the border sticks, in px.', type: 'number', default: 8, required: false },
            { property: 'step', description: 'Share per arrow key; five times that with Shift.', type: 'number', default: 0.02, required: false },
            { property: 'storageKey', description: 'Remembers the sizes in localStorage under this key.', type: 'string', default: '\'\'', required: false },
            { property: 'onCommit', description: 'Called with the sizes when a change is finished, not during a drag.', type: '(sizes: number[]) => void', default: undefined, required: false },
        ];

        const partParameter = { name: 'index', type: 'number', description: 'The part, from 0.', required: true, default: '' };
        const documentedReturns = [
            { method: 'part(index)', description: 'Attributes of a part (v-bind): its size, and inert while it is collapsed.', parameters: [partParameter], returns: 'object' },
            { method: 'handle(index)', description: 'Props and events of the handle after that part (v-bind).', parameters: [partParameter], returns: 'object' },
            { method: 'collapse(index)', description: 'Collapses a collapsible part.', parameters: [partParameter], returns: 'void' },
            { method: 'expand(index)', description: 'Opens a collapsed part to the size it had.', parameters: [partParameter], returns: 'void' },
            { method: 'reset()', description: 'Back to the initial sizes; forgets the stored ones.', parameters: [], returns: 'void' },
            { method: 'sizes', description: 'The sizes as shares that sum to 1 (read only).', parameters: [], returns: 'Ref<number[]>' },
            { method: 'collapsed', description: 'Which parts are collapsed.', parameters: [], returns: 'Ref<boolean[]>' },
            { method: 'dragging', description: 'A border is being dragged.', parameters: [], returns: 'Ref<boolean>' },
        ];

    // #endregion

    const pageSections = [
        { id: 'overview', title: 'Overview' },
        { id: 'basic-usage', title: 'Basic Usage' },
        { id: 'live-example', title: 'Live Example' },
        { id: 'keyboard', title: 'Mouse & Keyboard' },
        { id: 'composable', title: 'useResizeSizes' },
        { id: 'events', title: 'Events' },
        { id: 'props', title: 'Props' },
    ];

    const code = `const area = useTemplateRef<HTMLElement>('area');
const { part, handle } = useResizeSizes(area, { initial: [1, 2] });

<div ref="area" class="flex h-40">
    <div v-bind="part(0)" class="overflow-hidden">A</div>
    <ContainersResizeHandle v-bind="handle(0)" label="Resize"/>
    <div v-bind="part(1)" class="overflow-hidden">B</div>
</div>`;

    const codeOptions = `const { part, handle, collapsed, expand, reset } = useResizeSizes(area, {
    initial:     [0.25, 0.5, 0.25],
    min:         0.15,
    collapsible: [true, false, true],
    snap:        [0.25, 0.5, 0.75],
    storageKey:  'editor-sizes',
});`;
</script>

<template>
    <div class="flex gap-4">
        <DocsArticle title="ContainersResizeHandle">
            <template #header>
                <b>ContainersResizeHandle</b> stands between two parts and moves their border, by dragging or with the keyboard. The handle only
                says what the user does; <b>useResizeSizes</b> keeps the sizes. For panels with tabs see <b>ContainersPanels</b>.
            </template>

            <!-- BASIC USAGE -->
            <DocsArticleSection id="basic-usage" title="Basic Usage">
                <template #description>
                    Put only the parts and the handles into the container, and bind <b>part(i)</b> and <b>handle(i)</b>. Padding belongs on an
                    element inside the part, so the part can get as small as it has to.
                </template>
                <DocsCodeExample eyebrow="Example" title="Basic usage" language="vue">{{ code }}</DocsCodeExample>
                <div ref="basicArea" class="flex w-full h-40">
                    <div v-bind="basic.part(0)" class="flex-center overflow-hidden rounded-lg text-xs bg-UI-bg-dark/5 dark:bg-UI-bg-light/5">A</div>
                    <ContainersResizeHandle v-bind="basic.handle(0)" label="Resize"/>
                    <div v-bind="basic.part(1)" class="flex-center overflow-hidden rounded-lg text-xs bg-UI-bg-dark/5 dark:bg-UI-bg-light/5">B</div>
                </div>
            </DocsArticleSection>

            <!-- LIVE EXAMPLE -->
            <DocsArticleSection id="live-example" title="Live Example">
                <div class="grid grid-cols-1 @3xl/article:grid-cols-2 gap-4">
                    <DocsPanel icon="tabler:adjustments-horizontal" eyebrow="Playground" title="Controls" body-class="p-4">
                        <div class="grid grid-cols-2 items-end gap-3">
                            <InputsHelpersInputWrapper slim label="Orientation">
                                <template #input><ButtonsTabs v-model="orientation" :tabs="tabsOf(['vertical', 'horizontal'])" slim/></template>
                            </InputsHelpersInputWrapper>
                            <InputsHelpersInputWrapper slim label="Variant">
                                <template #input><ButtonsTabs v-model="variant" :tabs="tabsOf(['grip', 'line'])" slim/></template>
                            </InputsHelpersInputWrapper>
                            <InputsCheckBox v-model="showValue" slim label="Show value" name="resizeShowValue"/>
                            <InputsCheckBox v-model="disabled" slim label="Disabled" name="resizeDisabled"/>
                            <InputsCheckBox v-model="collapsible" slim label="Collapsible sides" name="resizeCollapsible"/>
                            <InputsCheckBox v-model="snapping" slim label="Snap to 25, 50, 75 %" name="resizeSnap"/>
                            <InputsCheckBox v-model="remember" slim label="Remember sizes" name="resizeRemember"/>
                            <div class="col-span-2 flex flex-wrap gap-2">
                                <ButtonsButton slim outline :disabled="!collapsible" @click="layout.collapsed.value[0] ? layout.expand(0) : layout.collapse(0)">{{ layout.collapsed.value[0] ? 'Open files' : 'Collapse files' }}</ButtonsButton>
                                <ButtonsButton slim outline color="warning" @click="layout.reset()">Reset</ButtonsButton>
                            </div>
                        </div>
                    </DocsPanel>

                    <DocsPanel icon="tabler:eye" eyebrow="Result" title="Preview" body-class="p-4">
                        <div ref="area" data-demo="live" class="flex w-full h-64" :class="orientation === 'vertical' ? 'flex-row' : 'flex-col'">
                            <template v-for="(name, i) in PARTS" :key="name">
                                <ContainersResizeHandle v-if="i" v-bind="layout.handle(i - 1)" label="Resize" :variant="variant" :show-value="showValue" :disabled="disabled"/>
                                <div v-bind="layout.part(i)" class="flex-col-center overflow-hidden text-xs bg-UI-bg-dark/5 dark:bg-UI-bg-light/5"
                                    :class="{ 'rounded-lg': variant === 'grip' }">
                                    <b>{{ name }}</b>
                                    <span class="whitespace-nowrap tabular-nums opacity-70">{{ Math.round(layout.sizes.value[i]! * 100) }} %</span>
                                </div>
                            </template>
                        </div>
                    </DocsPanel>
                </div>
            </DocsArticleSection>

            <!-- KEYBOARD -->
            <DocsArticleSection id="keyboard" title="Mouse & Keyboard">
                <template #description>What the handle does together with <b>useResizeSizes</b>.</template>
                <ul class="flex flex-col gap-1 pl-4 text-xs list-disc">
                    <li><b>Drag</b>: moves the border. Past half of its least size a collapsible part collapses; dragged back, it opens. <b>Escape</b> cancels the drag.</li>
                    <li><b>Arrow keys</b>: move it a step, with <b>Shift</b> a bigger one. <b>Home</b> and <b>End</b>: as far as it goes.</li>
                    <li><b>Enter</b>: collapses the part that can, or opens it to the size it had.</li>
                    <li><b>Double click</b>: the two parts share their space as they did at first.</li>
                </ul>
            </DocsArticleSection>

            <!-- COMPOSABLE -->
            <DocsArticleSection id="composable" title="useResizeSizes">
                <template #description>
                    <b>useResizeSizes(container, options)</b> keeps the sizes as shares that sum to 1. Every option except <b>step</b>,
                    <b>snapDistance</b> and <b>onCommit</b> can also be a ref or a function.
                </template>
                <DocsCodeExample eyebrow="Example" title="Options" language="typescript">{{ codeOptions }}</DocsCodeExample>
                <DocsPropsTable :rows="documentedOptions"/>
                <DocsMethodsTable :rows="documentedReturns" title="Returns"/>
            </DocsArticleSection>

            <!-- EVENTS -->
            <DocsArticleSection id="events" title="Events">
                <template #description>Needed only without <b>useResizeSizes</b>, which handles them all.</template>
                <DocsMethodsTable :rows="documentedEvents" title="Events"/>
            </DocsArticleSection>

            <!-- PROPS -->
            <DocsArticleSection id="props" title="Props">
                <DocsPropsTable :rows="documentedProps"/>
            </DocsArticleSection>
        </DocsArticle>

        <DocsOnThisPage :sections="pageSections"/>
    </div>
</template>
