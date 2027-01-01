<script setup lang="ts">
    const basicEnd = Date.now() + 65 * 60_000;
    const until = ref<number | null>(Date.now() + 90_000);
    const warnAt = ref(60);
    const slim = ref(false);
    const hideLabel = ref(false);
    const ended = ref(0);
    const start = (seconds: number) => { until.value = Date.now() + seconds * 1000; };

    const documentedProps = [
        { property: 'until', description: 'The end as a timestamp (ms); null: no limit.', type: 'number | null', default: null, required: false },
        { property: 'warnAt', description: 'Seconds left from which it turns red.', type: 'number', default: 60, required: false },
        { property: 'label', description: 'Before the time (default: "Time left", translated)', type: 'string', default: '', required: false },
        { property: 'hideLabel', description: 'Only the time (the label stays for screen readers)', type: 'boolean', default: false, required: false },
        { property: 'slim', description: 'Small text.', type: 'boolean', default: false, required: false },
    ];

    const documentedEvents = [
        { method: 'end', description: 'The time has run out (once for each until).', parameters: [], returns: 'void' },
    ];

    const pageSections = [
        { id: 'overview', title: 'Overview' },
        { id: 'basic-usage', title: 'Basic Usage' },
        { id: 'live-example', title: 'Live Example' },
        { id: 'events', title: 'Events' },
        { id: 'props', title: 'Props' },
    ];

    const code = `<DataCountdown :until="Date.now() + 5 * 60_000" @end="submit"/>`;
</script>

<template>
    <div class="flex gap-4">
        <DocsArticle title="DataCountdown">
            <template #header>
                <b>DataCountdown</b> shows the time left until a moment. It counts from the clock, so a sleeping tab does not fall behind;
                near the end it turns red, and at zero it emits <b>end</b>.
            </template>
            <template #wip>
                <ul class="list-disc pl-4">
                    <li>An end that has already passed when the component appears shows 00:00 and does not emit end.</li>
                    <li>Screen readers are not warned near the end.</li>
                </ul>
            </template>

            <DocsArticleSection id="basic-usage" title="Basic Usage">
                <template #description>
                    Give the end as a timestamp in <b>until</b>. <b>null</b> means there is no limit.
                </template>
                <DocsCodeExample eyebrow="Example" title="Basic usage" language="vue">{{ code }}</DocsCodeExample>
                <div class="flex flex-wrap items-center gap-6">
                    <DataCountdown :until="basicEnd"/>
                    <DataCountdown :until="null" slim/>
                </div>
            </DocsArticleSection>

            <DocsArticleSection id="live-example" title="Live Example">
                <div class="grid grid-cols-1 @3xl/article:grid-cols-2 gap-4">
                    <DocsPanel icon="tabler:adjustments-horizontal" eyebrow="Playground" title="Controls" body-class="p-4">
                        <div class="grid grid-cols-2 gap-2">
                            <InputsNumber v-model="warnAt" slim label="Warn at (s)" name="countdownWarn" :min="0" :max="120" :increment="10"/>
                            <div class="flex items-end gap-2">
                                <ButtonsButton slim outline @click="start(5)">5 s</ButtonsButton>
                                <ButtonsButton slim outline @click="start(90)">90 s</ButtonsButton>
                                <ButtonsButton slim outline color="neutral" @click="until = null">No limit</ButtonsButton>
                            </div>
                            <InputsCheckBox v-model="slim" slim label="Slim" name="countdownSlim"/>
                            <InputsCheckBox v-model="hideLabel" slim label="Hide label" name="countdownHideLabel"/>
                        </div>
                    </DocsPanel>

                    <DocsPanel icon="tabler:test-pipe" eyebrow="Preview" title="Rendered Component" body-class="flex-col-center gap-2 grow p-4">
                        <DataCountdown :until="until" :warn-at="warnAt" :slim="slim" :hide-label="hideLabel" @end="ended++"/>
                        <p class="text-xs opacity-60 font-mono">end events: {{ ended }}</p>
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
