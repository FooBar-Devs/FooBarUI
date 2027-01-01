<script setup lang="ts">
    import * as Yup from 'yup';

    // options as tabs
    const tabsOf = (values: readonly string[]) => values.map((value) => ({ value, label: value }));
    const NAMES = ['Terrible', 'Bad', 'Fine', 'Good', 'Excellent'];

    // #region EXAMPLES

        const stars = ref<number | null>(3.5);
        const hearts = ref<number | null>(4);
        const bars = ref<number | null>(2.5);
        const line = ref<number | null>(6);
        const numbers = ref<number | null>(7);
        const faces = ref<number | null>(4);

        const whole = ref<number | null>(2);
        const named = ref<number | null>(4);

    // #endregion

    // #region VALIDATION

        const service = ref<number | null>(null);
        const schema = Yup.object({
            service: Yup.number().nullable().required('Rate the service.').min(2, 'At least 2, please.'),
        });
        const sent = ref('');
        const onSubmit = (values: Record<string, unknown>) => { sent.value = JSON.stringify(values); };
        const onInvalidSubmit = () => { sent.value = ''; };

    // #endregion

    // #region LIVE EXAMPLE

        const value = ref<number | null>(3);
        const variant = ref<'stars' | 'hearts' | 'bars' | 'line' | 'numbers' | 'faces'>('stars');
        const color = ref<'primary' | 'secondary' | 'confirm' | 'warning' | 'error'>('warning');
        const scale = ref<'off' | 'green to red' | 'red to green'>('off');
        const max = ref(5);
        const step = ref(0.5);
        const scaleWhole = ref(false);
        const names = ref(false);
        const clearable = ref(true);
        const hideValue = ref(false);
        const slim = ref(false);
        const required = ref(false);
        const readonly = ref(false);
        const disabled = ref(false);

        // The same look for the input and its display
        const look = computed(() => ({
            variant: variant.value === 'hearts' ? 'stars' as const : variant.value,
            icon: variant.value === 'hearts' ? 'tabler:heart' : '',
            iconFilled: variant.value === 'hearts' ? 'tabler:heart-filled' : '',
            color: color.value,
            scale: scale.value !== 'off',
            scaleReverse: scale.value === 'red to green',
            scaleWhole: scaleWhole.value,
            labels: names.value ? NAMES : [],
            max: max.value,
            step: step.value,
        }));

    // #endregion

    // #region CODE

        const code = `<InputsRating v-model="rating" name="rating" label="Rating" clearable/>`;

        const looksCode = `<InputsRating v-model="a" name="a" label="Stars"/>
<InputsRating v-model="b" name="b" label="Another icon" icon="tabler:heart" icon-filled="tabler:heart-filled" color="error"/>
<InputsRating v-model="c" name="c" label="Bars" variant="bars"/>
<InputsRating v-model="d" name="d" label="Line" variant="line" :max="10" color="primary"/>
<InputsRating v-model="e" name="e" label="Numbers" variant="numbers" :max="10" color="primary"/>
<InputsRating v-model="f" name="f" label="Faces" variant="faces"/>`;

        const colorsCode = `<!-- less is better: green to red -->
<InputsRating v-model="level" name="level" variant="bars" scale/>

<!-- more is better: red to green -->
<InputsRating v-model="level" name="level" variant="bars" scale scale-reverse/>

<!-- everything filled in the colour of the value -->
<InputsRating v-model="level" name="level" scale scale-reverse scale-whole/>

<!-- names instead of "4 of 5" -->
<InputsRating v-model="level" name="level" :step="1" :labels="['Terrible', 'Bad', 'Fine', 'Good', 'Excellent']"/>`;

        const displayCode = `<InputsRating display :model-value="4.3" :count="128"/>
<InputsRating display :model-value="2.5" variant="bars" scale/>
<InputsRating display :model-value="4" variant="faces" scale scale-reverse/>`;

        const validationCode = `<script setup lang="ts">
    import * as Yup from 'yup';

    const service = ref<number | null>(null);
    const schema = Yup.object({
        service: Yup.number().nullable().required('Rate the service.').min(2, 'At least 2, please.'),
    });
<\/script>

<template>
    <Form :validation-schema="schema" @submit="onSubmit">
        <InputsRating v-model="service" name="service" label="Service" required clearable hint="Half stars count too."/>
        <ButtonsButton slim type="submit">Submit</ButtonsButton>
    </Form>
</template>`;

    // #endregion

    // #region API TABLES

        const documentedProps = [
            { property: 'v-model / modelValue', description: 'The value; null is no value.', type: 'number | null', default: null, required: false },
            { property: 'name', description: 'Field name and id, for the form and validation. Without it a unique one is generated (and a dev warning is logged). Not needed with display.', type: 'string', default: '', required: false },
            { property: 'max', description: 'The top of the scale. It may be decimal: 6.25 gives seven items, the last a quarter wide (numbers and faces are rounded down).', type: 'number', default: 5, required: false },
            { property: 'step', description: 'The steps of the value: 0.5 for halves, 1 for whole items. Numbers and faces are always whole.', type: 'number', default: 0.5, required: false },
            { property: 'clearable', description: 'The value can be taken off: with the x before the scale, a click on the chosen value, Delete or Backspace.', type: 'boolean', default: false, required: false },
            { property: 'variant', description: 'The look: stars (or your icon), bars that grow, one divided line, numbered boxes, or faces from sad to happy (best with up to five).', type: "'stars' | 'bars' | 'line' | 'numbers' | 'faces'", default: "'stars'", required: false },
            { property: 'icon', description: 'With stars: another icon.', type: 'string', default: '', required: false },
            { property: 'iconFilled', description: 'With stars: the filled look of that icon. Without it the same icon is used in the fill colour.', type: 'string', default: '', required: false },
            { property: 'display', description: 'Small and read-only, for a list row. Not a form field. Numbers and faces show only the chosen one. Set it once, it is not meant to change later.', type: 'boolean', default: false, required: false },
            { property: 'color', description: 'The fill colour, without scale.', type: "'primary' | 'secondary' | 'confirm' | 'warning' | 'error'", default: "'warning'", required: false },
            { property: 'scale', description: 'The fill goes from green to red along the scale.', type: 'boolean', default: false, required: false },
            { property: 'scaleReverse', description: 'With scale: from red to green, when more is better.', type: 'boolean', default: false, required: false },
            { property: 'scaleWhole', description: 'With scale: everything filled takes the colour of the value.', type: 'boolean', default: false, required: false },
            { property: 'labels', description: 'Names of the values from the lowest to the highest, shown instead of "4 of 5". Any number of them is spread over the whole scale by max and step: five names on a scale of 10 cover two values each. As many as there are items name the items, as many as there are steps name each step.', type: 'string[]', default: '[]', required: false },
            { property: 'format', description: 'The text of a value; wins over labels.', type: '(value: number) => string', default: null, required: false },
            { property: 'noneLabel', description: 'The text of no value. Default: "No rating", translated.', type: 'string', default: '', required: false },
            { property: 'hideValue', description: 'No text beside the scale. Screen readers still get it.', type: 'boolean', default: false, required: false },
            { property: 'count', description: 'With display: how many ratings the average is from, shown as 4.3 (128).', type: 'number | null', default: null, required: false },
            { property: 'label', description: 'Label above the scale, and its accessible name.', type: 'string', default: '', required: false },
            { property: 'description', description: 'Helper text under the label.', type: 'string', default: '', required: false },
            { property: 'hint', description: 'Helper text under the scale, on the same line as the error.', type: 'string', default: '', required: false },
            { property: 'required', description: 'Shows the required mark (aria-required).', type: 'boolean', default: false, required: false },
            { property: 'disabled', description: 'Dimmed, and can\'t be focused or changed.', type: 'boolean', default: false, required: false },
            { property: 'readonly', description: 'Can be focused and read, but not changed.', type: 'boolean', default: false, required: false },
            { property: 'slim', description: 'Compact size.', type: 'boolean', default: false, required: false },
            { property: 'errorAbsolute', description: 'The error lies below instead of pushing the layout.', type: 'boolean', default: false, required: false },
            { property: 'hintAbsolute', description: 'The hint lies below instead of pushing the layout.', type: 'boolean', default: false, required: false },
            { property: 'messagesAbsolute', description: 'Both (hintAbsolute + errorAbsolute).', type: 'boolean', default: false, required: false },
            { property: 'errorPosition', description: 'Side of the error; the hint takes the other side.', type: "'left' | 'right'", default: "'right'", required: false },
            { property: 'errorStyle', description: 'Style of the error\'s container.', type: 'string', default: '', required: false },
        ];

        const documentedSlots = [
            { name: 'label', description: 'Content after the label text.' },
            { name: 'description', description: 'Content after the description text.' },
            { name: 'below', description: 'Content of the hint, under the scale.' },
        ];

        const documentedEvents = [
            { method: 'update:modelValue', description: 'A value was chosen or taken off.', parameters: [{ name: 'value', type: 'number | null', description: 'The new value.', required: true, default: '' }], returns: 'void' },
        ];

        const documentedMethods = [
            { method: 'update(value)', description: 'Sets the value in v-model and the form field.', parameters: [{ name: 'value', type: 'number | null', description: 'The value, or null.', required: true, default: '' }], returns: 'void' },
            { method: 'clear()', description: 'Takes the value off and focuses the scale.', parameters: [], returns: 'void' },
            { method: 'focus()', description: 'Focuses the scale.', parameters: [], returns: 'void' },
        ];

        const pageSections = [
            { id: 'overview', title: 'Overview' },
            { id: 'basic-usage', title: 'Basic Usage' },
            { id: 'looks', title: 'Looks' },
            { id: 'colors', title: 'Colours & Names' },
            { id: 'display', title: 'Display' },
            { id: 'validation', title: 'Validation' },
            { id: 'live-example', title: 'Live Example' },
            { id: 'slots', title: 'Slots' },
            { id: 'events', title: 'Events' },
            { id: 'methods', title: 'Methods' },
            { id: 'props', title: 'Props' },
        ];

    // #endregion
</script>

<template>
    <div class="flex gap-4">
        <DocsArticle title="InputsRating">
            <template #header>
                <b>InputsRating</b> is a value on a scale: stars or another icon, bars, a line, numbers or faces. The maximum may be a
                decimal, and the value moves in steps.
            </template>

            <DocsArticleSection id="basic-usage" title="Basic Usage">
                <template #description>
                    Bind a number or <b>null</b>. A click or a drag chooses and the pointer previews. With the keyboard, the arrow keys
                    move by a step, <b>Home</b> and <b>End</b> go to the ends, and <b>Delete</b> takes the value off when it is
                    <b>clearable</b>.
                </template>
                <DocsCodeExample eyebrow="Example" title="Basic usage" language="vue">{{ code }}</DocsCodeExample>
                <InputsRating v-model="stars" name="ratingBasic" label="Rating" clearable/>
            </DocsArticleSection>

            <DocsArticleSection id="looks" title="Looks">
                <template #description>
                    Choose with <b>variant</b>. Numbers and faces are always whole values; the others also take parts.
                </template>
                <div class="grid grid-cols-1 @xl/article:grid-cols-2 gap-4">
                    <InputsRating v-model="stars" name="ratingStars" label="Stars"/>
                    <InputsRating v-model="hearts" name="ratingHearts" label="Another icon" icon="tabler:heart" icon-filled="tabler:heart-filled" color="error"/>
                    <InputsRating v-model="bars" name="ratingBars" label="Bars" variant="bars"/>
                    <InputsRating v-model="line" name="ratingLine" label="Line" variant="line" :max="10" color="primary"/>
                    <InputsRating v-model="numbers" name="ratingNumbers" label="Numbers" variant="numbers" :max="10" color="primary" hide-value/>
                    <InputsRating v-model="faces" name="ratingFaces" label="Faces" variant="faces"/>
                </div>
                <DocsCodeExample eyebrow="Example" title="Looks" language="vue">{{ looksCode }}</DocsCodeExample>
            </DocsArticleSection>

            <DocsArticleSection id="colors" title="Colours & Names">
                <template #description>
                    <b>scale</b> colours along the scale, from green to red. Turn it with <b>scale-reverse</b> when more is better, and use
                    <b>scale-whole</b> for one colour that tells how good the value is. <b>labels</b> name the values, and spread over the scale whatever <b>max</b> and <b>step</b> are.
                </template>
                <div class="grid grid-cols-1 @xl/article:grid-cols-2 gap-4">
                    <InputsRating v-model="bars" name="ratingScale" label="Difficulty (green to red)" variant="bars" scale/>
                    <InputsRating v-model="bars" name="ratingReverse" label="Quality (red to green)" variant="bars" scale scale-reverse/>
                    <InputsRating v-model="whole" name="ratingWhole" label="One colour" scale scale-reverse scale-whole/>
                    <InputsRating v-model="named" name="ratingNamed" label="Names" variant="faces" scale scale-reverse :labels="NAMES"/>
                </div>
                <DocsCodeExample eyebrow="Example" title="Colours and names" language="vue">{{ colorsCode }}</DocsCodeExample>
            </DocsArticleSection>

            <DocsArticleSection id="display" title="Display">
                <template #description>
                    <b>display</b> is a small read-only mark for a list row. It is not a form field, so there can be many of them. With
                    <b>count</b> it shows an average and the number of ratings.
                </template>
                <DocsCodeExample eyebrow="Example" title="Display" language="vue">{{ displayCode }}</DocsCodeExample>
                <div class="flex flex-wrap items-center gap-6">
                    <InputsRating display :model-value="4.3" :count="128"/>
                    <InputsRating display :model-value="2.5" variant="bars" scale/>
                    <InputsRating display :model-value="3.5" variant="line" color="primary"/>
                    <InputsRating display :model-value="8" :max="10" variant="numbers" color="primary"/>
                    <InputsRating display :model-value="4" variant="faces" scale scale-reverse/>
                    <InputsRating display :model-value="null"/>
                </div>
            </DocsArticleSection>

            <DocsArticleSection id="validation" title="Validation">
                <template #description>
                    Like the other inputs it registers in the form by its <b>name</b>. No value is <b>null</b>, so make the schema
                    <b>nullable()</b> before <b>required()</b>.
                </template>
                <DocsCodeExample eyebrow="Example" title="In a form" language="vue">{{ validationCode }}</DocsCodeExample>
                <Form :validation-schema="schema" class="flex flex-col items-start gap-3" @submit="onSubmit" @invalid-submit="onInvalidSubmit">
                    <InputsRating v-model="service" name="service" label="Service" required clearable hint="Half stars count too." class="w-72"/>
                    <ButtonsButton slim type="submit">Submit</ButtonsButton>
                    <p v-if="sent" class="text-xs font-mono opacity-70">{{ sent }}</p>
                </Form>
            </DocsArticleSection>

            <DocsArticleSection id="live-example" title="Live Example">
                <div class="grid grid-cols-1 @3xl/article:grid-cols-2 gap-4">
                    <DocsPanel icon="tabler:adjustments-horizontal" eyebrow="Playground" title="Controls" body-class="p-4">
                        <div class="grid grid-cols-2 gap-2">
                            <InputsHelpersInputWrapper slim label="Look" class="col-span-2">
                                <template #input><ButtonsTabs v-model="variant" :tabs="tabsOf(['stars', 'hearts', 'bars', 'line', 'numbers', 'faces'])" slim/></template>
                            </InputsHelpersInputWrapper>
                            <InputsHelpersInputWrapper slim label="Color" class="col-span-2">
                                <template #input><ButtonsTabs v-model="color" :tabs="tabsOf(['primary', 'secondary', 'confirm', 'warning', 'error'])" slim/></template>
                            </InputsHelpersInputWrapper>
                            <InputsHelpersInputWrapper slim label="Scale" class="col-span-2">
                                <template #input><ButtonsTabs v-model="scale" :tabs="tabsOf(['off', 'green to red', 'red to green'])" slim/></template>
                            </InputsHelpersInputWrapper>
                            <InputsNumber v-model="max" slim label="Max" name="ratingMax" :min="1" :max="12" :increment="0.25"/>
                            <InputsNumber v-model="step" slim label="Step" name="ratingStep" :min="0.25" :max="1" :increment="0.25"/>
                            <InputsCheckBox v-model="scaleWhole" slim label="One colour (scale)" name="ratingScaleWhole" :disabled="scale === 'off'"/>
                            <InputsCheckBox v-model="names" slim label="Names" name="ratingNames"/>
                            <InputsCheckBox v-model="clearable" slim label="Clearable" name="ratingClearable"/>
                            <InputsCheckBox v-model="hideValue" slim label="Hide value" name="ratingHideValue"/>
                            <InputsCheckBox v-model="slim" slim label="Slim" name="ratingSlim"/>
                            <InputsCheckBox v-model="required" slim label="Required" name="ratingRequired"/>
                            <InputsCheckBox v-model="readonly" slim label="Readonly" name="ratingReadonly"/>
                            <InputsCheckBox v-model="disabled" slim label="Disabled" name="ratingDisabled"/>
                        </div>
                    </DocsPanel>

                    <DocsPanel icon="tabler:test-pipe" eyebrow="Preview" title="Rendered Component" body-class="flex-col-center gap-4 grow p-4">
                        <InputsRating v-model="value" v-bind="look" name="ratingPreview" label="Rating" :clearable="clearable" :hide-value="hideValue"
                            :slim="slim" :required="required" :readonly="readonly" :disabled="disabled" class="w-full max-w-80"/>
                        <div class="flex items-center gap-2 text-xs">
                            <span class="opacity-60">Display:</span>
                            <InputsRating display v-bind="look" :model-value="value" :count="12"/>
                        </div>
                        <p class="text-xs opacity-60 font-mono">value: {{ value ?? 'null' }}</p>
                    </DocsPanel>
                </div>
            </DocsArticleSection>

            <DocsArticleSection id="slots" title="Slots">
                <DocsSlotsTable :rows="documentedSlots"/>
            </DocsArticleSection>

            <DocsArticleSection id="events" title="Events">
                <DocsMethodsTable :rows="documentedEvents" title="Events"/>
            </DocsArticleSection>

            <DocsArticleSection id="methods" title="Methods">
                <DocsMethodsTable :rows="documentedMethods"/>
            </DocsArticleSection>

            <DocsArticleSection id="props" title="Props">
                <DocsPropsTable :rows="documentedProps"/>
            </DocsArticleSection>
        </DocsArticle>

        <DocsOnThisPage :sections="pageSections"/>
    </div>
</template>
