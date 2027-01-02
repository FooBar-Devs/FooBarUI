<script setup lang="ts">
    // #region LIVE EXAMPLE

        type SaveMode = 'fast' | 'slow' | 'fails';
        const saveModes = [{ label: 'Fast', value: 'fast' }, { label: 'Takes 3 s', value: 'slow' }, { label: 'Fails', value: 'fails' }];
        const saveMode = ref<SaveMode>('fast');
        const log = ref<string[]>([]);

        const draft = ref({ title: 'My course', summary: '', visible: true });
        const history = useDraftHistory(draft);
        const names: Record<string, string> = { title: 'Title', summary: 'Summary', visible: 'Visibility' };

        // reactive, so the switches change it at once
        const options = reactive({
            autoSave: false, nudge: false, titleMark: true, query: false, remember: undefined as string | undefined,
            describe: (path: string) => names[path] ?? path,
            save: async () => {
                const sent = JSONIFY(draft.value);
                if (saveMode.value !== 'fast') await wait(saveMode.value === 'slow' ? 3 : 1);
                if (saveMode.value === 'fails') return false;
                history.markSaved(sent);
                log.value.push('Saved');
            },
            onLeave: () => { log.value.push('Left without saving'); },
        });
        const guard = useLeaveGuard(history, options);
        const isRemembering = computed({ get: () => !!options.remember, set: (on) => { options.remember = on ? 'docs-leave-guard' : undefined; } });

        // a second guard on the same page
        const isPanelOpen = ref(false);
        const note = ref('');
        const noteGuard = useLeaveGuard(() => !!note.value, { discard: () => { note.value = ''; }, changes: ['Note'] });
        const closePanel = async () => { if (await noteGuard.ask()) isPanelOpen.value = false; };

        const route = useRoute();
        const nextTab = () => navigateTo({ query: { tab: route.query.tab === '2' ? '1' : '2' } });

    // #endregion

    // #region API

        const documentedOptions = [
            { property: 'save', description: 'Adds Save and leave. It failed when it throws or returns false; then the page stays and the dialog says so.', type: '() => unknown', default: '', required: false },
            { property: 'busy', description: 'A save of the page itself is running: leaving waits for it, then goes on.', type: 'boolean | Ref | () => boolean', default: false, required: false },
            { property: 'autoSave', description: 'Saves by itself on leaving and when the tab is hidden. Asks only if that fails.', type: 'boolean', default: false, required: false },
            { property: 'discard', description: 'Takes the changes back. A history and a form do it themselves.', type: '() => void', default: '', required: false },
            { property: 'onLeave', description: 'Runs when the user left without saving, e.g. to delete uploaded files.', type: '() => void', default: '', required: false },
            { property: 'changes', description: 'What is unsaved, listed in the dialog.', type: 'string[] | Ref | () => string[]', default: '[]', required: false },
            { property: 'describe', description: 'With a history: names a changed path for that list. An empty text leaves it out.', type: '(path: string) => string', default: '', required: false },
            { property: 'allow', description: 'Routes it does not ask for. A text also counts for the pages under it.', type: 'string | RegExp | (string | RegExp)[] | (to) => boolean', default: '', required: false },
            { property: 'query', description: 'A change of ?query asks too, or only of the listed names.', type: 'boolean | string[]', default: false, required: false },
            { property: 'hash', description: 'A change of #hash asks too.', type: 'boolean', default: false, required: false },
            { property: 'remember', description: 'An id. Adds "Don\'t ask again", after which changes are dropped without asking. forgetDialog(id) brings the question back.', type: 'string', default: '', required: false },
            { property: 'nudge', description: 'Shakes the AppSaveBar of the guard instead of opening the dialog.', type: 'boolean', default: false, required: false },
            { property: 'titleMark', description: 'A dot in front of the title of the tab while something is unsaved.', type: 'boolean', default: false, required: false },
            { property: 'title, message, confirmText, cancelText', description: 'The texts of the dialog. As a function they follow the language.', type: 'string | Ref | () => string', default: 'translated', required: false },
        ];

        const documentedState = [
            { property: 'isDirty', description: 'Something is unsaved.', type: 'Ref<boolean>', default: false, required: false },
            { property: 'isSaving', description: 'The save option is running.', type: 'Ref<boolean>', default: false, required: false },
            { property: 'isBusy', description: 'It is running, or busy is true.', type: 'Ref<boolean>', default: false, required: false },
            { property: 'hasFailed', description: 'The last save did not work out.', type: 'Ref<boolean>', default: false, required: false },
            { property: 'changes', description: 'The list of what is unsaved.', type: 'Ref<string[]>', default: '[]', required: false },
        ];

        const documentedMethods = [
            { method: 'ask', description: 'Before closing a dialog or a panel: true when it may close. Changes the user gives up are discarded.', parameters: [], returns: 'Promise<boolean>' },
            { method: 'save', description: 'Saves without leaving. False when it failed.', parameters: [], returns: 'Promise<boolean>' },
            { method: 'discard', description: 'Takes the changes back, without a question.', parameters: [], returns: 'void' },
        ];

        const documentedFunctions = [
            { method: 'useLeaveGuard(source, options?)', description: 'Call it in the setup of a page or of any component.', parameters: [
                { name: 'source', type: 'Ref<boolean> | () => boolean | useDraftHistory() | useForm()', description: 'What tells whether something is unsaved.', required: true, default: '' },
                { name: 'options', type: 'LeaveGuardOptions', description: 'See Options. A reactive object can change later.', required: false, default: '{}' },
            ], returns: 'LeaveGuard' },
            { method: 'hasUnsavedChanges()', description: 'Whether anything open in the app is unsaved.', parameters: [], returns: 'boolean' },
            { method: 'allowUnload()', description: 'The browser does not ask for the next 10 s, for a reload that was already agreed to.', parameters: [], returns: 'void' },
        ];

        const code = `const history = useDraftHistory(draft);

const guard = useLeaveGuard(history, {
    save: async () => {
        const sent = JSONIFY(draft.value);
        await saveCourse(sent);
        history.markSaved(sent);
    },
    describe: (path) => names[path] ?? '',
});`;
        const codeSources = `useLeaveGuard(hasChanges, { busy: saving });     // a ref or a function
useLeaveGuard(useForm({ validationSchema }), { save }); // a VeeValidate form`;
        const codePanel = `const closePanel = async () => {
    if (await guard.ask()) isOpen.value = false;
};`;

        const pageSections = [
            { id: 'overview', title: 'Overview' },
            { id: 'basic-usage', title: 'Basic Usage' },
            { id: 'live-example', title: 'Live Example' },
            { id: 'good-to-know', title: 'Good to Know' },
            { id: 'options', title: 'Options' },
            { id: 'state', title: 'State' },
            { id: 'methods', title: 'Methods' },
            { id: 'functions', title: 'Functions' },
        ];

    // #endregion
</script>

<template>
    <div class="flex gap-4">
        <DocsArticle title="useLeaveGuard" :tag="false">
            <template #header>
                <b>useLeaveGuard</b> asks before unsaved changes are lost: on a change of page, on closing or reloading the tab, and before a dialog or
                a panel closes.
            </template>

            <DocsArticleSection id="basic-usage" title="Basic Usage">
                <template #description>Give it what knows about the changes. With <b>save</b> the dialog also offers Save and leave.</template>
                <DocsCodeExample eyebrow="Example" title="With a draft history" language="typescript">{{ code }}</DocsCodeExample>
                <DocsCodeExample eyebrow="Example" title="Other sources" language="typescript">{{ codeSources }}</DocsCodeExample>
                <DocsCodeExample eyebrow="Example" title="Before a panel closes" language="typescript">{{ codePanel }}</DocsCodeExample>
            </DocsArticleSection>

            <DocsArticleSection id="live-example" title="Live Example">
                <template #description>Change something, then leave the page, go back in the browser or reload the tab.</template>
                <div class="grid grid-cols-1 @3xl/article:grid-cols-2 gap-4">
                    <DocsPanel icon="tabler:adjustments-horizontal" eyebrow="Playground" title="Controls" body-class="p-4">
                        <div class="flex flex-col gap-3">
                            <InputsDropdown v-model="saveMode" slim name="leaveSaveMode" label="Saving" :list="saveModes" label-name="label" emit-name="value"/>
                            <div class="grid grid-cols-2 gap-2">
                                <InputsCheckBox v-model="options.autoSave" slim name="leaveAutoSave" label="Save by itself"/>
                                <InputsCheckBox v-model="options.nudge" slim name="leaveNudge" label="Shake the bar"/>
                                <InputsCheckBox v-model="options.titleMark" slim name="leaveTitleMark" label="Mark the title"/>
                                <InputsCheckBox v-model="options.query" slim name="leaveQuery" label="Ask for ?query"/>
                                <InputsCheckBox v-model="isRemembering" slim name="leaveRemember" label="Don't ask again"/>
                            </div>
                            <TextLine slim/>
                            <div class="flex flex-wrap gap-2">
                                <ButtonsButton slim outline to="/components">Leave the page</ButtonsButton>
                                <ButtonsButton slim outline @click="nextTab">Change ?tab</ButtonsButton>
                                <ButtonsButton slim outline color="neutral" @click="forgetDialog('docs-leave-guard')">Ask again</ButtonsButton>
                            </div>
                        </div>
                    </DocsPanel>

                    <DocsPanel icon="tabler:test-pipe" eyebrow="Preview" title="Course" body-class="p-4">
                        <div class="flex flex-col gap-3">
                            <InputsText v-model="draft.title" slim name="leaveTitle" label="Title"/>
                            <InputsText v-model="draft.summary" slim name="leaveSummary" label="Summary"/>
                            <InputsCheckBox v-model="draft.visible" slim name="leaveVisible" label="Visible"/>

                            <!-- PANEL WITH ITS OWN GUARD -->
                            <ButtonsButton v-if="!isPanelOpen" slim outline class="w-fit" @click="isPanelOpen = true">Open a panel</ButtonsButton>
                            <div v-else class="flex items-end gap-2 p-3 rounded-lg bg-UI-bg-dark/5 dark:bg-UI-bg-light/5">
                                <InputsText v-model="note" slim class="grow" name="leaveNote" label="Note"/>
                                <ButtonsButton slim outline color="neutral" @click="closePanel">Close</ButtonsButton>
                            </div>

                            <p v-if="log.length" role="status" class="text-xs opacity-70">{{ log.at(-1) }} ({{ log.length }})</p>
                            <AppSaveBar :guard="guard" contained/>
                        </div>
                    </DocsPanel>
                </div>
            </DocsArticleSection>

            <DocsArticleSection id="good-to-know" title="Good to Know">
                <ul class="list-disc pl-5 text-sm">
                    <li>Several guards on a page ask once. Save and leave is offered only when each of them has <b>save</b>.</li>
                    <li>A page asks when it is left or gets another parameter (<b>/course/1</b> ⇒ <b>/course/2</b>), not when a page inside it changes. Outside of pages, a guard asks on every change of path.</li>
                    <li>Changes are discarded only once the next page has opened. If it can not load, they are still there.</li>
                    <li>On closing or reloading the tab the browser shows its own question; its text can not be changed.</li>
                    <li>After a successful <b>save</b> a form counts as saved by itself. A history needs <b>markSaved</b>.</li>
                    <li>The dialog is <b>AppLeaveDialog</b>, mounted in the layer's <b>app.vue</b>. An app with its own app.vue adds it there; without it the plain confirm dialog asks.</li>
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

            <DocsArticleSection id="functions" title="Functions">
                <DocsMethodsTable :rows="documentedFunctions" title="Functions"/>
            </DocsArticleSection>
        </DocsArticle>

        <DocsOnThisPage :sections="pageSections"/>
    </div>
</template>
