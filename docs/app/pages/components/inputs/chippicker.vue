<script setup lang="ts">
    import * as Yup from 'yup';

    // #region EXAMPLE DATA

        const TAGS: ChipOption[] = [
            { id: 'vue', label: 'Vue', icon: 'tabler:brand-vue', color: 'confirm', group: 'Frameworks', description: 'Reactive components' },
            { id: 'nuxt', label: 'Nuxt', icon: 'tabler:brand-nuxt', color: 'confirm', group: 'Frameworks', description: 'Pages, modules and builds' },
            { id: 'react', label: 'React', icon: 'tabler:brand-react', color: 'secondary', group: 'Frameworks' },
            { id: 'typescript', label: 'TypeScript', icon: 'tabler:brand-typescript', color: 'secondary', group: 'Languages' },
            { id: 'python', label: 'Python', icon: 'tabler:brand-python', color: 'warning', group: 'Languages' },
            { id: 'cobol', label: 'COBOL', color: 'neutral', group: 'Languages', description: 'Not taught any more', disabled: true },
            { id: 'tailwind', label: 'Tailwind', icon: 'tabler:brand-tailwind', color: 'primary', group: 'Styles' },
        ];
        const CITIES: ChipOption[] = ['Pula', 'Šibenik', 'Čakovec', 'Rijeka', 'Đakovo', 'Zadar', 'Split', 'Osijek', 'Varaždin', 'Karlovac', 'Sisak', 'Dubrovnik', 'Zagreb', 'Rovinj']
            .map((label) => ({ id: label.toLowerCase(), label, icon: 'tabler:map-pin' }));

        const basic = ref<ChipId[]>(['pula', 'zadar']);
        const tags = ref<ChipId[]>(['vue', 'typescript']);
        const created = ref<ChipId[]>(['urgent']);
        const limited = ref<ChipId[]>(['pula', 'rijeka', 'split']);
        const many = ref<ChipId[]>(CITIES.slice(0, 11).map(({ id }) => id));
        const button = ref<ChipId[]>(['rijeka']);

    // #endregion

    // #region SERVER

        // a saved list in which one thing was deleted meanwhile; every change is saved before it shows
        const saved = ref<ChipId[]>(['zadar', 'old']);
        const saving = ref(false);
        const DELETED: ChipOption[] = [{ id: 'old', label: 'Deleted city', missing: true }];
        const save = async (value: ChipId[]) => {
            saving.value = true;
            await wait(0.6);
            saved.value = value;
            saving.value = false;
        };

        // stands for a search on the server
        const found = ref<ChipOption[]>([]);
        const fetching = ref(false);
        const fetched = ref<ChipId[]>([]);
        let request = 0;
        const fetchCities = async (text: string) => {
            const own = ++request;
            fetching.value = true;
            await wait(0.6);
            if (own !== request) return; // a newer search is on its way
            found.value = text ? chipMatches(CITIES, text) : [];
            fetching.value = false;
        };

    // #endregion

    // #region VALIDATION

        const team = ref<ChipId[]>([]);
        const schema = Yup.object({ team: Yup.array().min(2, 'Choose at least two cities.') });
        const sent = ref('');
        const onSubmit = (values: Record<string, unknown>) => { sent.value = JSON.stringify(values); };

    // #endregion

    // #region LIVE EXAMPLE

        const value = ref<ChipId[]>(['vue', 'nuxt', 'python']);
        const color = ref<ChipColor>('primary');
        const plain = ref(false);
        const max = ref(-1);
        const maxShown = ref(0);
        const creatable = ref(true);
        const sortable = ref(true);
        const addButton = ref(false);
        const noAdd = ref(false);
        const slim = ref(false);
        const readonly = ref(false);
        const disabled = ref(false);
        const last = ref('');

        // without their own colours and icons the picker's are seen
        const options = computed(() => plain.value ? TAGS.map(({ id, label }) => ({ id, label })) : TAGS);

    // #endregion

    // #region CODE

        const code = `<script setup lang="ts">
    const cities = ref<ChipId[]>(['pula', 'zadar']);
    const options: ChipOption[] = [
        { id: 'pula', label: 'Pula' },
        { id: 'zadar', label: 'Zadar' },
        { id: 'sibenik', label: 'Šibenik' },
    ];
<\/script>

<template>
    <InputsChipPicker v-model="cities" name="cities" label="Cities" :options="options" icon="tabler:map-pin"/>
</template>`;

        const optionsCode = `const options: ChipOption[] = [
    { id: 'vue', label: 'Vue', icon: 'tabler:brand-vue', color: 'confirm', group: 'Frameworks', description: 'Reactive components' },
    { id: 'cobol', label: 'COBOL', color: 'neutral', group: 'Languages', disabled: true },
];`;

        const abilitiesCode = `<!-- new ones: Enter or a comma; a pasted "a, b, c" adds all -->
<InputsChipPicker v-model="labels" name="labels" creatable/>

<!-- one to four, in an order of your own -->
<InputsChipPicker v-model="cities" name="cities" :options="options" :min="1" :max="4" sortable/>

<!-- three chips and "+8" -->
<InputsChipPicker v-model="cities" name="cities" :options="options" :max-shown="3"/>

<!-- no frame, an Add button -->
<InputsChipPicker v-model="cities" name="cities" :options="options" add-button slim/>`;

        const serverCode = `<!-- the value changes once the parent has saved it -->
<InputsChipPicker :model-value="saved" name="saved" manual-update :options="options" :chips="deleted"
    :disabled="saving" @add="addOnServer" @remove="removeOnServer"/>

<!-- the options are searched on the server -->
<InputsChipPicker v-model="cities" name="cities" server-search :options="found" :loading="fetching" @search="fetchCities"/>`;

        const validationCode = `const schema = Yup.object({ team: Yup.array().min(2, 'Choose at least two cities.') });

<Form :validation-schema="schema" @submit="onSubmit">
    <InputsChipPicker v-model="team" name="team" label="Team" required :options="options"/>
</Form>`;

    // #endregion

    // #region API TABLES

        const documentedProps = [
            { property: 'v-model / modelValue', description: 'Ids of the chosen ones, in order.', type: 'ChipId[]', default: '[]', required: false },
            { property: 'name', description: 'Field name and id, for the form and validation. Without it a unique one is generated (and a dev warning is logged).', type: 'string', default: '', required: false },
            { property: 'options', description: 'Everything that can be chosen: { id, label, icon?, color?, description?, group?, to?, disabled? }. What is already chosen is left out of the list. With to the chip is a link.', type: 'ChipOption[]', default: '[]', required: false },
            { property: 'chips', description: 'Chosen ones that are not in options: found on the server earlier, or deleted meanwhile (missing: true). An id found nowhere is marked as missing.', type: 'ChipOption[]', default: '[]', required: false },
            { property: 'manualUpdate', description: 'Only emits add, remove and move; the parent changes the value, e.g. after saving it.', type: 'boolean', default: false, required: false },
            { property: 'min', description: 'The fewest: chips lose their x at this count.', type: 'number', default: 0, required: false },
            { property: 'max', description: 'The most: nothing can be added at this count, and the field shows how many are chosen. -1: no limit.', type: 'number', default: -1, required: false },
            { property: 'creatable', description: 'A text that is no option can be added with Enter or a comma; its id is the text. A pasted list adds all its names.', type: 'boolean', default: false, required: false },
            { property: 'sortable', description: 'Chips can be dragged, or moved with Alt + arrows.', type: 'boolean', default: false, required: false },
            { property: 'noAdd', description: 'Only the chips, nothing can be added.', type: 'boolean', default: false, required: false },
            { property: 'serverSearch', description: 'The options come already filtered: fetch them on search.', type: 'boolean', default: false, required: false },
            { property: 'loading', description: 'The options are being fetched.', type: 'boolean', default: false, required: false },
            { property: 'addButton', description: 'No frame: the chips and an Add button, which becomes the search.', type: 'boolean', default: false, required: false },
            { property: 'icon', description: 'Icon of chips and options without their own. Empty: none.', type: 'string', default: 'tabler:tag', required: false },
            { property: 'color', description: 'Colour of chips without their own.', type: "'primary' | 'secondary' | 'confirm' | 'warning' | 'error' | 'neutral'", default: "'primary'", required: false },
            { property: 'maxShown', description: 'So many chips show, the rest is behind a "+12" button. 0: all.', type: 'number', default: 0, required: false },
            { property: 'placeholder', description: 'Text of the empty search and of the Add button. Default: "Add", translated.', type: 'string', default: '', required: false },
            { property: 'emptyText', description: 'Stands for the chips when there are none (with addButton or noAdd).', type: 'string', default: '', required: false },
            { property: 'removeLabel', description: 'Name and tooltip of a chip\'s x. Default: "Remove …", translated.', type: '(label: string) => string', default: null, required: false },
            { property: 'openLabel', description: 'Name and tooltip of a chip\'s link. Default: "Open …", translated.', type: '(label: string) => string', default: null, required: false },
            { property: 'label', description: 'Label above the field.', type: 'string', default: '', required: false },
            { property: 'description', description: 'Helper text under the label.', type: 'string', default: '', required: false },
            { property: 'hint', description: 'Helper text under the field, on the same line as the error.', type: 'string', default: '', required: false },
            { property: 'required', description: 'Shows the required mark (aria-required).', type: 'boolean', default: false, required: false },
            { property: 'disabled', description: 'Dimmed, nothing can be changed.', type: 'boolean', default: false, required: false },
            { property: 'readonly', description: 'The chips can be read, but not changed.', type: 'boolean', default: false, required: false },
            { property: 'slim', description: 'Compact size.', type: 'boolean', default: false, required: false },
            { property: 'errorAbsolute', description: 'The error lies below instead of pushing the layout.', type: 'boolean', default: false, required: false },
            { property: 'hintAbsolute', description: 'The hint lies below instead of pushing the layout.', type: 'boolean', default: false, required: false },
            { property: 'messagesAbsolute', description: 'Both (hintAbsolute + errorAbsolute).', type: 'boolean', default: false, required: false },
            { property: 'errorPosition', description: 'Side of the error; the hint takes the other side.', type: "'left' | 'right'", default: "'right'", required: false },
            { property: 'errorStyle', description: 'Style of the error\'s container.', type: 'string', default: '', required: false },
        ];

        const documentedSlots = [
            { name: 'option', description: 'Content of a row in the list; gets option.' },
            { name: 'chip', description: 'Content of a chip, between its icon and x; gets chip.' },
            { name: 'label', description: 'Content after the label text.' },
            { name: 'description', description: 'Content after the description text.' },
            { name: 'below', description: 'Content of the hint, under the field.' },
        ];

        const idParameter = { name: 'id', type: 'ChipId', description: 'Its id.', required: true, default: '' };
        const valueParameter = { name: 'value', type: 'ChipId[]', description: 'All chosen ids.', required: true, default: '' };
        const documentedEvents = [
            { method: 'update:modelValue', description: 'The value changed (not with manualUpdate).', parameters: [valueParameter], returns: 'void' },
            { method: 'add', description: 'One was added, also a created one.', parameters: [idParameter], returns: 'void' },
            { method: 'create', description: 'A new one was created; comes before its add.', parameters: [{ name: 'label', type: 'string', description: 'The typed text.', required: true, default: '' }], returns: 'void' },
            { method: 'remove', description: 'One was removed.', parameters: [idParameter], returns: 'void' },
            { method: 'move', description: 'A chip changed its place.', parameters: [{ name: 'from', type: 'number', description: 'Its old index.', required: true, default: '' }, { name: 'to', type: 'number', description: 'Its new index.', required: true, default: '' }], returns: 'void' },
            { method: 'search', description: 'The typed text, 0.3 s after the last key.', parameters: [{ name: 'text', type: 'string', description: 'Empty when the search is cleared.', required: true, default: '' }], returns: 'void' },
        ];
        const documentedMethods = [
            { method: 'update(value)', description: 'Sets all the chosen ids.', parameters: [valueParameter], returns: 'void' },
            { method: 'add(id)', description: 'Adds one, like a click in the list.', parameters: [idParameter], returns: 'void' },
            { method: 'remove(id)', description: 'Removes one, like its x.', parameters: [idParameter], returns: 'void' },
            { method: 'focus()', description: 'Focuses the search (or the Add button).', parameters: [], returns: 'void' },
        ];

        const pageSections = [
            { id: 'overview', title: 'Overview' },
            { id: 'basic-usage', title: 'Basic Usage' },
            { id: 'options', title: 'Options' },
            { id: 'abilities', title: 'Abilities' },
            { id: 'server', title: 'With a Server' },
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
        <DocsArticle title="InputsChipPicker">
            <template #header>
                <b>InputsChipPicker</b> chooses several things out of many. The chosen ones are chips in the field, next to a search; the
                rest opens in a list.
            </template>

            <DocsArticleSection id="basic-usage" title="Basic Usage">
                <template #description>
                    Bind a list of ids and give all the <b>options</b>; the picker knows what is left. The search ignores case and accents.
                    With the keyboard, the arrows and <b>Enter</b> choose, <b>Backspace</b> in the empty search goes to the last chip, and
                    <b>Delete</b> removes it.
                </template>
                <DocsCodeExample eyebrow="Example" title="Basic usage" language="vue">{{ code }}</DocsCodeExample>
                <InputsChipPicker v-model="basic" name="chipsBasic" label="Cities" :options="CITIES" icon="tabler:map-pin"/>
            </DocsArticleSection>

            <DocsArticleSection id="options" title="Options">
                <template #description>
                    An option can have its own <b>icon</b>, <b>color</b> and <b>description</b>, stand in a <b>group</b>, or be
                    <b>disabled</b>.
                </template>
                <DocsCodeExample eyebrow="Example" title="Options" language="typescript">{{ optionsCode }}</DocsCodeExample>
                <InputsChipPicker v-model="tags" name="chipsOptions" label="Technologies" :options="TAGS"/>
            </DocsArticleSection>

            <DocsArticleSection id="abilities" title="Abilities">
                <DocsCodeExample eyebrow="Example" title="Creating, limits, order, collapsing" language="vue">{{ abilitiesCode }}</DocsCodeExample>
                <div class="grid grid-cols-1 @3xl/article:grid-cols-2 gap-4">
                    <InputsChipPicker v-model="created" name="chipsCreate" label="Labels" description="Type a new one, or paste a list" creatable/>
                    <InputsChipPicker v-model="limited" name="chipsLimited" label="One to four, sortable" description="Drag a chip, or Alt + arrows" :options="CITIES" :min="1" :max="4" sortable/>
                    <InputsChipPicker v-model="many" name="chipsMany" label="Collapsed" :options="CITIES" :max-shown="3"/>
                    <InputsChipPicker v-model="button" name="chipsButton" label="With a button" :options="CITIES" add-button slim empty-text="No cities yet."/>
                </div>
            </DocsArticleSection>

            <DocsArticleSection id="server" title="With a Server">
                <template #description>
                    With <b>manual-update</b> the picker only says what the user wants, and the chips change when the parent changes the
                    value. For long lists use <b>server-search</b>: fetch the options on <b>search</b>.
                </template>
                <DocsCodeExample eyebrow="Example" title="Saving and searching" language="vue">{{ serverCode }}</DocsCodeExample>
                <div class="grid grid-cols-1 @3xl/article:grid-cols-2 gap-4">
                    <InputsChipPicker :model-value="saved" name="chipsSaved" label="Saved one by one" manual-update :options="CITIES" :chips="DELETED" :disabled="saving"
                        @add="save([...saved, $event])" @remove="save(saved.filter((id) => id !== $event))"/>
                    <InputsChipPicker v-model="fetched" name="chipsServer" label="Searched on the server" placeholder="Type a city" server-search :options="found" :loading="fetching" @search="fetchCities"/>
                </div>
            </DocsArticleSection>

            <DocsArticleSection id="validation" title="Validation">
                <template #description>
                    Like the other inputs it registers in the form by its <b>name</b>; the value is an array.
                </template>
                <DocsCodeExample eyebrow="Example" title="In a form" language="vue">{{ validationCode }}</DocsCodeExample>
                <Form :validation-schema="schema" class="flex flex-col items-start gap-3" @submit="onSubmit" @invalid-submit="sent = ''">
                    <InputsChipPicker v-model="team" name="team" label="Team" required hint="Two or more." :options="CITIES" class="w-full max-w-md"/>
                    <ButtonsButton slim type="submit">Submit</ButtonsButton>
                    <p v-if="sent" class="text-xs font-mono opacity-70">{{ sent }}</p>
                </Form>
            </DocsArticleSection>

            <DocsArticleSection id="live-example" title="Live Example">
                <div class="grid grid-cols-1 @3xl/article:grid-cols-2 gap-4">
                    <DocsPanel icon="tabler:adjustments-horizontal" eyebrow="Playground" title="Controls" body-class="p-4">
                        <div class="grid grid-cols-2 gap-2">
                            <InputsHelpersInputWrapper slim label="Color (without their own)" class="col-span-2">
                                <template #input><ButtonsTabs v-model="color" :tabs="['primary', 'secondary', 'confirm', 'warning', 'error', 'neutral']" slim :disabled="!plain"/></template>
                            </InputsHelpersInputWrapper>
                            <InputsNumber v-model="max" slim label="Max (-1: no limit)" name="chipsMax" :min="-1" :max="10"/>
                            <InputsNumber v-model="maxShown" slim label="Max shown (0: all)" name="chipsMaxShown" :min="0" :max="10"/>
                            <InputsCheckBox v-model="plain" slim label="Plain options" name="chipsPlain"/>
                            <InputsCheckBox v-model="creatable" slim label="Creatable" name="chipsCreatable"/>
                            <InputsCheckBox v-model="sortable" slim label="Sortable" name="chipsSortable"/>
                            <InputsCheckBox v-model="addButton" slim label="Add button" name="chipsAddButton"/>
                            <InputsCheckBox v-model="noAdd" slim label="No adding" name="chipsNoAdd"/>
                            <InputsCheckBox v-model="slim" slim label="Slim" name="chipsSlim"/>
                            <InputsCheckBox v-model="readonly" slim label="Readonly" name="chipsReadonly"/>
                            <InputsCheckBox v-model="disabled" slim label="Disabled" name="chipsDisabled"/>
                        </div>
                    </DocsPanel>

                    <DocsPanel icon="tabler:test-pipe" eyebrow="Preview" title="Rendered Component" body-class="flex flex-col justify-center gap-4 grow p-4">
                        <InputsChipPicker v-model="value" name="chipsPreview" label="Technologies" :options="options" :color="color" :max="max" :max-shown="maxShown"
                            :creatable="creatable" :sortable="sortable" :add-button="addButton" :no-add="noAdd" :slim="slim" :readonly="readonly" :disabled="disabled"
                            @add="last = `add ${$event}`" @create="last = `create ${$event}`" @remove="last = `remove ${$event}`" @move="(from, to) => last = `move ${from} ${to}`"/>
                        <p class="text-xs opacity-60 font-mono break-all">value: {{ value }}<br>last event: {{ last || '–' }}</p>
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
