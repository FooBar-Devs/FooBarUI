<script setup lang="ts">
    type Item = { id: number; title: string; done: boolean };
    type List = { name: string; items: Item[]; views: number };

    // #region LIVE EXAMPLE

        let nextId = 4;
        const makeList = (): List => ({
            name: 'Shopping', views: 0,
            items: [{ id: 1, title: 'Coffee', done: false }, { id: 2, title: 'Bread', done: true }, { id: 3, title: 'Apples', done: false }],
        });

        const draft = ref<List>(makeList());
        const inFields = ref(false);
        const changed = ref<string[]>([]);

        const history = useDraftHistory(draft, { storage: 'docs-example', onRestore: ({ paths }) => { changed.value = paths; } });
        useDraftHistoryKeys(history, () => true, { inFields });
        const { isDirty, isRestored } = history;
        // ids from before a reload stay taken
        nextId = Math.max(nextId, ...draft.value.items.map((item) => item.id + 1));

        // the marked row goes back to normal after a moment
        watchDebounced(changed, () => { changed.value = []; }, { debounce: 1500 });
        const isChanged = (index: number) => changed.value.some((path) => path === `items.${index}` || path.startsWith(`items.${index}.`));

        const addItem = () => draft.value.items.push({ id: nextId++, title: `Item ${nextId - 1}`, done: false });
        const removeItem = (index: number) => history.group(() => draft.value.items.splice(index, 1), `Removed ${draft.value.items[index]!.title}`);
        const moveUp = (index: number) => history.group(() => draft.value.items.splice(index - 1, 0, ...draft.value.items.splice(index, 1)), `Moved ${draft.value.items[index]!.title}`);
        const addThree = () => history.group(() => { for (let i = 0; i < 3; i++) addItem(); }, 'Added three');
        const refreshViews = () => history.ignore(() => { draft.value.views++; });

        // Names a step without a label by the field it changed
        const describe = (step: DraftHistoryStep) => step.paths.length === 1 ? `Changed ${step.paths[0]!.split('.').at(-1)}` : 'Several changes';

    // #endregion

    // #region API

        const documentedOptions = [
            { property: 'limit', description: 'Steps kept; the oldest go first.', type: 'number', default: 100, required: false },
            { property: 'debounce', description: 'How long typing waits before it becomes one step, in ms.', type: 'number', default: 400, required: false },
            { property: 'storage', description: 'A name that tells this draft from others. With it, unsaved work and its steps survive a reload of the tab (sessionStorage).', type: 'string | Ref | () => string', default: '', required: false },
            { property: 'onRestore', description: 'Runs after an undo, a redo or a discard with { kind, label, paths }, e.g. to scroll to the change.', type: '(change) => void', default: '', required: false },
        ];

        const documentedState = [
            { property: 'canUndo, canRedo', description: 'Whether there is a step to go to; true as soon as something changes.', type: 'Ref<boolean>', default: false, required: false },
            { property: 'steps', description: 'All steps, the oldest first: { id, label, time, paths }.', type: 'Ref<DraftHistoryStep[]>', default: '[]', required: false },
            { property: 'position', description: 'How many of them are done; those after it are undone.', type: 'Ref<number>', default: 0, required: false },
            { property: 'isPending', description: 'Something changed and is not a step yet.', type: 'Ref<boolean>', default: false, required: false },
            { property: 'isDirty', description: 'The draft differs from the saved one. Undoing back to it makes it false again.', type: 'Ref<boolean>', default: false, required: false },
            { property: 'isRestored', description: 'Unsaved work was brought back after a reload; false again after markSaved, discard or reset.', type: 'Ref<boolean>', default: false, required: false },
        ];

        const label = { name: 'label', type: 'string', description: 'The name of the step.', required: false, default: '' };
        const documentedMethods = [
            { method: 'undo, redo', description: 'One step back or forward. Returns what changed, or null.', parameters: [], returns: '{ kind, label, paths } | null' },
            { method: 'goTo', description: 'Straight to the state after that many steps.', parameters: [{ name: 'position', type: 'number', description: '0 is before all of them.', required: true, default: '' }], returns: '{ kind, label, paths } | null' },
            { method: 'record', description: 'Makes a step now, without waiting for the pause.', parameters: [label], returns: 'boolean' },
            { method: 'group', description: 'Makes one step of everything a function changes. It must not wait (await) inside.', parameters: [{ name: 'run', type: '() => T', description: 'Changes the draft.', required: true, default: '' }, label], returns: 'T' },
            { method: 'ignore', description: 'Changes the draft as if it had always been so: no step, and nothing to save. Also without await.', parameters: [{ name: 'run', type: '() => T', description: 'Changes the draft.', required: true, default: '' }], returns: 'T' },
            { method: 'markSaved', description: 'The draft is saved. The steps stay.', parameters: [{ name: 'sent', type: 'T', description: 'What was sent, when something may have been typed meanwhile.', required: false, default: 'the draft' }], returns: 'void' },
            { method: 'discard', description: 'Goes back to the saved draft, as a step that can be undone.', parameters: [label], returns: '{ kind, label, paths } | null' },
            { method: 'changedPaths', description: 'Where the draft differs from the saved one, e.g. items.0.title.', parameters: [], returns: 'string[]' },
            { method: 'reset', description: 'Starts a fresh history from the current draft. It happens by itself when a draft is opened or has another id.', parameters: [], returns: 'void' },
        ];

        const documentedKeys = [
            { method: 'useDraftHistoryKeys(history, enabled?, options?)', description: 'Ctrl+Z, and Ctrl+Shift+Z or Ctrl+Y. With several histories on a page the latest enabled one gets the keys.', parameters: [
                { name: 'history', type: '{ undo, redo }', description: 'From useDraftHistory.', required: true, default: '' },
                { name: 'enabled', type: '() => boolean', description: 'Whether the keys work now.', required: false, default: 'always' },
                { name: 'options.inFields', type: 'boolean | Ref', description: 'Also while a text field has the focus, instead of the undo of that field. Editors always keep their own.', required: false, default: 'false' },
                { name: 'options.within', type: 'HTMLElement | Ref', description: 'What the history belongs to. Needed only in a dialog: the keys rest while another dialog is open.', required: false, default: 'the component' },
            ], returns: 'void' },
        ];

        const code = `const draft = ref<Exam | null>(null);
const history = useDraftHistory(draft, { storage: () => \`exam-\${id}\` });
useDraftHistoryKeys(history);
useLeaveGuard(history);

draft.value = await loadExam(id);

// one step with a name
const remove = (index: number) => history.group(() => draft.value!.questions.splice(index, 1), 'Question removed');

const save = async () => {
    const sent = JSONIFY(draft.value);
    await saveExam(sent);
    history.markSaved(sent);
};`;
        const codeButtons = '<ButtonsHistory :history="history" steps slim/>';

        const pageSections = [
            { id: 'overview', title: 'Overview' },
            { id: 'basic-usage', title: 'Basic Usage' },
            { id: 'live-example', title: 'Live Example' },
            { id: 'good-to-know', title: 'Good to Know' },
            { id: 'options', title: 'Options' },
            { id: 'state', title: 'State' },
            { id: 'methods', title: 'Methods' },
            { id: 'keyboard', title: 'Keyboard' },
        ];

    // #endregion
</script>

<template>
    <div class="flex gap-4">
        <DocsArticle title="useDraftHistory" :tag="false">
            <template #header>
                <b>useDraftHistory</b> gives undo and redo to anything that is edited in place, and knows what is not saved yet. Changes become one
                step once typing pauses.
            </template>

            <DocsArticleSection id="basic-usage" title="Basic Usage">
                <template #description>
                    Pass the draft's ref and edit it as usual. <b>group</b> makes one named step of several changes, <b>markSaved</b> tells that it
                    was saved. The buttons are <b>ButtonsHistory</b>.
                </template>
                <DocsCodeExample eyebrow="Example" title="Basic usage" language="typescript">{{ code }}</DocsCodeExample>
                <DocsCodeExample eyebrow="Example" title="Buttons" language="vue">{{ codeButtons }}</DocsCodeExample>
            </DocsArticleSection>

            <DocsArticleSection id="live-example" title="Live Example">
                <template #description>Change something and reload the page: the unsaved list and its steps come back.</template>
                <div class="grid grid-cols-1 @3xl/article:grid-cols-2 gap-4">
                    <DocsPanel icon="tabler:list-check" eyebrow="Playground" title="Draft" body-class="p-4">
                        <div class="flex flex-col gap-3">
                            <div class="flex flex-wrap items-center justify-between gap-2">
                                <ButtonsHistory :history="history" steps slim :describe="describe"/>
                                <TextMark :color="isDirty ? 'warning' : 'confirm'">{{ isDirty ? 'Not saved' : 'Saved' }}</TextMark>
                            </div>
                            <InputsText v-model="draft.name" slim name="historyName" label="Name"/>
                            <ul class="flex flex-col gap-1">
                                <li v-for="(item, index) in draft.items" :key="item.id" class="flex items-center gap-2 px-1 rounded-md transition-300"
                                    :class="{ 'bg-UI-primary-light/15 dark:bg-UI-primary-dark/20': isChanged(index) }">
                                    <InputsCheckBox v-model="item.done" slim :name="`historyDone${item.id}`" :aria-label="`Done: ${item.title}`"/>
                                    <InputsText v-model="item.title" slim class="grow" :name="`historyTitle${item.id}`" :aria-label="`Title ${index + 1}`"/>
                                    <ButtonsButton icon slim outline color="neutral" :disabled="!index" aria-label="Move up" v-tip="'Move up'" @click="moveUp(index)"><Icon name="tabler:arrow-up" aria-hidden="true"/></ButtonsButton>
                                    <ButtonsButton icon slim outline color="error" aria-label="Remove" v-tip="'Remove'" @click="removeItem(index)"><Icon name="tabler:trash" aria-hidden="true"/></ButtonsButton>
                                </li>
                            </ul>
                            <div class="flex flex-wrap gap-2">
                                <ButtonsButton slim outline @click="history.group(addItem, 'Added one')">Add</ButtonsButton>
                                <ButtonsButton slim outline @click="addThree">Add three</ButtonsButton>
                                <ButtonsButton slim outline color="neutral" @click="refreshViews">From the server ({{ draft.views }})</ButtonsButton>
                            </div>
                            <TextLine slim/>
                            <div class="flex flex-wrap items-center gap-2">
                                <ButtonsButton slim :disabled="!isDirty" @click="history.markSaved()">Save</ButtonsButton>
                                <ButtonsButton slim outline color="warning" :disabled="!isDirty" @click="history.discard('Discarded')">Discard</ButtonsButton>
                                <InputsCheckBox v-model="inFields" slim label="Ctrl+Z also in fields" name="historyInFields"/>
                            </div>
                            <p v-if="isRestored" role="status" class="text-xs opacity-70">Unsaved work from before the reload is back.</p>
                        </div>
                    </DocsPanel>

                    <DocsPanel icon="tabler:history" eyebrow="Preview" title="Steps" body-class="p-4">
                        <ol class="flex flex-col gap-1 max-h-96 overflow-y-auto text-xs">
                            <li class="px-2 py-1 rounded-md" :class="{ 'bg-UI-primary-light/15 dark:bg-UI-primary-dark/20': !history.position.value }">Start</li>
                            <li v-for="(step, index) in history.steps.value" :key="step.id" class="flex flex-col px-2 py-1 rounded-md"
                                :class="{ 'bg-UI-primary-light/15 dark:bg-UI-primary-dark/20': history.position.value === index + 1, 'opacity-50': index >= history.position.value }">
                                <span>{{ step.label || describe(step) }}</span>
                                <span class="font-mono text-2xs opacity-60 wrap-anywhere">{{ step.paths.join(', ') }}</span>
                            </li>
                        </ol>
                    </DocsPanel>
                </div>
            </DocsArticleSection>

            <DocsArticleSection id="good-to-know" title="Good to Know">
                <ul class="list-disc pl-5 text-sm">
                    <li>A step keeps only what changed, and only that is put back. Everything else stays the same objects, so fields keep the focus.</li>
                    <li>Items of a list are told apart by their <b>id</b>, <b>uid</b> or <b>key</b>. Without one, a moved item counts as changed content.</li>
                    <li>An undo changes the draft in place: watch it with <b>deep</b>, or use <b>onRestore</b>.</li>
                    <li>A draft with another <b>id</b> is another draft, so its history starts fresh.</li>
                    <li>Work kept for a reload is dropped when it is saved, when the page is left, and when the saved draft has changed meanwhile.</li>
                    <li>Dates, maps and sets survive the reload too; files do not.</li>
                </ul>
            </DocsArticleSection>

            <DocsArticleSection id="options" title="Options">
                <DocsPropsTable :rows="documentedOptions" title="Options"/>
            </DocsArticleSection>

            <DocsArticleSection id="state" title="State">
                <DocsPropsTable :rows="documentedState" title="State"/>
            </DocsArticleSection>

            <DocsArticleSection id="methods" title="Methods">
                <DocsMethodsTable :rows="documentedMethods"/>
            </DocsArticleSection>

            <DocsArticleSection id="keyboard" title="Keyboard">
                <DocsMethodsTable :rows="documentedKeys" title="Functions"/>
            </DocsArticleSection>
        </DocsArticle>

        <DocsOnThisPage :sections="pageSections"/>
    </div>
</template>
