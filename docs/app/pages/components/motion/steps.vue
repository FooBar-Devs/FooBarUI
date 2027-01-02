<script setup lang="ts">
    const tabsOf = (values: readonly string[]) => values.map((value) => ({ value, label: value }));

    const STEPS: SwapStep[] = [
        { value: 'about',    title: 'About you',  icon: 'tabler:user' },
        { value: 'password', title: 'Password',   icon: 'tabler:lock' },
        { value: 'done',     title: 'Check',      icon: 'tabler:list-check' },
    ];

    const step = ref('about');
    const username = ref('');
    const password = ref('');
    const isFinished = ref(false);

    const effect = ref<SwapEffect>('slide');
    const slim = ref(false);
    const free = ref(false);
    const swipe = ref(true);
    const hideBar = ref(false);

    // Asks for what is missing in a step; the password is checked a moment later, like on a server
    const check = async ({ value }: SwapStep) => {
        if (value === 'about' && !username.value.trim()) return 'Write your name first.';
        if (value !== 'password') return true;
        await wait(0.5);
        return password.value.length >= 4 || 'The password needs at least 4 characters.';
    };

    // #region API

        const documentedProps = [
            { property: 'step', description: 'Value of the current step (v-model:step; default: the first one).', type: 'string', default: '', required: false },
            { property: 'steps', description: '{ value, title, icon, disabled }; the slot named like the value is its content.', type: 'SwapStep[]', default: '[]', required: false },
            { property: 'check', description: 'Before the next step and the finish, also async: false or a text (shown as an error) stays.', type: '((step: SwapStep) => unknown) | null', default: null, required: false },
            { property: 'free', description: 'Every step can be picked, not only those already reached.', type: 'boolean', default: false, required: false },
            { property: 'effect', description: 'Slide, fade, zoom, flip or none.', type: 'SwapEffect', default: 'slide', required: false },
            { property: 'slim', description: 'Smaller.', type: 'boolean', default: false, required: false },
            { property: 'hideBar', description: 'Without the steps on top.', type: 'boolean', default: false, required: false },
            { property: 'hideButtons', description: 'Without Back and Next.', type: 'boolean', default: false, required: false },
            { property: 'swipe', description: 'A finger moved left or right goes on or back.', type: 'boolean', default: false, required: false },
            { property: 'backText', description: 'Default: "Back", translated.', type: 'string', default: '', required: false },
            { property: 'nextText', description: 'Default: "Next", translated.', type: 'string', default: '', required: false },
            { property: 'finishText', description: 'The last step (default: "Finish", translated).', type: 'string', default: '', required: false },
        ];

        const documentedSlots = [
            { name: '[value]', description: 'The content of the step with that value.' },
            { name: 'default', description: 'The content of every step without a slot of its own; gets current (the value of the step).' },
        ];

        const documentedEvents = [
            { method: 'finish', description: 'Finish was pressed on the last step and the check has passed.', parameters: [], returns: 'void' },
        ];

        const documentedMethods = [
            { method: 'next', description: 'Goes to the next step when the check lets it; on the last step it finishes.', parameters: [], returns: 'void' },
            { method: 'back', description: 'Goes to the previous step.', parameters: [], returns: 'void' },
            { method: 'goTo', description: 'Goes to a step that can be picked; forward only when the check lets it.', parameters: [{ name: 'value', type: 'string', description: 'Value of the step.', required: true, default: '' }], returns: 'void' },
        ];

        const code = `<MotionSteps v-model:step="step" :steps="[
    { value: 'about', title: 'About you', icon: 'tabler:user' },
    { value: 'password', title: 'Password', icon: 'tabler:lock' },
]" :check="check" @finish="save">
    <template #about><InputsText … /></template>
    <template #password><InputsText … /></template>
</MotionSteps>`;
        const codeCheck = `// false stays on the step, a text stays too and is shown as an error
const check = async ({ value }: SwapStep) => {
    if (value === 'about' && !username.value) return 'Write your name first.';
    return true;
};`;

        const pageSections = [
            { id: 'overview', title: 'Overview' },
            { id: 'basic-usage', title: 'Basic Usage' },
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
        <DocsArticle title="MotionSteps">
            <template #header>
                <b>MotionSteps</b> is a task in steps: the steps on top, the content of one of them, and Back and Next under it. What was typed in a
                step stays when going back.
            </template>

            <DocsArticleSection id="basic-usage" title="Basic Usage">
                <template #description>
                    Each step has a slot named like its <b>value</b>. <b>check</b> is asked before the next step and before the finish, and can wait for a
                    server. Steps already reached can be picked on top, and all of them with <b>free</b>.
                </template>
                <DocsCodeExample eyebrow="Example" title="Basic usage" language="vue">{{ code }}</DocsCodeExample>
                <DocsCodeExample eyebrow="Example" title="Check" language="ts">{{ codeCheck }}</DocsCodeExample>
            </DocsArticleSection>

            <DocsArticleSection id="live-example" title="Live Example">
                <div class="grid grid-cols-1 @3xl/article:grid-cols-[1fr_2fr] gap-4">
                    <DocsPanel icon="tabler:adjustments-horizontal" eyebrow="Playground" title="Controls" body-class="p-4">
                        <div class="flex flex-col gap-2">
                            <InputsDropdown v-model="effect" slim label="Effect" name="stepsEffect" :list="['slide', 'fade', 'zoom', 'flip', 'none']" :show-items-amount="5"/>
                            <InputsCheckBox v-model="slim" slim label="Slim" name="stepsSlim"/>
                            <InputsCheckBox v-model="free" slim label="Free" name="stepsFree"/>
                            <InputsCheckBox v-model="swipe" slim label="Swipe" name="stepsSwipe"/>
                            <InputsCheckBox v-model="hideBar" slim label="Hide the steps" name="stepsHideBar"/>
                        </div>
                    </DocsPanel>
                    <DocsPanel icon="tabler:test-pipe" eyebrow="Preview" title="Rendered Component" body-class="flex flex-col gap-3 p-4">
                        <MotionSteps v-model:step="step" :steps="STEPS" :check="check" :effect="effect" :slim="slim" :free="free" :swipe="swipe" :hide-bar="hideBar" @finish="isFinished = true">
                            <template #about><InputsText v-model="username" name="stepsUsername" label="Name" :slim="slim"/></template>
                            <template #password><InputsText v-model="password" name="stepsPassword" type="password" label="Password" description="At least 4 characters." :slim="slim"/></template>
                            <template #done><p class="text-sm">{{ username || 'Somebody' }}, everything is ready.</p></template>
                        </MotionSteps>
                        <p v-if="isFinished" role="status" class="text-xs opacity-60">finish</p>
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
