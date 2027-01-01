<script setup lang="ts">
    import * as Yup from 'yup';

    const exampleValue = ref<string | null>('2026-12-31');
    const momentExample = ref<number | null>(new Date(2026, 11, 31, 14, 30).getTime());
    const value = ref<string | number | null>(null);
    const time = ref(false);
    const min = ref<string | null>(null);
    const max = ref<string | null>(null);
    const weekStart = ref<number | null>(null);
    const clearable = ref(true);
    const slim = ref(false);
    const label = ref('Date');
    const description = ref('Type a date or pick it in the calendar');
    const hint = ref('');
    const placeholder = ref('');
    const icon = ref('');
    const required = ref(false);
    const errorAbsolute = ref(false);
    const hintAbsolute = ref(false);
    const messagesAbsolute = ref(false);
    const errorPosition = ref<ErrorPosition>('right');
    const disabled = ref(false);
    const readonly = ref(false);

    const WEEK_START_OPTIONS = [
        { label: 'By language', value: null },
        { label: 'Monday', value: 1 },
        { label: 'Saturday', value: 6 },
        { label: 'Sunday', value: 0 },
    ];

    const schema = Yup.object({
        docsDateValue: Yup.mixed().nullable().required('Date is required'),
    });

    // the value is a string without time and a number with it, so it starts over
    watch(time, () => { value.value = null; });

    const documentedProps = [
        {
            property: 'v-model / modelValue',
            description: 'Date as a \'YYYY-MM-DD\' string, null when empty. It has no time or time zone, so the day never shifts. With time: a timestamp in milliseconds.',
            type: ['string', 'number', 'null'],
            default: null,
            required: false,
        },
        {
            property: 'disabled',
            description: 'Disables input interaction.',
            type: 'boolean',
            default: false,
            required: false,
        },
        {
            property: 'readonly',
            description: 'Read-only mode with no editing.',
            type: 'boolean',
            default: false,
            required: false,
        },
        {
            property: 'required',
            description: 'Marks the field as required.',
            type: 'boolean',
            default: false,
            required: false,
        },
        {
            property: 'name',
            description: 'Input name/id used for form registration and validation. Without it a unique id is generated (and a dev warning is logged); pass one for a stable form field.',
            type: 'string',
            default: '',
            required: false,
        },
        {
            property: 'label',
            description: 'Label displayed above the input.',
            type: 'string',
            default: '',
            required: false,
        },
        {
            property: 'description',
            description: 'Helper text displayed under the label.',
            type: 'string',
            default: '',
            required: false,
        },
        {
            property: 'hint',
            description: 'Helper text under the input, on the same line as the error message (opposite side). Custom content: #below slot.',
            type: 'string',
            default: '',
            required: false,
        },
        { 
            property: 'placeholder',  
            description: 'Placeholder text shown when empty. Without it the date format of the language is shown (dd. mm. yyyy.).',         
            type: 'string', 
            default: '',
            required: false, 
        },
        {
            property: 'errorAbsolute',
            description: 'Changes the validation error message positioning.',
            type: 'boolean',
            default: false,
            required: false,
        },
        {
            property: 'hintAbsolute',
            description: 'Hint overlays below the field (fades) instead of pushing the layout.',
            type: 'boolean',
            default: false,
            required: false,
        },
        {
            property: 'messagesAbsolute',
            description: 'Hint and error both overlay below the field (same as hintAbsolute + errorAbsolute).',
            type: 'boolean',
            default: false,
            required: false,
        },
        {
            property: 'errorPosition',
            description: 'Position of the error message relative to the input (left or right).',
            type: '"left" | "right"',
            default: '"right"',
            required: false,
        },
        {
            property: 'errorStyle',
            description: 'Optional style override for error message container.',
            type: 'string',
            default: '',
            required: false,
        },
        {
            property: 'icon',
            description: 'Optional Iconify icon displayed inside the input.',
            type: 'string',
            default: '',
            required: false,
        },
        {
            property: 'slim',
            description: 'Enables the compact input style.',
            type: 'boolean',
            default: false,
            required: false,
        },
        {
            property: 'time',
            description: 'Picks a time too: after the date in the field and under the calendar. The value is then a timestamp (ms), shown in the time zone of the user.',
            type: 'boolean',
            default: false,
            required: false,
        },
        {
            property: 'min',
            description: 'Earliest allowed date (\'YYYY-MM-DD\'), or an exact moment (timestamp). Earlier days cannot be picked, an earlier typed date becomes this one.',
            type: ['string', 'number'],
            default: null,
            required: false,
        },
        {
            property: 'max',
            description: 'Latest allowed date (\'YYYY-MM-DD\', with time until the end of that day), or an exact moment (timestamp). Later days cannot be picked, a later typed date becomes this one.',
            type: ['string', 'number'],
            default: null,
            required: false,
        },
        {
            property: 'weekStart',
            description: 'First day of the week, 0 = Sunday to 6 = Saturday. Without it the language decides.',
            type: 'number',
            default: null,
            required: false,
        },
        {
            property: 'clearable',
            description: 'Shows a Clear button in the calendar. The field can always be emptied by deleting its text.',
            type: 'boolean',
            default: false,
            required: false,
        },
    ];

    const basicExample =
`<InputsDate
    v-model="date"
    name="date"
    label="Date"
/>`;

    const timeExample =
`<InputsDate
    v-model="startsAt"
    name="startsAt"
    label="Starts at"
    time
/>`;

    const validationExampleValue = ref<string | null>(null);

    const validationExampleSchema = Yup.object({
        startDate: Yup.string().nullable().required('Date is required.')
            .test('not-weekend', 'Pick a working day.', (date) => !date || ![0, 6].includes(isoWeekday(date))),
    });

    // Shows the submitted value
    const validationExampleOnSubmit = () => {
        pushPopup({ type: 'success', message: `Submitted: [${validationExampleValue.value}]` });
    };

    const validationExample =
`<script setup lang="ts">
    import * as Yup from 'yup';

    const startDate = ref<string | null>(null);

    const schema = Yup.object({
        startDate: Yup.string().nullable().required('Date is required.')
            .test('not-weekend', 'Pick a working day.', (date) => !date || ![0, 6].includes(isoWeekday(date))),
    });

    const onSubmit = () => { /* startDate.value is 'YYYY-MM-DD' */ };
<\/script>
<template>
    <Form :validation-schema="schema" @submit="onSubmit">
        <InputsDate v-model="startDate" name="startDate" label="Start date"/>
        <ButtonsButton class="mt-3" slim type="submit">Submit</ButtonsButton>
    </Form>
</template>
`;

    const documentedKeys = [
        { keys: '⇑ / ⇓', action: 'Open the calendar' },
        { keys: 'Arrows', action: 'Move by a day or a week (by a month or year in those views)' },
        { keys: 'PageUp / PageDown', action: 'Previous / next month, with Shift a year' },
        { keys: 'Arrows (time)', action: 'In the hours and minutes: change the time' },
        { keys: 'Home / End', action: 'First / last day of the week' },
        { keys: 'Enter', action: 'Pick the marked day (with time: then the hour and the minutes), or apply the typed text' },
        { keys: 'Escape', action: 'Close the calendar' },
    ];

    const documentedSlots = [
        { name: 'label', description: 'Custom content rendered after the label text.' },
        { name: 'description', description: 'Custom content rendered after the description text. Also renders the description on its own.' },
        { name: 'below', description: 'Custom hint content under the input, on the same line as the error message.' },
    ];

    const documentedMethods = [
        { method: 'update(value)', description: 'Sets the date, keeps it within min/max and emits v-model. A value that is not a date is ignored; null clears the input.', parameters: [{ name: 'value', type: 'string | number | null', description: 'New date (YYYY-MM-DD; with time a timestamp), or null to clear.', required: true, default: '' }], returns: 'void' },
        { method: 'open()', description: 'Opens the calendar. It closes when the input loses focus, so call focus() first.', parameters: [], returns: 'void' },
        { method: 'close()', description: 'Closes the calendar.', parameters: [], returns: 'void' },
        { method: 'focus()', description: 'Focuses the input.', parameters: [], returns: 'void' },
    ];

    const pageSections = [
        { id: 'basic-usage', title: 'Basic Usage' },
        { id: 'date-and-time', title: 'Date & Time' },
        { id: 'live-example', title: 'Live Example' },
        { id: 'keyboard', title: 'Typing & Keyboard' },
        { id: 'validation', title: 'Validation' },
        { id: 'slots', title: 'Slots' },
        { id: 'methods', title: 'Methods' },
        { id: 'props', title: 'Props' },
    ];
</script>

<template>
    <div class="flex gap-4">
        <DocsArticle title="InputsDate">

            <template #header>
                <b>InputsDate</b> is a date field with a calendar. The date can be typed in the format of the app's
                language or picked by day, month and year; the value is a <b>YYYY-MM-DD</b> string, or a timestamp with <b>time</b>.
            </template>

            <!-- BASIC USAGE -->
            <DocsArticleSection id="basic-usage" title="Basic Usage">
                <template #description>
                    Bind the component with <b>v-model</b> and provide a unique <b>name</b>. An empty field is <b>null</b>.
                </template>

                <DocsCodeExample eyebrow="Example" title="Basic Template" description="A date field with a label.">
                    {{ basicExample }}
                </DocsCodeExample>

                <InputsDate v-model="exampleValue" name="basicDate" label="Date"/>
            </DocsArticleSection>

            <!-- DATE & TIME -->
            <DocsArticleSection id="date-and-time" title="Date & Time">
                <template #description>
                    With <b>time</b> the value is a timestamp in milliseconds. The time can be typed after the date
                    (<b>31.12.2026 14:30</b>, <b>2:30 PM</b>) or set under the calendar: with the buttons or the mouse wheel,
                    or by clicking a number to see all hours and minutes. A date without a time gets the current time.
                </template>

                <DocsCodeExample eyebrow="Example" title="Date and Time" description="A moment, for example the start of an exam.">
                    {{ timeExample }}
                </DocsCodeExample>

                <InputsDate v-model="momentExample" name="momentDate" label="Starts at" time/>
            </DocsArticleSection>

            <!-- LIVE EXAMPLE -->
            <DocsArticleSection id="live-example" title="Live Example">
                <template #description>
                    Change the limits, states and texts, and try the result. Days outside <b>min</b> and <b>max</b> cannot be picked.
                </template>

                <div class="grid gap-4 grid-cols-1 @3xl/article:grid-cols-2">
                    <DocsPanel icon="tabler:adjustments-horizontal" eyebrow="Playground" title="Controls" body-class="p-4">
                        <div class="grid gap-2 grid-cols-2">
                            <InputsDate slim clearable label="Min" v-model="min" name="dateMin"/>
                            <InputsDate slim clearable label="Max" v-model="max" name="dateMax"/>
                            <InputsDropdown slim label="Week Start" v-model="weekStart" name="dateWeekStart"
                                :list="WEEK_START_OPTIONS" label-name="label" emit-name="value" :show-items-amount="4"/>
                            <InputsText slim label="Icon" v-model="icon" name="dateIcon"/>
                            <InputsText slim label="Label" v-model="label" name="dateLabel"/>
                            <InputsText slim label="Description" v-model="description" name="dateDescription"/>
                            <InputsText slim label="Hint" v-model="hint" name="dateHint"/>
                            <InputsText slim label="Placeholder" v-model="placeholder" name="datePlaceholder"/>

                            <InputsCheckBox slim v-model="time" label="Time" name="dateTime"/>
                            <InputsCheckBox slim v-model="required" label="Required" name="dateRequired"/>
                            <InputsCheckBox slim v-model="disabled" label="Disabled" name="dateDisabled"/>
                            <InputsCheckBox slim v-model="readonly" label="Readonly" name="dateReadonly"/>
                            <InputsCheckBox slim v-model="slim" label="Slim" name="dateSlim"/>
                            <InputsCheckBox slim v-model="clearable" label="Clearable" name="dateClearable"/>
                            <InputsCheckBox slim v-model="errorAbsolute" label="Error Absolute" name="dateErrorAbsolute"/>
                            <InputsCheckBox slim v-model="hintAbsolute" label="Hint Absolute" name="dateHintAbsolute"/>
                            <InputsCheckBox slim v-model="messagesAbsolute" label="Messages Absolute" name="dateMessagesAbsolute"/>

                            <InputsHelpersInputWrapper slim label="Error Position">
                                <template #input>
                                    <ButtonsTabs v-model="errorPosition" :tabs="[{label: 'Left', value: 'left'}, {label: 'Right', value: 'right'}]" slim/>
                                </template>
                            </InputsHelpersInputWrapper>
                        </div>
                    </DocsPanel>

                    <DocsPanel icon="tabler:test-pipe" eyebrow="Preview" title="Rendered Component" body-class="p-4">
                        <Form :validation-schema="schema">
                            <InputsDate
                                v-model="value"
                                name="docsDateValue"
                                :time="time"
                                :label="label"
                                :description="description"
                                :hint="hint"
                                :placeholder="placeholder"
                                :icon="icon"
                                :min="min ?? undefined"
                                :max="max ?? undefined"
                                :week-start="weekStart ?? undefined"
                                :clearable="clearable"
                                :slim="slim"
                                :required="required"
                                :disabled="disabled"
                                :readonly="readonly"
                                :error-absolute="errorAbsolute"
                                :hint-absolute="hintAbsolute"
                                :messages-absolute="messagesAbsolute"
                                :error-position="errorPosition"
                            />
                            <p class="mt-3 text-xs opacity-60">Value: {{ value ?? 'null' }}</p>
                            <ButtonsButton slim class="mt-2" type="submit">Submit</ButtonsButton>
                        </Form>
                    </DocsPanel>
                </div>
            </DocsArticleSection>

            <!-- TYPING & KEYBOARD -->
            <DocsArticleSection id="keyboard" title="Typing & Keyboard">
                <template #description>
                    Any separators work (<b>31.12.2026</b>, <b>31/12/26</b>), as do none (<b>31122026</b>) and <b>2026-12-31</b>.
                    The order of day and month follows the language. The text is applied on <b>Enter</b> or when the field
                    loses focus: a date outside the limits becomes the nearest allowed one, and text that is not a date goes
                    back to the last value.
                </template>

                <DocsPanel icon="tabler:keyboard" eyebrow="Keyboard" title="Keys" body-class="p-4">
                    <dl class="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
                        <template v-for="row in documentedKeys" :key="row.keys">
                            <dt class="font-semibold whitespace-nowrap">{{ row.keys }}</dt>
                            <dd class="opacity-70">{{ row.action }}</dd>
                        </template>
                    </dl>
                </DocsPanel>
            </DocsArticleSection>

            <!-- VALIDATION -->
            <DocsArticleSection id="validation" title="Validation">
                <template #description>
                    Validate the value as a string with
                    <a class="text-link" href="https://github.com/jquense/yup" target="_blank">Yup</a>.
                    ISO dates sort as text, so two of them can be compared with <b>&lt;</b> and <b>&gt;</b>.
                </template>

                <DocsCodeExample title="Validation Example" eyebrow="Example" description="A required date that must be a working day.">
                    {{ validationExample }}
                </DocsCodeExample>

                <Form :validation-schema="validationExampleSchema" @submit="validationExampleOnSubmit">
                    <InputsDate v-model="validationExampleValue" name="startDate" label="Start date"/>
                    <ButtonsButton class="mt-3" slim type="submit">Submit</ButtonsButton>
                </Form>
            </DocsArticleSection>

            <!-- SLOTS -->
            <DocsArticleSection id="slots" title="Slots">
                <template #description> Use slots to render custom label, description and hint content. </template>
                <DocsSlotsTable :rows="documentedSlots"/>
            </DocsArticleSection>

            <!-- METHODS -->
            <DocsArticleSection id="methods" title="Methods">
                <template #description> Call these methods through a component ref. </template>
                <DocsMethodsTable :rows="documentedMethods"/>
            </DocsArticleSection>

            <!-- PROPS -->
            <DocsArticleSection id="props" title="Props">
                <template #description> Pass a <b>name</b> for a stable form field. </template>
                <DocsPropsTable :rows="documentedProps"/>
            </DocsArticleSection>

        </DocsArticle>

        <DocsOnThisPage :sections="pageSections"/>
    </div>
</template>
