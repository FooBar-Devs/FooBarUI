<script setup lang="ts">
    const tabsOf = (values: readonly string[]) => values.map((value) => ({ value, label: value }));

    // #region EXAMPLE DATA

        // how full a storage is: a warning from 80 %, an error once it is full
        const LIMITS: ProgressSegment[] = [{ to: 80, color: 'primary' }, { to: 100, color: 'warning' }, { to: Infinity, color: 'error' }];
        const GRADES: ProgressSegment[] = [{ to: 50, color: 'error' }, { to: 75, color: 'warning' }, { to: 100, color: 'confirm' }];
        const ANSWERS: ProgressPart[] = [
            { value: 12, color: 'confirm', label: 'Correct' },
            { value: 5, color: 'warning', label: 'Partly' },
            { value: 3, color: 'error', label: 'Wrong' },
        ];
        const megabytes = (value: number, max: number) => `${value} MB of ${max} MB`;

    // #endregion

    // #region LIVE EXAMPLE

        const value = ref(64);
        const max = ref(100);
        const position = ref<'none' | 'top' | 'side' | 'inside' | 'marker'>('top');
        const format = ref<'percent' | 'value' | 'fraction'>('percent');
        const fill = ref<'color' | 'segments' | 'segments whole' | 'scale' | 'parts'>('color');
        const scaleReverse = ref(true);
        const scaleWhole = ref(false);
        const color = ref<ProgressColor>('primary');
        const COLORS: ProgressColor[] = ['primary', 'secondary', 'confirm', 'warning', 'error'];
        const ITEM_COLORS: ProgressItemColor[] = ['auto', ...COLORS];

        // rows of the two editors; the id keeps a row's inputs while others come and go
        let nextId = 0;
        const withId = <T extends object>(row: T) => ({ ...row, id: nextId++ });
        const segmentRows = ref(GRADES.map(({ to, color = 'auto' }) => withId({ to, color })));
        const partRows = ref(ANSWERS.map(({ value, color = 'auto', label = '' }) => withId({ value, color, label })));

        // the component wants the zones in growing order, they can be typed in any
        const segments = computed<ProgressSegment[]>(() => segmentRows.value.map(({ to, color }) => ({ to, color })).sort((a, b) => a.to - b.to));
        const parts = computed<ProgressPart[]>(() => partRows.value.map(({ value, color, label }) => ({ value, color, label })));

        const addSegment = () => {
            const last = segments.value.at(-1)?.to ?? 0;
            segmentRows.value.push(withId({ to: last + 25, color: 'auto' as ProgressItemColor }));
        };
        const addPart = () => {
            const count = partRows.value.length;
            partRows.value.push(withId({ value: 5, color: 'auto' as ProgressItemColor, label: `Part ${count + 1}` }));
        };
        const hasAuto = computed(() => (fill.value === 'parts' ? partRows.value : fill.value.startsWith('segments') ? segmentRows.value : []).some((row) => row.color === 'auto'));
        const removeSegment = (id: number) => { segmentRows.value = segmentRows.value.filter((row) => row.id !== id); };
        const removePart = (id: number) => { partRows.value = partRows.value.filter((row) => row.id !== id); };
        const steps = ref(0);
        const unknown = ref(false);
        const withTarget = ref(false);
        const limits = ref(false);
        const striped = ref(false);
        const vertical = ref(false);
        const slim = ref(false);

    // #endregion

    // #region CODE

        const code = `<DataProgressBar :value="64" label="Upload" value-position="top"/>`;

        const textCode = `<DataProgressBar :value="64" label="Upload" value-position="top"/>
<DataProgressBar :value="3" :max="8" format="fraction" value-position="side" label="Tasks"/>
<DataProgressBar :value="12" :max="50" :format="(value, max) => \`\${value} MB of \${max} MB\`" value-position="inside" label="Storage"/>
<DataProgressBar :value="7.5" :max="10" :decimals="1" format="value" value-position="marker" limits scale scale-reverse label="Score"/>`;

        const fillCode = `<!-- zones of the bar in their own colours -->
<DataProgressBar :value="86" :segments="[
    { to: 50, color: 'error' }, { to: 75, color: 'warning' }, { to: 100, color: 'confirm' },
]"/>

<!-- the whole fill: primary up to 80, then a warning, an error from 100 on -->
<DataProgressBar :value="86" segments-whole :segments="[
    { to: 80, color: 'primary' }, { to: 100, color: 'warning' }, { to: Infinity, color: 'error' },
]"/>

<!-- automatic colours: from green to red in their order, here from red to green -->
<DataProgressBar :value="86" scale-reverse :segments="[{ to: 25 }, { to: 50 }, { to: 75 }, { to: 100 }]"/>

<!-- several values in one bar -->
<DataProgressBar legend format="value" :parts="[
    { value: 12, color: 'confirm', label: 'Correct' },
    { value: 5, color: 'warning', label: 'Partly' },
    { value: 3, color: 'error', label: 'Wrong' },
]"/>

<!-- steps; with segments or scale each has its own colour -->
<DataProgressBar :value="3" :max="8" :steps="8"/>
<DataProgressBar :value="8" :max="10" :steps="10" scale scale-reverse/>

<!-- green to red, red to green when more is better, or the whole fill in the colour of the value -->
<DataProgressBar :value="86" scale/>
<DataProgressBar :value="86" scale scale-reverse/>
<DataProgressBar :value="86" scale scale-whole/>

<DataProgressBar :value="64" :targets="[{ value: 50, label: 'To pass' }]"/>`;

        const workCode = `<!-- no value: not known how far -->
<DataProgressBar label="Connecting"/>

<DataProgressBar :value="done" striped label="Scoring" value-position="top"/>`;

        const verticalCode = `<DataProgressBar v-for="day in days" :key="day.name" vertical height="8rem" :value="day.hours" :max="8" :label="day.name"/>`;

    // #endregion

    // #region API TABLES

        const documentedProps = [
            { property: 'value', description: 'Where it stands now. null: not known, the bar moves while the work lasts.', type: 'number | null', default: null, required: false },
            { property: 'max', description: 'A full bar. Default 100, with parts their sum. A value above it stays full, the number shows it.', type: 'number', default: undefined, required: false },
            { property: 'parts', description: 'Several values in one bar: { value, color, label? }, each with a tooltip. Replaces value. color is a theme colour, or auto (also when left out): spread from green to red in their order, with scaleReverse from red to green.', type: 'ProgressPart[]', default: '[]', required: false },
            { property: 'targets', description: 'Lines on the bar: { value, label? }, the label in a tooltip. One past the max is not shown.', type: 'ProgressTarget[]', default: '[]', required: false },
            { property: 'label', description: 'What it measures, above the bar. Give it always, also for screen readers.', type: 'string', default: '', required: false },
            { property: 'hideLabel', description: 'The label only for screen readers.', type: 'boolean', default: false, required: false },
            { property: 'valuePosition', description: 'Where the value is written. Inside it stands in the fill, after it, or in the middle of a step; when there is no room, beside the bar.', type: "'none' | 'top' | 'side' | 'inside' | 'marker'", default: "'none'", required: false },
            { property: 'format', description: 'How it is written: 64 %, 7.5, 7.5 / 10, or your own function.', type: "'percent' | 'value' | 'fraction' | (value, max) => string", default: "'percent'", required: false },
            { property: 'decimals', description: 'Decimals of the value.', type: 'number', default: 0, required: false },
            { property: 'suffix', description: 'Unit after a value or fraction.', type: 'string', default: '', required: false },
            { property: 'limits', description: '0 and max at the ends of the bar.', type: 'boolean', default: false, required: false },
            { property: 'legend', description: 'Labels and values of the parts under the bar.', type: 'boolean', default: false, required: false },
            { property: 'color', description: 'The fill.', type: "'primary' | 'secondary' | 'confirm' | 'warning' | 'error'", default: "'primary'", required: false },
            { property: 'segments', description: 'Zones of the bar in their own colours: { to, color } in growing order, in the units of value. A zone ends before its to. color is a theme colour, or auto (also when left out): spread from green to red in their order, with scaleReverse from red to green.', type: 'ProgressSegment[]', default: '[]', required: false },
            { property: 'segmentsWhole', description: 'The whole fill takes the colour of the zone its value is in.', type: 'boolean', default: false, required: false },
            { property: 'scale', description: 'The fill goes from green to red along the bar, like in InputsRating.', type: 'boolean', default: false, required: false },
            { property: 'scaleReverse', description: 'With scale and automatic colours: from red to green, when more is better.', type: 'boolean', default: false, required: false },
            { property: 'scaleWhole', description: 'With scale: the whole fill takes the colour of the value.', type: 'boolean', default: false, required: false },
            { property: 'steps', description: 'The bar in so many equal pieces, each in one colour (of its zone or place on the scale). 0: whole.', type: 'number', default: 0, required: false },
            { property: 'striped', description: 'Moving stripes: the work still lasts.', type: 'boolean', default: false, required: false },
            { property: 'vertical', description: 'Fills upwards.', type: 'boolean', default: false, required: false },
            { property: 'height', description: 'Height of a vertical bar (CSS).', type: 'string', default: '10rem', required: false },
            { property: 'slim', description: 'Thinner, with smaller text.', type: 'boolean', default: false, required: false },
            { property: 'animated', description: 'Moves to the value.', type: 'boolean', default: true, required: false },
        ];

        const pageSections = [
            { id: 'overview', title: 'Overview' },
            { id: 'basic-usage', title: 'Basic Usage' },
            { id: 'text', title: 'Text' },
            { id: 'fill', title: 'Fill' },
            { id: 'work', title: 'Work in Progress' },
            { id: 'vertical', title: 'Vertical' },
            { id: 'live-example', title: 'Live Example' },
            { id: 'props', title: 'Props' },
        ];

        const DAYS = [{ name: 'Mon', hours: 3 }, { name: 'Tue', hours: 7 }, { name: 'Wed', hours: 5 }, { name: 'Thu', hours: 8 }, { name: 'Fri', hours: 1 }];

    // #endregion
</script>

<template>
    <div class="flex gap-4">
        <DocsArticle title="DataProgressBar">
            <template #header>
                <b>DataProgressBar</b> shows how far something is: a value on a bar, several values that share it, or work that lasts without
                a known end.
            </template>

            <DocsArticleSection id="basic-usage" title="Basic Usage">
                <template #description>
                    Give <b>value</b> and, when it is not 100, <b>max</b>. It fills up when it appears and moves to each new value.
                </template>
                <DocsCodeExample eyebrow="Example" title="Basic usage" language="vue">{{ code }}</DocsCodeExample>
                <DataProgressBar :value="64" label="Upload" value-position="top"/>
            </DocsArticleSection>

            <DocsArticleSection id="text" title="Text">
                <template #description>
                    <b>value-position</b> says where the value is written, and <b>format</b> how.
                </template>
                <DocsCodeExample eyebrow="Example" title="Positions and formats" language="vue">{{ textCode }}</DocsCodeExample>
                <div class="grid grid-cols-1 @3xl/article:grid-cols-2 gap-x-8 gap-y-6 w-full">
                    <DataProgressBar :value="64" label="Upload" value-position="top"/>
                    <DataProgressBar :value="3" :max="8" format="fraction" value-position="side" label="Tasks"/>
                    <DataProgressBar :value="12" :max="50" :format="megabytes" value-position="inside" label="Storage"/>
                    <DataProgressBar :value="7.5" :max="10" :decimals="1" format="value" value-position="marker" limits scale scale-reverse label="Score"/>
                </div>
            </DocsArticleSection>

            <DocsArticleSection id="fill" title="Fill">
                <template #description>
                    <b>segments</b> are zones in their own colours; with <b>segments-whole</b> the whole fill takes the colour of its zone. <b>parts</b> share one bar, <b>steps</b> cut it into
                    pieces, and <b>targets</b> are lines to reach.
                </template>
                <DocsCodeExample eyebrow="Example" title="Limits, parts, steps and targets" language="vue">{{ fillCode }}</DocsCodeExample>
                <div class="grid grid-cols-1 @3xl/article:grid-cols-2 gap-x-8 gap-y-6 w-full">
                    <DataProgressBar :value="86" :segments="GRADES" label="Zones" value-position="top"/>
                    <DataProgressBar :value="86" :segments="GRADES" :steps="12" label="Zones in steps" value-position="top"/>
                    <DataProgressBar v-for="used in [45, 86, 100]" :key="used" :value="used" :segments="LIMITS" segments-whole label="Storage" value-position="top"/>
                    <DataProgressBar :value="86" scale-reverse :segments="[{ to: 25 }, { to: 50 }, { to: 75 }, { to: 100 }]" value-position="top" label="Automatic colours"/>
                    <DataProgressBar :value="86" scale value-position="top" label="Scale"/>
                    <DataProgressBar :value="86" scale scale-reverse value-position="top" label="Scale, more is better"/>
                    <DataProgressBar v-for="used in [20, 50, 86]" :key="used" :value="used" scale scale-whole value-position="top" label="Scale, whole fill"/>
                    <DataProgressBar :value="8" :max="10" :steps="10" scale scale-reverse format="fraction" value-position="inside" label="Scale in steps"/>
                    <DataProgressBar :value="64" :targets="[{ value: 50, label: 'To pass' }]" label="Exam" value-position="top"/>
                    <DataProgressBar :parts="ANSWERS" legend format="value" value-position="inside" label="Answers"/>
                    <DataProgressBar :value="3" :max="8" :steps="8" format="fraction" value-position="top" label="Tasks"/>
                </div>
            </DocsArticleSection>

            <DocsArticleSection id="work" title="Work in Progress">
                <template #description>
                    Without a <b>value</b> a piece moves along the bar. <b>striped</b> shows that a known value still grows. Both stand still
                    for people who prefer less motion.
                </template>
                <DocsCodeExample eyebrow="Example" title="Work that lasts" language="vue">{{ workCode }}</DocsCodeExample>
                <div class="grid grid-cols-1 @3xl/article:grid-cols-2 gap-x-8 gap-y-6 w-full">
                    <DataProgressBar label="Connecting"/>
                    <DataProgressBar :value="40" striped label="Scoring" value-position="top"/>
                </div>
            </DocsArticleSection>

            <DocsArticleSection id="vertical" title="Vertical">
                <DocsCodeExample eyebrow="Example" title="Vertical bars" language="vue">{{ verticalCode }}</DocsCodeExample>
                <div class="flex gap-6">
                    <DataProgressBar v-for="day in DAYS" :key="day.name" vertical height="8rem" :value="day.hours" :max="8" :label="day.name"/>
                </div>
            </DocsArticleSection>

            <DocsArticleSection id="live-example" title="Live Example">
                <div class="grid grid-cols-1 @3xl/article:grid-cols-2 gap-4">
                    <DocsPanel icon="tabler:adjustments-horizontal" eyebrow="Playground" title="Controls" body-class="p-4">
                        <div class="grid grid-cols-2 gap-2">
                            <InputsNumber v-model="value" slim label="Value" name="barValue" :min="0" :max="200" :increment="10" :disabled="unknown || fill === 'parts'"/>
                            <InputsNumber v-model="max" slim label="Max" name="barMax" :min="1" :max="200" :increment="10" :disabled="fill === 'parts'"/>
                            <InputsHelpersInputWrapper slim label="Value position" class="col-span-2">
                                <template #input><ButtonsTabs v-model="position" :tabs="tabsOf(['none', 'top', 'side', 'inside', 'marker'])" slim/></template>
                            </InputsHelpersInputWrapper>
                            <InputsHelpersInputWrapper slim label="Format" class="col-span-2">
                                <template #input><ButtonsTabs v-model="format" :tabs="tabsOf(['percent', 'value', 'fraction'])" slim/></template>
                            </InputsHelpersInputWrapper>
                            <InputsHelpersInputWrapper slim label="Fill" class="col-span-2">
                                <template #input><ButtonsTabs v-model="fill" :tabs="tabsOf(['color', 'segments', 'segments whole', 'scale', 'parts'])" slim/></template>
                            </InputsHelpersInputWrapper>
                            <InputsHelpersInputWrapper slim label="Color" class="col-span-2">
                                <template #input><ButtonsTabs v-model="color" :tabs="tabsOf(COLORS)" slim :disabled="fill !== 'color'"/></template>
                            </InputsHelpersInputWrapper>

                            <InputsCheckBox v-if="fill === 'scale' || hasAuto" v-model="scaleReverse" slim label="Red to green" name="barScaleReverse"/>
                            <InputsCheckBox v-if="fill === 'scale'" v-model="scaleWhole" slim label="Whole fill in one colour" name="barScaleWhole"/>

                            <!-- SEGMENTS -->
                            <div v-if="fill === 'segments' || fill === 'segments whole'" role="group" aria-label="Segments" class="col-span-2 flex flex-col gap-2 p-2 rounded-lg bg-UI-bg-dark/5 dark:bg-UI-bg-light/5">
                                <div v-for="(row, index) in segmentRows" :key="row.id" class="flex items-end gap-2">
                                    <InputsNumber v-model="row.to" slim :label="index ? '' : 'To'" :name="`barSegmentTo${row.id}`" :min="0" :max="1000" :increment="5" class="flex-1 min-w-0"/>
                                    <InputsDropdown v-model="row.color" slim :label="index ? '' : 'Color'" :name="`barSegmentColor${row.id}`" :list="ITEM_COLORS" :show-items-amount="6" class="flex-1 min-w-0"/>
                                    <ButtonsButton icon slim outline color="error" aria-label="Remove the segment" v-tip="'Remove the segment'" @click="removeSegment(row.id)">
                                        <Icon name="tabler:x" class="text-base" aria-hidden="true"/>
                                    </ButtonsButton>
                                </div>
                                <ButtonsButton slim outline text-class="gap-1.5" class="self-start" @click="addSegment">
                                    <Icon name="tabler:plus" class="text-base" aria-hidden="true"/>Add a segment
                                </ButtonsButton>
                            </div>

                            <!-- PARTS -->
                            <div v-if="fill === 'parts'" role="group" aria-label="Parts" class="col-span-2 flex flex-col gap-2 p-2 rounded-lg bg-UI-bg-dark/5 dark:bg-UI-bg-light/5">
                                <div v-for="(row, index) in partRows" :key="row.id" class="flex items-end gap-2">
                                    <InputsText v-model="row.label" slim :label="index ? '' : 'Label'" :name="`barPartLabel${row.id}`" class="flex-1 min-w-0"/>
                                    <InputsNumber v-model="row.value" slim :label="index ? '' : 'Value'" :name="`barPartValue${row.id}`" :min="0" :max="1000" class="flex-1 min-w-0"/>
                                    <InputsDropdown v-model="row.color" slim :label="index ? '' : 'Color'" :name="`barPartColor${row.id}`" :list="ITEM_COLORS" :show-items-amount="6" class="flex-1 min-w-0"/>
                                    <ButtonsButton icon slim outline color="error" aria-label="Remove the part" v-tip="'Remove the part'" @click="removePart(row.id)">
                                        <Icon name="tabler:x" class="text-base" aria-hidden="true"/>
                                    </ButtonsButton>
                                </div>
                                <ButtonsButton slim outline text-class="gap-1.5" class="self-start" @click="addPart">
                                    <Icon name="tabler:plus" class="text-base" aria-hidden="true"/>Add a part
                                </ButtonsButton>
                            </div>
                            <InputsNumber v-model="steps" slim label="Steps (0: whole)" name="barSteps" :min="0" :max="20" class="col-span-2"/>
                            <InputsCheckBox v-model="unknown" slim label="Value not known" name="barUnknown" :disabled="fill === 'parts'"/>
                            <InputsCheckBox v-model="withTarget" slim label="Target" name="barTarget"/>
                            <InputsCheckBox v-model="limits" slim label="Limits" name="barLimits"/>
                            <InputsCheckBox v-model="striped" slim label="Striped" name="barStriped"/>
                            <InputsCheckBox v-model="vertical" slim label="Vertical" name="barVertical"/>
                            <InputsCheckBox v-model="slim" slim label="Slim" name="barSlim"/>
                        </div>
                    </DocsPanel>

                    <DocsPanel icon="tabler:test-pipe" eyebrow="Preview" title="Rendered Component" body-class="flex-center grow p-4">
                        <DataProgressBar :value="unknown ? null : value" :max="fill === 'parts' ? undefined : max" label="Example" :value-position="position" :format="format"
                            :color="color" :segments="fill === 'segments' || fill === 'segments whole' ? segments : []" :segments-whole="fill === 'segments whole'" :scale="fill === 'scale'" :scale-reverse="scaleReverse" :scale-whole="scaleWhole" :parts="fill === 'parts' ? parts : []" legend
                            :steps="steps" :targets="withTarget ? [{ value: fill === 'parts' ? 10 : 50, label: 'Target' }] : []" :limits="limits" :striped="striped" :vertical="vertical" :slim="slim"/>
                    </DocsPanel>
                </div>
            </DocsArticleSection>

            <DocsArticleSection id="props" title="Props">
                <DocsPropsTable :rows="documentedProps"/>
            </DocsArticleSection>
        </DocsArticle>

        <DocsOnThisPage :sections="pageSections"/>
    </div>
</template>
