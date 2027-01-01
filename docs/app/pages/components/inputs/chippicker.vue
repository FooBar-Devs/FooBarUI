<script setup lang="ts">
    const ALL = ['Vue', 'Nuxt', 'Tailwind', 'Pinia', 'TypeScript', 'Vite', 'VueUse', 'Monaco'].map((label) => ({ id: label.toLowerCase(), label }));
    const ids = ref(['vue', 'nuxt', 'old']);
    const disabled = ref(false);
    const noAdd = ref(false);

    // 'old' stands for a tag that no longer exists
    const chosen = computed(() => ids.value.map((id) => ALL.find((tag) => tag.id === id) ?? { id, label: 'Deleted tag', missing: true }));
    const rest = computed(() => ALL.filter((tag) => !ids.value.includes(tag.id)));
    const add = (id: string) => { ids.value = [...ids.value, id]; };
    const remove = (id: string) => { ids.value = ids.value.filter((own) => own !== id); };

    const documentedProps = [
        { property: 'chips', description: 'The chosen ones.', type: 'Chip[]', default: '[]', required: false },
        { property: 'options', description: 'What can be added.', type: 'Option[]', default: '[]', required: false },
        { property: 'name', description: 'Id prefix of the chips and the dropdown.', type: 'string', default: undefined, required: true },
        { property: 'icon', description: 'Before each chip\'s label.', type: 'string', default: 'tabler:tag', required: false },
        { property: 'placeholder', description: 'The add button\'s text (default: "Add", translated)', type: 'string', default: '', required: false },
        { property: 'emptyText', description: 'Shown when nothing is chosen.', type: 'string', default: '', required: false },
        { property: 'listLabel', description: 'Aria-label of the chips.', type: 'string', default: '', required: false },
        { property: 'removeLabel', description: 'A chip\'s remove button.', type: '(label: string) => string', default: undefined, required: true },
        { property: 'openLabel', description: 'A chip\'s link.', type: '(label: string) => string', default: null, required: false },
        { property: 'disabled', description: 'Nothing can be added or removed.', type: 'boolean', default: false, required: false },
        { property: 'noAdd', description: 'Only the chips, no add button.', type: 'boolean', default: false, required: false },
    ];

    const documentedEvents = [
        { method: 'add', description: 'An option was chosen.', parameters: [{ name: 'id', type: 'string', description: 'Id of the option.', required: true, default: '' }], returns: 'void' },
        { method: 'remove', description: 'A remove button was pressed.', parameters: [{ name: 'id', type: 'string', description: 'Id of the chip.', required: true, default: '' }], returns: 'void' },
    ];

    const pageSections = [
        { id: 'overview', title: 'Overview' },
        { id: 'basic-usage', title: 'Basic Usage' },
        { id: 'live-example', title: 'Live Example' },
        { id: 'events', title: 'Events' },
        { id: 'props', title: 'Props' },
    ];

    const code = `<InputsChipPicker name="tags" :chips="chosen" :options="rest" :remove-label="(label) => \`Remove \${label}\`"
    placeholder="Add a tag" empty-text="No tags yet." @add="add" @remove="remove"/>`;
</script>

<template>
    <div class="flex gap-4">
        <DocsArticle title="InputsChipPicker">
            <template #header>
                <b>InputsChipPicker</b> shows chosen things as chips, each with a remove button and optionally a link, and a button that
                opens a search over the rest. It only asks: the parent adds and removes.
            </template>
            <template #wip>
                <ul class="list-disc pl-4">
                    <li>Added as it is in Educoder: it is not a form field yet (no v-model, label or validation).</li>
                    <li>At most 50 options are listed; the search narrows the rest.</li>
                </ul>
            </template>

            <DocsArticleSection id="basic-usage" title="Basic Usage">
                <template #description>
                    Give the chosen <b>chips</b> and the <b>options</b> that can still be added, and handle <b>add</b> and <b>remove</b>.
                    A chip with <b>missing</b> is marked and can only be removed. Chips and options have a context menu.
                </template>
                <DocsCodeExample eyebrow="Example" title="Basic usage" language="vue">{{ code }}</DocsCodeExample>
                <InputsChipPicker name="chipsBasic" :chips="chosen" :options="rest" :remove-label="(label) => `Remove ${label}`"
                    placeholder="Add a tag" empty-text="No tags yet." @add="add" @remove="remove"/>
            </DocsArticleSection>

            <DocsArticleSection id="live-example" title="Live Example">
                <div class="grid grid-cols-1 @3xl/article:grid-cols-2 gap-4">
                    <DocsPanel icon="tabler:adjustments-horizontal" eyebrow="Playground" title="Controls" body-class="p-4">
                        <div class="grid grid-cols-2 gap-2">
                            <InputsCheckBox v-model="disabled" slim label="Disabled" name="chipsDisabled"/>
                            <InputsCheckBox v-model="noAdd" slim label="No add button" name="chipsNoAdd"/>
                        </div>
                    </DocsPanel>

                    <DocsPanel icon="tabler:test-pipe" eyebrow="Preview" title="Rendered Component" body-class="flex-center grow p-4">
                        <InputsChipPicker name="chipsPreview" class="w-full" :chips="chosen" :options="rest" icon="tabler:hash" :disabled="disabled" :no-add="noAdd"
                            :remove-label="(label) => `Remove ${label}`" @add="add" @remove="remove"/>
                    </DocsPanel>
                </div>
            </DocsArticleSection>

            <DocsArticleSection id="events" title="Events">
                <DocsMethodsTable :rows="documentedEvents" title="Events"/>
            </DocsArticleSection>

            <DocsArticleSection id="props" title="Props">
                <DocsPropsTable :rows="documentedProps"/>
            </DocsArticleSection>
        </DocsArticle>

        <DocsOnThisPage :sections="pageSections"/>
    </div>
</template>
