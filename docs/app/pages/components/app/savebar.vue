<script setup lang="ts">
    const saved = ref('Ana');
    const name = ref('Ana');
    const fails = ref(false);
    const contained = ref(true);
    const shortcut = ref(true);
    const confirm = ref(false);
    const text = ref('');

    const guard = useLeaveGuard(() => name.value !== saved.value, {
        nudge: true,
        changes: ['Name'],
        discard: () => { name.value = saved.value; },
        save: async () => {
            const sent = name.value;
            await wait(1);
            if (fails.value) return false;
            saved.value = sent;
        },
    });

    const documentedProps = [
        { property: 'guard', description: 'What useLeaveGuard returned. Without its save option there is only Discard.', type: 'LeaveGuard', default: '', required: true },
        { property: 'text', description: 'Replaces "Unsaved changes".', type: 'string', default: '', required: false },
        { property: 'shortcut', description: 'Ctrl+S saves.', type: 'boolean', default: false, required: false },
        { property: 'contained', description: 'Stays at the bottom of its place instead of the window.', type: 'boolean', default: false, required: false },
        { property: 'confirm', description: 'Asks before Discard.', type: 'boolean', default: false, required: false },
    ];
    const documentedSlots = [
        { name: 'default', description: 'More buttons, in front of Discard.', props: '{ guard }' },
    ];

    const pageSections = [
        { id: 'overview', title: 'Overview' },
        { id: 'basic-usage', title: 'Basic Usage' },
        { id: 'live-example', title: 'Live Example' },
        { id: 'slots', title: 'Slots' },
        { id: 'props', title: 'Props' },
    ];

    const code = `const guard = useLeaveGuard(hasChanges, { save, discard, nudge: true });

<AppSaveBar :guard="guard" shortcut/>`;
</script>

<template>
    <div class="flex gap-4">
        <DocsArticle title="AppSaveBar">
            <template #header>
                <b>AppSaveBar</b> shows at the bottom while something of <b>useLeaveGuard</b> is unsaved, with Save and Discard. It also says when saving
                failed.
            </template>

            <DocsArticleSection id="basic-usage" title="Basic Usage">
                <template #description>With the guard's <b>nudge</b> it shakes when the user tries to leave, instead of a dialog.</template>
                <DocsCodeExample eyebrow="Example" title="Basic usage" language="vue">{{ code }}</DocsCodeExample>
            </DocsArticleSection>

            <DocsArticleSection id="live-example" title="Live Example">
                <div class="grid grid-cols-1 @3xl/article:grid-cols-2 gap-4">
                    <DocsPanel icon="tabler:adjustments-horizontal" eyebrow="Playground" title="Controls" body-class="p-4">
                        <div class="flex flex-col gap-3">
                            <InputsText v-model="text" slim name="saveBarText" label="Text"/>
                            <div class="grid grid-cols-2 gap-2">
                                <InputsCheckBox v-model="contained" slim name="saveBarContained" label="Contained"/>
                                <InputsCheckBox v-model="shortcut" slim name="saveBarShortcut" label="Shortcut"/>
                                <InputsCheckBox v-model="confirm" slim name="saveBarConfirm" label="Confirm"/>
                                <InputsCheckBox v-model="fails" slim name="saveBarFails" label="Saving fails"/>
                            </div>
                            <ButtonsButton slim outline class="w-fit" to="/components">Leave the page</ButtonsButton>
                        </div>
                    </DocsPanel>
                    <DocsPanel icon="tabler:test-pipe" eyebrow="Preview" title="Rendered Component" body-class="p-4">
                        <div class="flex flex-col gap-3 min-h-32">
                            <InputsText v-model="name" slim name="saveBarName" label="Name"/>
                            <AppSaveBar :guard="guard" :text="text" :contained="contained" :shortcut="shortcut" :confirm="confirm"/>
                        </div>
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
