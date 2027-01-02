<script setup lang="ts">
    const tabsOf = (values: readonly string[]) => values.map((value) => ({ value, label: value }));

    // #region EXAMPLE DATA

        const GRADES: ProgressSegment[] = [
            { to: 50, color: 'error', label: '1' }, { to: 63, color: 'secondary', label: '2' }, { to: 76, color: 'warning', label: '3' },
            { to: 89, color: 'confirm', label: '4' }, { to: 100, color: 'primary', label: '5' },
        ];
        const RANKS: ProgressSegment[] = [
            { to: 60, color: 'error', label: 'D' }, { to: 70, color: 'secondary', label: 'C' }, { to: 80, color: 'warning', label: 'B' },
            { to: 90, color: 'confirm', label: 'A' }, { to: 100, color: 'primary', label: 'S' },
        ];
        const ANSWERS: ProgressPart[] = [
            { value: 12, color: 'confirm', label: 'Correct' },
            { value: 5, color: 'warning', label: 'Partly' },
            { value: 3, color: 'error', label: 'Wrong' },
        ];
        const SUBJECTS: ProgressRing[] = [
            { value: 82, color: 'confirm', label: 'Maths' },
            { value: 64, color: 'warning', label: 'Physics' },
            { value: 45, color: 'error', label: 'Chemistry' },
        ];

        // a new result to see the grades light up
        const result = ref(93.4);
        const roll = () => { result.value = Math.round(400 + Math.random() * 600) / 10; };

    // #endregion

    // #region LIVE EXAMPLE

        const COLORS: ProgressColor[] = ['primary', 'secondary', 'confirm', 'warning', 'error'];
        const ITEM_COLORS: ProgressItemColor[] = ['auto', ...COLORS];

        const value = ref(84);
        const max = ref(100);
        const content = ref<'color' | 'scale' | 'segments' | 'parts' | 'rings'>('segments');
        const shape = ref<ProgressShape>('circle');
        const position = ref<'none' | 'inside' | 'side'>('inside');
        const format = ref<'percent' | 'value' | 'fraction'>('percent');
        const segmentsAs = ref<'fill' | 'whole' | 'none'>('fill');
        const inner = ref(true);
        const color = ref<ProgressColor>('primary');
        const scaleReverse = ref(true);
        const scaleWhole = ref(false);
        const thickness = ref(10);
        const steps = ref(0);
        const slim = ref(false);
        const size = ref(14);
        const zoneName = ref(true);
        const badges = ref(true);
        const badgeGap = ref(0);
        const gradient = ref<'none' | 'pale' | ProgressItemColor>('none');
        const unknown = ref(false);
        const withTarget = ref(false);
        const limits = ref(false);

        // the main ring is in the chosen colour
        const hasOwnColor = computed(() => content.value === 'color' || (content.value === 'segments' && segmentsAs.value === 'none'));

        // gradients that the chosen content can have
        const gradients = computed<(typeof gradient.value)[]>(() => {
            if (hasOwnColor.value) return ['none', 'pale', ...(content.value === 'segments' ? ITEM_COLORS : COLORS)];
            if (content.value === 'segments' && segmentsAs.value === 'whole') return ['none', 'pale', ...ITEM_COLORS];
            return content.value === 'segments' || content.value === 'parts' ? ['none', 'auto'] : [];
        });
        watch(gradients, (list) => { if (!list.includes(gradient.value)) gradient.value = 'none'; });

        // rows of the editors; the id keeps a row's inputs while others come and go
        let nextId = 0;
        const withId = <T extends object>(row: T) => ({ ...row, id: nextId++ });
        const segmentRows = ref(GRADES.map(({ to, color = 'auto', label = '' }) => withId({ to, color, label })));
        const partRows = ref(ANSWERS.map(({ value, color = 'auto', label = '' }) => withId({ value, color, label }))); // also the rings

        // the component wants the zones in growing order, they can be typed in any
        const segments = computed<ProgressSegment[]>(() => segmentRows.value.map(({ to, color, label }) => ({ to, color, label })).sort((a, b) => a.to - b.to));
        const parts = computed(() => partRows.value.map(({ value, color, label }) => ({ value, color, label })));

        const addSegment = () => {
            const count = segmentRows.value.length;
            segmentRows.value.push(withId({ to: (segments.value.at(-1)?.to ?? 0) + 10, color: 'auto' as ProgressItemColor, label: `${count + 1}` }));
        };
        const addPart = () => {
            const count = partRows.value.length;
            partRows.value.push(withId({ value: 5, color: 'auto' as ProgressItemColor, label: `Part ${count + 1}` }));
        };
        const hasAuto = computed(() => (content.value === 'segments' ? segmentRows.value : content.value === 'parts' || content.value === 'rings' ? partRows.value : []).some((row) => row.color === 'auto'));
        const removeSegment = (id: number) => { segmentRows.value = segmentRows.value.filter((row) => row.id !== id); };
        const removePart = (id: number) => { partRows.value = partRows.value.filter((row) => row.id !== id); };

    // #endregion

    // #region CODE

        const code = `<DataProgressCircle :value="72" label="Storage"/>`;

        const gradesCode = `const ranks: ProgressSegment[] = [
    { to: 60, color: 'error', label: 'D' }, { to: 70, color: 'secondary', label: 'C' }, { to: 80, color: 'warning', label: 'B' },
    { to: 90, color: 'confirm', label: 'A' }, { to: 100, color: 'primary', label: 'S' },
];

<!-- a big letter in the middle, badges around the ring -->
<DataProgressCircle :value="93.4" :segments="ranks" segments-as="none" color="confirm" gradient="primary" inner badges zone-name value-position="none" size="16rem"/>

<!-- badges a little away from the ring -->
<DataProgressCircle :value="93.4" :segments="ranks" badges :badge-gap="2" size="16rem"/>

<!-- the number with the grade under it -->
<DataProgressCircle :value="93.4" :decimals="1" :segments="ranks" segments-as="whole" inner zone-name size="12rem"/>

<!-- zones in the fill, or the whole fill in the colour of its zone -->
<DataProgressCircle :value="93.4" :segments="ranks"/>
<DataProgressCircle :value="93.4" :segments="ranks" segments-as="whole"/>

<!-- each also with all zones on a thin ring inside -->
<DataProgressCircle :value="93.4" :segments="ranks" inner/>

<!-- automatic colours from red to green, and a gradient through the colours of the segments -->
<DataProgressCircle :value="93.4" scale-reverse :segments="[{ to: 50 }, { to: 75 }, { to: 90 }, { to: 100 }]" inner/>
<DataProgressCircle :value="93.4" :segments="ranks" gradient="auto" inner/>

<!-- without zones: green to red, red to green when more is better, or the whole fill in the colour of the value -->
<DataProgressCircle :value="93.4" scale/>
<DataProgressCircle :value="93.4" scale scale-reverse/>
<DataProgressCircle :value="93.4" scale scale-reverse scale-whole/>`;

        const shapesCode = `<DataProgressCircle :value="64"/>
<DataProgressCircle :value="64" shape="semi" limits/>
<DataProgressCircle :value="64" shape="open" limits/>
<DataProgressCircle :value="87" :max="130" shape="open" format="value">
    <template #caption>km/h</template>
</DataProgressCircle>
<DataProgressCircle :value="64" shape="pie" size="1.5rem"/>`;

        const manyCode = `<DataProgressCircle :parts="answers" legend format="value"/>
<DataProgressCircle :parts="answers" gradient="auto" legend format="value"/>
<DataProgressCircle :rings="subjects" legend/>
<DataProgressCircle :value="3" :max="8" :steps="8" format="fraction"/>
<DataProgressCircle :value="64" :targets="[{ value: 50, label: 'To pass' }]"/>

<!-- no value: not known how far -->
<DataProgressCircle label="Connecting"/>`;

        const fillCode = `<div class="h-48">
    <DataProgressCircle fill :value="72"/>
</div>`;

    // #endregion

    // #region API TABLES

        const documentedProps = [
            { property: 'value', description: 'Where it stands now. null: not known, it turns while the work lasts.', type: 'number | null', default: null, required: false },
            { property: 'max', description: 'A full ring. Default 100, with parts their sum. A value above it stays full, the number shows it.', type: 'number', default: undefined, required: false },
            { property: 'parts', description: 'Several values in one ring: { value, color, label? }, each with a tooltip. Replaces value. color is a theme colour, or auto (also when left out): spread from green to red in their order, with scaleReverse from red to green.', type: 'ProgressPart[]', default: '[]', required: false },
            { property: 'rings', description: 'Several rings inside each other, the first outside: { value, color, max?, label? }. Replaces value and parts. color like in parts.', type: 'ProgressRing[]', default: '[]', required: false },
            { property: 'targets', description: 'Lines on the ring: { value, label? }, the label in a tooltip. One past the max is not shown.', type: 'ProgressTarget[]', default: '[]', required: false },
            { property: 'label', description: 'What it measures, above the ring. Give it always, also for screen readers.', type: 'string', default: '', required: false },
            { property: 'hideLabel', description: 'The label only for screen readers.', type: 'boolean', default: false, required: false },
            { property: 'valuePosition', description: 'Where the value is written. A pie has no inside, so it stands beside it.', type: "'none' | 'inside' | 'side'", default: "'inside'", required: false },
            { property: 'format', description: 'How it is written: 64 %, 7.5, 7.5 / 10, or your own function.', type: "'percent' | 'value' | 'fraction' | (value, max) => string", default: "'percent'", required: false },
            { property: 'decimals', description: 'Decimals of the value.', type: 'number', default: 0, required: false },
            { property: 'suffix', description: 'Unit after a value or fraction.', type: 'string', default: '', required: false },
            { property: 'limits', description: '0 and max at the ends of a semi or open ring.', type: 'boolean', default: false, required: false },
            { property: 'legend', description: 'Labels and values of the parts or rings under the ring.', type: 'boolean', default: false, required: false },
            { property: 'segments', description: 'Zones of the scale: { to, color, label? } in growing order, in the units of value. A zone ends before its to. color is a theme colour, or auto (also when left out): spread from green to red in their order, with scaleReverse from red to green. The number takes the colour of its zone.', type: 'ProgressSegment[]', default: '[]', required: false },
            { property: 'segmentsAs', description: 'Zones in the fill, the whole fill in the colour of its zone, or none: it keeps color (also with gradient).', type: "'fill' | 'whole' | 'none'", default: "'fill'", required: false },
            { property: 'inner', description: 'All zones on a thin ring inside, with any segmentsAs or scale. Not in a pie.', type: 'boolean', default: false, required: false },
            { property: 'zoneName', description: 'Label of the zone the value is in, under the number; big when there is no number.', type: 'boolean', default: false, required: false },
            { property: 'badges', description: 'Labels of all zones around the ring: an outline until the value gets there, the current one with a halo, the range in a tooltip. Short ones are best; in a ring under 7rem (slim 5.5rem) they are dots.', type: 'boolean', default: false, required: false },
            { property: 'badgeGap', description: 'Between the ring and the badges, in percent of the width. Less than 0: over the ring.', type: 'number', default: 0, required: false },
            { property: 'shape', description: 'A whole ring, a half, three quarters, or a pie.', type: "'circle' | 'semi' | 'open' | 'pie'", default: "'circle'", required: false },
            { property: 'color', description: 'The fill.', type: "'primary' | 'secondary' | 'confirm' | 'warning' | 'error'", default: "'primary'", required: false },
            { property: 'scale', description: 'The fill goes from green to red along the ring, like in InputsRating. For one value, not parts or rings; it goes before segmentsAs fill and whole.', type: 'boolean', default: false, required: false },
            { property: 'scaleReverse', description: 'With scale and automatic colours: from red to green, when more is better.', type: 'boolean', default: false, required: false },
            { property: 'scaleWhole', description: 'With scale: the whole fill takes the colour of the value.', type: 'boolean', default: false, required: false },
            { property: 'gradient', description: 'The fill goes from pale to its colour; with the name of a colour from that one. auto: smoothly through the colours of the segments or parts, whatever segmentsAs is.', type: "boolean | ProgressColor | 'auto'", default: false, required: false },
            { property: 'steps', description: 'The ring in so many equal pieces. 0: whole.', type: 'number', default: 0, required: false },
            { property: 'thickness', description: 'Of the ring, in percent of the width. Several rings get thinner when they need to.', type: 'number', default: 10, required: false },
            { property: 'size', description: 'Width (CSS). Default 8rem.', type: 'string', default: '', required: false },
            { property: 'fill', description: 'As big as fits the parent, which needs a height.', type: 'boolean', default: false, required: false },
            { property: 'slim', description: 'Smaller text, numbers and badges; the ring keeps its size (size) and thickness.', type: 'boolean', default: false, required: false },
            { property: 'animated', description: 'Moves to the value.', type: 'boolean', default: true, required: false },
        ];

        const documentedSlots = [
            { name: 'default', description: 'Replaces the number; gets value, the one shown now while it moves.' },
            { name: 'caption', description: 'Under the number; in an open ring in its gap.' },
        ];

        const pageSections = [
            { id: 'overview', title: 'Overview' },
            { id: 'basic-usage', title: 'Basic Usage' },
            { id: 'grades', title: 'Grades and Zones' },
            { id: 'shapes', title: 'Shapes' },
            { id: 'more-values', title: 'Parts, Rings, Steps' },
            { id: 'size', title: 'Size' },
            { id: 'live-example', title: 'Live Example' },
            { id: 'slots', title: 'Slots' },
            { id: 'props', title: 'Props' },
        ];

    // #endregion
</script>

<template>
    <div class="flex gap-4">
        <DocsArticle title="DataProgressCircle">
            <template #header>
                <b>DataProgressCircle</b> shows a value as a ring with the number in the middle: how far something is, a result with its
                grade, or several values at once.
            </template>

            <DocsArticleSection id="basic-usage" title="Basic Usage">
                <template #description>
                    Give <b>value</b> and, when it is not 100, <b>max</b>. Formats, targets and steps work like in <b>DataProgressBar</b>.
                </template>
                <DocsCodeExample eyebrow="Example" title="Basic usage" language="vue">{{ code }}</DocsCodeExample>
                <DataProgressCircle :value="72" label="Storage"/>
            </DocsArticleSection>

            <DocsArticleSection id="grades" title="Grades and Zones">
                <template #description>
                    <b>segments</b> are zones of the scale with a colour and a name. They colour the fill, and <b>inner</b> shows all of them on a
                    thin ring inside. With <b>badges</b>, <b>gradient</b> and <b>zone-name</b> a result looks like the one at the end of a game.
                </template>
                <DocsCodeExample eyebrow="Example" title="Grades" language="vue">{{ gradesCode }}</DocsCodeExample>
                <div class="flex flex-wrap items-center gap-8">
                    <DataProgressCircle :value="result" :segments="RANKS" segments-as="none" color="confirm" gradient="primary" inner badges zone-name value-position="none" size="16rem" label="Rank" hide-label/>
                    <DataProgressCircle :value="result" :decimals="1" :segments="RANKS" segments-as="whole" inner zone-name size="12rem" label="Number and rank"/>
                    <DataProgressCircle :value="result" :segments="RANKS" label="fill"/>
                    <DataProgressCircle :value="result" :segments="RANKS" inner label="fill, inner"/>
                    <DataProgressCircle :value="result" :segments="RANKS" segments-as="whole" label="whole"/>
                    <DataProgressCircle :value="result" scale-reverse :segments="[{ to: 50 }, { to: 75 }, { to: 90 }, { to: 100 }]" inner label="auto colours"/>
                    <DataProgressCircle :value="result" :segments="RANKS" gradient="auto" inner label="auto gradient"/>
                    <DataProgressCircle :value="result" scale label="scale"/>
                    <DataProgressCircle :value="result" scale scale-reverse label="scale-reverse"/>
                    <DataProgressCircle :value="result" scale scale-reverse scale-whole label="scale-whole"/>
                    <DataProgressCircle :value="result" scale scale-reverse :steps="12" shape="open" label="in steps"/>
                </div>
                <ButtonsButton slim outline text-class="gap-1.5" class="self-start" @click="roll">
                    <Icon name="tabler:refresh" class="text-base" aria-hidden="true"/>Another result
                </ButtonsButton>
            </DocsArticleSection>

            <DocsArticleSection id="shapes" title="Shapes">
                <template #description>
                    A half circle and an open one need less height and can show their <b>limits</b>. A pie is good beside text.
                </template>
                <DocsCodeExample eyebrow="Example" title="Shapes" language="vue">{{ shapesCode }}</DocsCodeExample>
                <div class="flex flex-wrap items-end gap-8">
                    <DataProgressCircle :value="64" label="circle"/>
                    <DataProgressCircle :value="64" shape="semi" limits label="semi"/>
                    <DataProgressCircle :value="64" shape="open" limits label="open"/>
                    <DataProgressCircle :value="87" :max="130" shape="open" format="value" label="caption"><template #caption>km/h</template></DataProgressCircle>
                    <DataProgressCircle :value="64" shape="pie" label="pie"/>
                    <DataProgressCircle :value="64" shape="pie" size="1.5rem" label="small pie"/>
                </div>
            </DocsArticleSection>

            <DocsArticleSection id="more-values" title="Parts, Rings, Steps">
                <DocsCodeExample eyebrow="Example" title="More values, steps, targets, work without an end" language="vue">{{ manyCode }}</DocsCodeExample>
                <div class="flex flex-wrap items-start gap-8">
                    <DataProgressCircle :parts="ANSWERS" legend format="value" label="parts"/>
                    <DataProgressCircle :parts="ANSWERS" gradient="auto" legend format="value" label="parts, gradient"/>
                    <DataProgressCircle :rings="SUBJECTS" legend label="rings"/>
                    <DataProgressCircle :value="3" :max="8" :steps="8" format="fraction" label="steps"/>
                    <DataProgressCircle :value="64" :targets="[{ value: 50, label: 'To pass' }]" label="target"/>
                    <DataProgressCircle label="Connecting"/>
                </div>
            </DocsArticleSection>

            <DocsArticleSection id="size" title="Size">
                <template #description>
                    Your own <b>size</b>, or <b>fill</b>: as big as fits the parent. Text in the ring grows with it, <b>slim</b> makes the text and badges smaller.
                </template>
                <DocsCodeExample eyebrow="Example" title="As big as fits" language="vue">{{ fillCode }}</DocsCodeExample>
                <div class="flex flex-wrap items-center gap-8">
                    <DataProgressCircle :value="72" slim label="slim"/>
                    <DataProgressCircle :value="72" size="5rem" slim :segments="RANKS" badges zone-name value-position="none" label="5rem"/>
                    <DataProgressCircle :value="72" slim :segments="RANKS" badges zone-name value-position="none" label="slim, badges"/>
                    <DataProgressCircle :value="72" :segments="RANKS" badges zone-name value-position="none" label="badges"/>
                    <DataProgressCircle :value="72" label="normal"/>
                    <div class="grow h-48 rounded-lg bg-UI-bg-dark/5 dark:bg-UI-bg-light/5"><DataProgressCircle fill :value="72" label="fill"/></div>
                </div>
            </DocsArticleSection>

            <DocsArticleSection id="live-example" title="Live Example">
                <div class="grid grid-cols-1 @3xl/article:grid-cols-2 gap-4">
                    <DocsPanel icon="tabler:adjustments-horizontal" eyebrow="Playground" title="Controls" body-class="p-4">
                        <div class="flex flex-col gap-3">
                            <section class="grid grid-cols-2 items-end gap-2">
                                <h3 class="col-span-2 text-2xs uppercase tracking-ultrawide font-semibold opacity-60">Value</h3>
                                <InputsNumber v-model="value" slim label="Value" name="circleValue" :min="0" :max="200" :increment="5" :disabled="unknown || content === 'parts' || content === 'rings'"/>
                                <InputsNumber v-model="max" slim label="Max" name="circleMax" :min="1" :max="200" :increment="10" :disabled="content === 'parts'"/>
                                <InputsCheckBox v-if="content !== 'parts' && content !== 'rings'" v-model="unknown" slim label="Value not known" name="circleUnknown"/>
                                <InputsCheckBox v-if="content !== 'rings'" v-model="withTarget" slim label="Target" name="circleTarget"/>
                            </section>
                            <TextLine slim/>
                            <section class="grid grid-cols-2 items-end gap-2">
                                <h3 class="col-span-2 text-2xs uppercase tracking-ultrawide font-semibold opacity-60">Shape and size</h3>
                                <InputsHelpersInputWrapper slim label="Shape" class="col-span-2">
                                    <template #input><ButtonsTabs v-model="shape" :tabs="tabsOf(['circle', 'semi', 'open', 'pie'])" slim/></template>
                                </InputsHelpersInputWrapper>
                                <InputsNumber v-model="size" slim label="Size (rem, 0: default)" name="circleSize" :min="0" :max="24"/>
                                <InputsNumber v-model="thickness" slim label="Thickness" name="circleThickness" :min="1" :max="40" :disabled="shape === 'pie'"/>
                                <InputsNumber v-model="steps" slim label="Steps (0: whole)" name="circleSteps" :min="0" :max="40"/>
                                <InputsCheckBox v-model="slim" slim inline-align label="Slim" name="circleSlim"/>
                            </section>
                            <TextLine slim/>
                            <section class="grid grid-cols-2 items-end gap-2">
                                <h3 class="col-span-2 text-2xs uppercase tracking-ultrawide font-semibold opacity-60">Colours</h3>
                                <InputsHelpersInputWrapper slim label="Shows" class="col-span-2">
                                    <template #input><ButtonsTabs v-model="content" :tabs="tabsOf(['color', 'scale', 'segments', 'parts', 'rings'])" slim/></template>
                                </InputsHelpersInputWrapper>
                                <div v-if="content === 'segments'" role="group" :aria-label="content" class="col-span-2 flex flex-col gap-2 p-2 rounded-lg bg-UI-bg-dark/5 dark:bg-UI-bg-light/5">
                                    <div v-for="(row, index) in segmentRows" :key="row.id" class="flex items-end gap-2">
                                        <InputsText v-model="row.label" slim :label="index ? '' : 'Label'" :name="`circleSegmentLabel${row.id}`" class="flex-1 min-w-0"/>
                                        <InputsNumber v-model="row.to" slim :label="index ? '' : 'To'" :name="`circleSegmentTo${row.id}`" :min="0" :max="1000" :increment="5" class="flex-1 min-w-0"/>
                                        <InputsDropdown v-model="row.color" slim :label="index ? '' : 'Color'" :name="`circleSegmentColor${row.id}`" :list="ITEM_COLORS" :show-items-amount="6" class="flex-1 min-w-0"/>
                                        <ButtonsButton icon slim outline color="error" aria-label="Remove the segment" v-tip="'Remove the segment'" @click="removeSegment(row.id)">
                                            <Icon name="tabler:x" class="text-base" aria-hidden="true"/>
                                        </ButtonsButton>
                                    </div>
                                    <ButtonsButton slim outline text-class="gap-1.5" class="self-start" @click="addSegment">
                                        <Icon name="tabler:plus" class="text-base" aria-hidden="true"/>Add a segment
                                    </ButtonsButton>
                                </div>
                                <div v-if="content === 'parts' || content === 'rings'" role="group" :aria-label="content" class="col-span-2 flex flex-col gap-2 p-2 rounded-lg bg-UI-bg-dark/5 dark:bg-UI-bg-light/5">
                                    <div v-for="(row, index) in partRows" :key="row.id" class="flex items-end gap-2">
                                        <InputsText v-model="row.label" slim :label="index ? '' : 'Label'" :name="`circlePartLabel${row.id}`" class="flex-1 min-w-0"/>
                                        <InputsNumber v-model="row.value" slim :label="index ? '' : 'Value'" :name="`circlePartValue${row.id}`" :min="0" :max="1000" class="flex-1 min-w-0"/>
                                        <InputsDropdown v-model="row.color" slim :label="index ? '' : 'Color'" :name="`circlePartColor${row.id}`" :list="ITEM_COLORS" :show-items-amount="6" class="flex-1 min-w-0"/>
                                        <ButtonsButton icon slim outline color="error" aria-label="Remove the row" v-tip="'Remove the row'" @click="removePart(row.id)">
                                            <Icon name="tabler:x" class="text-base" aria-hidden="true"/>
                                        </ButtonsButton>
                                    </div>
                                    <ButtonsButton slim outline text-class="gap-1.5" class="self-start" @click="addPart">
                                        <Icon name="tabler:plus" class="text-base" aria-hidden="true"/>Add a row
                                    </ButtonsButton>
                                </div>
                                <InputsHelpersInputWrapper v-if="content === 'segments'" slim label="Main ring" class="col-span-2">
                                    <template #input><ButtonsTabs v-model="segmentsAs" :tabs="tabsOf(['fill', 'whole', 'none'])" slim/></template>
                                </InputsHelpersInputWrapper>
                                <InputsHelpersInputWrapper v-if="hasOwnColor" slim label="Color" class="col-span-2">
                                    <template #input><ButtonsTabs v-model="color" :tabs="tabsOf(COLORS)" slim/></template>
                                </InputsHelpersInputWrapper>
                                <InputsCheckBox v-if="content === 'segments' && shape !== 'pie'" v-model="inner" slim label="Inner ring" name="circleInner"/>
                                <InputsCheckBox v-if="content === 'segments'" v-model="badges" slim label="Badges" name="circleBadges"/>
                                <InputsNumber v-if="content === 'segments' && badges" v-model="badgeGap" slim label="Badge distance" name="circleBadgeGap" :min="-10" :max="15" class="col-span-2"/>
                                <InputsCheckBox v-if="content === 'scale' || hasAuto" v-model="scaleReverse" slim label="Red to green" name="circleScaleReverse"/>
                                <InputsCheckBox v-if="content === 'scale'" v-model="scaleWhole" slim label="Whole fill in one colour" name="circleScaleWhole"/>
                                <InputsDropdown v-if="gradients.length" v-model="gradient" slim label="Gradient" name="circleGradient" :list="gradients" :show-items-amount="7" class="col-span-2"/>
                            </section>
                            <TextLine slim/>
                            <section class="grid grid-cols-2 items-end gap-2">
                                <h3 class="col-span-2 text-2xs uppercase tracking-ultrawide font-semibold opacity-60">Text</h3>
                                <InputsHelpersInputWrapper v-if="content !== 'rings'" slim label="Value position" class="col-span-2">
                                    <template #input><ButtonsTabs v-model="position" :tabs="tabsOf(['none', 'inside', 'side'])" slim/></template>
                                </InputsHelpersInputWrapper>
                                <InputsHelpersInputWrapper slim label="Format" class="col-span-2">
                                    <template #input><ButtonsTabs v-model="format" :tabs="tabsOf(['percent', 'value', 'fraction'])" slim/></template>
                                </InputsHelpersInputWrapper>
                                <InputsCheckBox v-if="content === 'segments' && shape !== 'pie'" v-model="zoneName" slim label="Zone name" name="circleZoneName"/>
                                <InputsCheckBox v-if="(shape === 'semi' || shape === 'open') && content !== 'rings'" v-model="limits" slim label="Limits at the ends" name="circleLimits"/>
                            </section>
                        </div>
                    </DocsPanel>

                    <DocsPanel icon="tabler:test-pipe" eyebrow="Preview" title="Rendered Component" body-class="flex-center grow p-4">
                        <DataProgressCircle label="Example" :value="unknown ? null : value" :max="content === 'parts' ? undefined : max" :shape="shape" :value-position="position" :format="format"
                            :color="color" :gradient="gradient === 'none' ? false : gradient === 'pale' ? true : gradient" :scale="content === 'scale'" :scale-reverse="scaleReverse" :scale-whole="scaleWhole" :segments="content === 'segments' ? segments : []" :segments-as="segmentsAs" :inner="inner" :zone-name="zoneName" :badges="badges"
                            :badge-gap="badgeGap"
                            :parts="content === 'parts' ? parts : []" :rings="content === 'rings' ? parts : []" legend :steps="steps" :thickness="thickness" :size="size ? `${size}rem` : ''" :slim="slim"
                            :targets="withTarget ? [{ value: content === 'parts' ? 10 : 50, label: 'Target' }] : []" :limits="limits"/>
                    </DocsPanel>
                </div>
            </DocsArticleSection>

            <DocsArticleSection id="slots" title="Slots">
                <DocsSlotsTable :rows="documentedSlots"/>
            </DocsArticleSection>

            <DocsArticleSection id="props" title="Props">
                <DocsPropsTable :rows="documentedProps"/>
            </DocsArticleSection>
        </DocsArticle>

        <DocsOnThisPage :sections="pageSections"/>
    </div>
</template>
