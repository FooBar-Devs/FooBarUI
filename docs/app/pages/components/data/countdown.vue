<script setup lang="ts">
    const tabsOf = (values: readonly string[]) => values.map((value) => ({ value, label: value }));

    // #region EXAMPLE DATA

        const SECOND = 1000;
        const HOUR = 3600 * SECOND;
        const opened = Date.now();
        const examEnd = opened + 65 * 60 * SECOND;
        const eventStart = new Date(opened + 51.1 * HOUR);

        const quiz = useTemplateRef('quiz');
        const quizPaused = ref(true);

    // #endregion

    // #region LIVE EXAMPLE

        const UNITS: CountdownUnit[] = ['day', 'hour', 'minute', 'second'];
        const COLORS: ProgressColor[] = ['primary', 'secondary', 'confirm', 'warning', 'error'];

        const preview = useTemplateRef('preview');
        const variant = ref<CountdownVariant>('boxes');
        const counts = ref<'duration' | 'until' | 'stopwatch' | 'no limit'>('duration');
        const duration = ref(90);
        const until = ref(opened + 90 * SECOND);
        const paused = ref(false);
        const overtime = ref(false);
        const largest = ref<CountdownUnit>('day');
        const smallest = ref<CountdownUnit>('second');
        const long = ref(false);
        const endText = ref('');
        const scale = ref(false);
        const pulseAt = ref(10);
        const slim = ref(false);
        const hideLabel = ref(false);
        const animated = ref(true);
        const log = ref<string[]>([]);

        const canPause = computed(() => counts.value === 'duration' || counts.value === 'stopwatch');
        const note = (text: string) => { log.value = [`${new Date().toLocaleTimeString()} ${text}`, ...log.value].slice(0, 4); };

        // rows of the editor of the warnings; the id keeps a row's inputs while others come and go
        let nextId = 0;
        const warningRows = ref([{ at: 60, color: 'warning' as ProgressColor, id: nextId++ }, { at: 20, color: 'error' as ProgressColor, id: nextId++ }]);
        const warnings = computed<CountdownWarning[]>(() => warningRows.value.map(({ at, color }) => ({ at, color })));
        const addWarning = () => { warningRows.value.push({ at: 30, color: 'secondary', id: nextId++ }); };
        const removeWarning = (id: number) => { warningRows.value = warningRows.value.filter((row) => row.id !== id); };

        // both the moment and the duration begin again
        watch([duration, counts], () => { until.value = Date.now() + duration.value * SECOND; });

    // #endregion

    // #region CODE

        const code = `<DataCountdown :until="exam.endsAt" @end="submit"/>`;

        const variantsCode = `<DataCountdown :until="end" icon="tabler:clock"/>
<DataCountdown :until="end" variant="boxes" label="The exam opens in"/>
<DataCountdown :until="end" :since="start" variant="circle"/>
<DataCountdown :until="end" :since="start" variant="bar"/>

<!-- bare, in a sentence -->
<p>The exam opens in <DataCountdown :until="end" variant="text" long/>.</p>`;

        const durationCode = `const quiz = useTemplateRef('quiz');
const paused = ref(true); // true at first: it waits for the start

<DataCountdown ref="quiz" v-model:paused="paused" :duration="90" variant="circle"/>
<ButtonsButton @click="paused = !paused">{{ paused ? 'Start' : 'Pause' }}</ButtonsButton>
<ButtonsButton @click="quiz?.add(30)">+30 s</ButtonsButton>
<ButtonsButton @click="quiz?.restart()">Again</ButtonsButton>

<!-- the time that has passed -->
<DataCountdown up/>
<DataCountdown up :since="startedAt"/>

<!-- after zero it goes on: -00:01 -->
<DataCountdown :duration="5" overtime/>`;

        const warningsCode = `<DataCountdown :duration="40" :pulse-at="10" :warnings="[
    { at: 30, color: 'warning', label: '30 seconds left' },
    { at: 15, color: 'error', label: 'Hurry up' },
]" @warn="({ label }) => …"/>

<!-- from green to red as the time goes by -->
<DataCountdown :duration="40" scale variant="bar"/>

<!-- at the end -->
<DataCountdown :duration="5" end-text="Time is up"/>`;

        const unitsCode = `<DataCountdown :until="end"/>                         <!-- 2 days 03:05:59 -->
<DataCountdown :until="end" largest="hour"/>          <!-- 51:05:59 -->
<DataCountdown :until="end" smallest="minute"/>       <!-- 2 days 3 hr -->
<DataCountdown :until="end" :format="(seconds) => \`\${Math.ceil(seconds / 3600)} hours\`"/>`;

        const serverCode = `// how far the clock of the server is ahead of this one
const clockOffset = new Date(response.headers.get('date')!).getTime() - Date.now();

<DataCountdown :until="exam.endsAt" :clock-offset="clockOffset"/>`;

    // #endregion

    // #region API TABLES

        const documentedProps = [
            { property: 'until', description: 'The end: a timestamp (ms), a Date or ISO text. Without it and duration there is no limit. Keep it in a variable: Date.now() in the template would move it with every change of the page.', type: 'number | string | Date | null', default: null, required: false },
            { property: 'duration', description: 'Seconds to count instead of until. It can be paused, and time can be added.', type: 'number | null', default: null, required: false },
            { property: 'since', description: 'The start. With until: the whole time for the ring, the bar and scale (without it, from when it appeared). With up: what it counts from.', type: 'number | string | Date | null', default: null, required: false },
            { property: 'up', description: 'A stopwatch: the time that has passed, since a moment or since it appeared. With duration the ring fills up in that time.', type: 'boolean', default: false, required: false },
            { property: 'overtime', description: 'Goes on after zero: -02:15. end is still emitted at zero.', type: 'boolean', default: false, required: false },
            { property: 'clockOffset', description: 'Milliseconds the clock of the server is ahead of this one, so a wrong clock does not change the time left. For until and since.', type: 'number', default: 0, required: false },
            { property: 'paused', description: 'v-model:paused. Stops a duration or a stopwatch; true at first: it waits for the start. Moments can not be paused.', type: 'boolean', default: false, required: false },
            { property: 'label', description: 'Before the time. Default: "Time left", "Time passed" or "Overtime", translated. Not seen in text.', type: 'string', default: '', required: false },
            { property: 'hideLabel', description: 'The label only for screen readers.', type: 'boolean', default: false, required: false },
            { property: 'icon', description: 'inline: an icon before the time.', type: 'string', default: '', required: false },
            { property: 'endText', description: 'Instead of 00:00 when the time is up.', type: 'string', default: '', required: false },
            { property: 'largest', description: 'The largest unit; it takes all that is over it (minute: 90:00).', type: "'day' | 'hour' | 'minute' | 'second'", default: "'day'", required: false },
            { property: 'smallest', description: 'The smallest unit. Time left is rounded up to it.', type: "'day' | 'hour' | 'minute' | 'second'", default: "'second'", required: false },
            { property: 'long', description: 'text: whole names of the units (5 minutes).', type: 'boolean', default: false, required: false },
            { property: 'format', description: 'Your own text of the time; less than 0 in overtime. Not in boxes.', type: '(seconds: number) => string', default: null, required: false },
            { property: 'warnings', description: 'The colour from so many seconds left: { at, color, label? }. The label is for your own use in warn. Not for a stopwatch.', type: 'CountdownWarning[]', default: "[{ at: 300, color: 'warning' }, { at: 60, color: 'error' }]", required: false },
            { property: 'scale', description: 'From green to red as the time goes by, instead of the colours of the warnings.', type: 'boolean', default: false, required: false },
            { property: 'pulseAt', description: 'Seconds left from which it pulses. 0: never.', type: 'number', default: 10, required: false },
            { property: 'variant', description: 'A line with a pill, boxes, a ring, over a bar, or bare text for a sentence.', type: "'inline' | 'boxes' | 'circle' | 'bar' | 'text'", default: "'inline'", required: false },
            { property: 'color', description: 'Before the warnings.', type: "'primary' | 'secondary' | 'confirm' | 'warning' | 'error'", default: "'primary'", required: false },
            { property: 'size', description: 'circle: width (CSS). Default 8rem.', type: 'string', default: '', required: false },
            { property: 'slim', description: 'Smaller.', type: 'boolean', default: false, required: false },
            { property: 'animated', description: 'Digits slide when they change, and it pulses.', type: 'boolean', default: true, required: false },
        ];

        const documentedEvents = [
            { method: 'end', description: 'The time is up: once for each count, also when until had passed before it appeared.', parameters: [], returns: 'void' },
            { method: 'warn', description: 'A warning has been reached. When several are skipped (a sleeping tab) only the last one.', parameters: [{ name: 'warning', type: 'CountdownWarning', description: 'The warning that was reached.', required: true, default: '' }], returns: 'void' },
            { method: 'update:paused', description: 'start, pause or restart was called.', parameters: [{ name: 'paused', type: 'boolean', description: 'Whether the count is paused.', required: true, default: '' }], returns: 'void' },
        ];

        const documentedMethods = [
            { method: 'start', description: 'Starts, or goes on after a pause.', parameters: [], returns: 'void' },
            { method: 'pause', description: 'Stops for a while.', parameters: [], returns: 'void' },
            { method: 'restart', description: 'From the beginning, also with another duration.', parameters: [{ name: 'seconds', type: 'number', description: 'New duration in seconds; without it the same one starts again.', required: false, default: '' }], returns: 'void' },
            { method: 'add', description: 'Adds seconds to a duration (less than 0: takes them away). One that has ended goes on.', parameters: [{ name: 'seconds', type: 'number', description: 'Seconds to add; a negative number takes them away.', required: true, default: '' }], returns: 'void' },
        ];

        const documentedSlots = [
            { name: 'default', description: 'Replaces the time; gets seconds, text, parts ({ unit, value }[]), ended and running.' },
            { name: 'end', description: 'Instead of the time when it is up (like endText).' },
        ];

        const pageSections = [
            { id: 'overview', title: 'Overview' },
            { id: 'basic-usage', title: 'Basic Usage' },
            { id: 'variants', title: 'Variants' },
            { id: 'duration', title: 'Duration and Stopwatch' },
            { id: 'warnings', title: 'Warnings and the End' },
            { id: 'units', title: 'Units' },
            { id: 'server-clock', title: 'Clock of the Server' },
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
        <DocsArticle title="DataCountdown">
            <template #header>
                <b>DataCountdown</b> shows the time left until a moment or of a duration, or the time that has passed. It counts from the
                clock, so a sleeping tab does not fall behind.
            </template>

            <DocsArticleSection id="basic-usage" title="Basic Usage">
                <template #description>
                    Give the end in <b>until</b>. <b>null</b> means there is no limit.
                </template>
                <DocsCodeExample eyebrow="Example" title="Basic usage" language="vue">{{ code }}</DocsCodeExample>
                <div class="flex flex-wrap items-center gap-6">
                    <DataCountdown :until="examEnd"/>
                    <DataCountdown :until="null" slim/>
                </div>
            </DocsArticleSection>

            <DocsArticleSection id="variants" title="Variants">
                <DocsCodeExample eyebrow="Example" title="Variants" language="vue">{{ variantsCode }}</DocsCodeExample>
                <div class="flex flex-wrap items-center gap-8">
                    <DataCountdown :until="examEnd" icon="tabler:clock"/>
                    <DataCountdown :until="eventStart" variant="boxes" label="The exam opens in"/>
                    <DataCountdown :until="examEnd" :since="opened - 25 * 60 * SECOND" variant="circle"/>
                    <div class="w-64"><DataCountdown :until="examEnd" :since="opened - 25 * 60 * SECOND" variant="bar"/></div>
                    <p class="text-sm">The exam opens in <DataCountdown :until="eventStart" variant="text" long/>.</p>
                </div>
            </DocsArticleSection>

            <DocsArticleSection id="duration" title="Duration and Stopwatch">
                <template #description>
                    A <b>duration</b> and a stopwatch (<b>up</b>) have a clock of their own, which can be paused.
                </template>
                <DocsCodeExample eyebrow="Example" title="Duration, stopwatch, overtime" language="vue">{{ durationCode }}</DocsCodeExample>
                <div class="flex flex-wrap items-center gap-8">
                    <div class="flex flex-col items-center gap-3">
                        <DataCountdown ref="quiz" v-model:paused="quizPaused" :duration="90" variant="circle" label="Quiz"/>
                        <div class="flex gap-2">
                            <ButtonsButton slim @click="quizPaused = !quizPaused">{{ quizPaused ? 'Start' : 'Pause' }}</ButtonsButton>
                            <ButtonsButton slim outline @click="quiz?.add(30)">+30 s</ButtonsButton>
                            <ButtonsButton slim outline @click="quiz?.restart()">Again</ButtonsButton>
                        </div>
                    </div>
                    <DataCountdown up/>
                    <DataCountdown up variant="circle"/>
                    <DataCountdown :duration="5" overtime/>
                </div>
            </DocsArticleSection>

            <DocsArticleSection id="warnings" title="Warnings and the End">
                <template #description>
                    Each warning has its colour and emits <b>warn</b>, e.g. for a popup. Screen readers read the warnings and the end, not every second.
                </template>
                <DocsCodeExample eyebrow="Example" title="Warnings" language="vue">{{ warningsCode }}</DocsCodeExample>
                <div class="flex flex-wrap items-center gap-8">
                    <DataCountdown :duration="40" :warnings="[{ at: 30, color: 'warning' }, { at: 15, color: 'error' }]"/>
                    <div class="w-64"><DataCountdown :duration="40" scale variant="bar"/></div>
                    <DataCountdown :duration="5" end-text="Time is up"/>
                </div>
            </DocsArticleSection>

            <DocsArticleSection id="units" title="Units">
                <template #description>
                    Days and hours show only when there are some. Names of the units are in the language of the app.
                </template>
                <DocsCodeExample eyebrow="Example" title="Units" language="vue">{{ unitsCode }}</DocsCodeExample>
                <div class="flex flex-wrap items-center gap-6">
                    <DataCountdown :until="eventStart" hide-label/>
                    <DataCountdown :until="eventStart" largest="hour" hide-label/>
                    <DataCountdown :until="eventStart" smallest="minute" hide-label/>
                    <DataCountdown :until="eventStart" hide-label :format="(seconds) => `${Math.ceil(seconds / 3600)} hours`"/>
                </div>
            </DocsArticleSection>

            <DocsArticleSection id="server-clock" title="Clock of the Server">
                <template #description>
                    When the end is important, e.g. of an exam, do not trust the clock of the computer: give its difference in <b>clock-offset</b>.
                </template>
                <DocsCodeExample eyebrow="Example" title="Clock of the server" language="ts">{{ serverCode }}</DocsCodeExample>
            </DocsArticleSection>

            <DocsArticleSection id="live-example" title="Live Example">
                <div class="grid grid-cols-1 @3xl/article:grid-cols-2 gap-4">
                    <DocsPanel icon="tabler:adjustments-horizontal" eyebrow="Playground" title="Controls" body-class="p-4">
                        <div class="flex flex-col gap-3">
                            <section class="grid grid-cols-2 items-end gap-2">
                                <h3 class="col-span-2 text-2xs uppercase tracking-ultrawide font-semibold opacity-60">Time</h3>
                                <InputsHelpersInputWrapper slim label="Counts" class="col-span-2">
                                    <template #input><ButtonsTabs v-model="counts" :tabs="tabsOf(['duration', 'until', 'stopwatch', 'no limit'])" slim/></template>
                                </InputsHelpersInputWrapper>
                                <InputsNumber v-if="counts === 'duration' || counts === 'until'" v-model="duration" slim label="Seconds" name="countdownDuration" :min="1" :max="1000000" :increment="10"/>
                                <InputsCheckBox v-if="counts === 'duration' || counts === 'until'" v-model="overtime" slim inline-align label="Overtime" name="countdownOvertime"/>
                                <div v-if="canPause" class="col-span-2 flex flex-wrap gap-2">
                                    <ButtonsButton slim @click="paused = !paused">{{ paused ? 'Start' : 'Pause' }}</ButtonsButton>
                                    <ButtonsButton slim outline @click="preview?.restart()">Restart</ButtonsButton>
                                    <ButtonsButton v-if="counts === 'duration'" slim outline @click="preview?.add(30)">+30 s</ButtonsButton>
                                    <ButtonsButton v-if="counts === 'duration'" slim outline @click="preview?.restart(5)">Last 5 s</ButtonsButton>
                                </div>
                            </section>
                            <TextLine slim/>
                            <section class="grid grid-cols-2 items-end gap-2">
                                <h3 class="col-span-2 text-2xs uppercase tracking-ultrawide font-semibold opacity-60">Look</h3>
                                <InputsHelpersInputWrapper slim label="Variant" class="col-span-2">
                                    <template #input><ButtonsTabs v-model="variant" :tabs="tabsOf(['inline', 'boxes', 'circle', 'bar', 'text'])" slim/></template>
                                </InputsHelpersInputWrapper>
                                <InputsCheckBox v-if="variant !== 'text'" v-model="slim" slim label="Slim" name="countdownSlim"/>
                                <InputsCheckBox v-if="variant !== 'text'" v-model="hideLabel" slim label="Hide label" name="countdownHideLabel"/>
                                <InputsCheckBox v-model="animated" slim label="Animated" name="countdownAnimated"/>
                                <InputsCheckBox v-if="variant === 'text'" v-model="long" slim label="Long names" name="countdownLong"/>
                            </section>
                            <TextLine slim/>
                            <section class="grid grid-cols-2 items-end gap-2">
                                <h3 class="col-span-2 text-2xs uppercase tracking-ultrawide font-semibold opacity-60">Text</h3>
                                <InputsDropdown v-model="largest" slim label="Largest unit" name="countdownLargest" :list="UNITS"/>
                                <InputsDropdown v-model="smallest" slim label="Smallest unit" name="countdownSmallest" :list="UNITS"/>
                                <InputsText v-model="endText" slim label="Text at the end" name="countdownEndText" class="col-span-2"/>
                            </section>
                            <template v-if="counts === 'duration' || counts === 'until'">
                                <TextLine slim/>
                                <section class="grid grid-cols-2 items-end gap-2">
                                    <h3 class="col-span-2 text-2xs uppercase tracking-ultrawide font-semibold opacity-60">Warnings</h3>
                                    <div role="group" aria-label="Warnings" class="col-span-2 flex flex-col gap-2 p-2 rounded-lg bg-UI-bg-dark/5 dark:bg-UI-bg-light/5">
                                        <div v-for="(row, index) in warningRows" :key="row.id" class="flex items-end gap-2">
                                            <InputsNumber v-model="row.at" slim :label="index ? '' : 'Seconds left'" :name="`countdownWarningAt${row.id}`" :min="0" :max="100000" :increment="5" class="flex-1 min-w-0"/>
                                            <InputsDropdown v-model="row.color" slim :label="index ? '' : 'Color'" :name="`countdownWarningColor${row.id}`" :list="COLORS" :show-items-amount="5" class="flex-1 min-w-0"/>
                                            <ButtonsButton icon slim outline color="error" aria-label="Remove the warning" v-tip="'Remove the warning'" @click="removeWarning(row.id)">
                                                <Icon name="tabler:x" class="text-base" aria-hidden="true"/>
                                            </ButtonsButton>
                                        </div>
                                        <ButtonsButton slim outline text-class="gap-1.5" class="self-start" @click="addWarning">
                                            <Icon name="tabler:plus" class="text-base" aria-hidden="true"/>Add a warning
                                        </ButtonsButton>
                                    </div>
                                    <InputsNumber v-model="pulseAt" slim label="Pulse at (0: never)" name="countdownPulse" :min="0" :max="600"/>
                                    <InputsCheckBox v-model="scale" slim inline-align label="Scale (green to red)" name="countdownScale"/>
                                </section>
                            </template>
                        </div>
                    </DocsPanel>

                    <DocsPanel icon="tabler:test-pipe" eyebrow="Preview" title="Rendered Component" body-class="flex-col-center gap-4 grow p-4">
                        <DataCountdown ref="preview" v-model:paused="paused" :variant="variant" :up="counts === 'stopwatch'" :until="counts === 'until' ? until : null"
                            :duration="counts === 'duration' ? duration : null" :overtime="overtime" :largest="largest" :smallest="smallest" :long="long" :end-text="endText"
                            :warnings="warnings" :scale="scale" :pulse-at="pulseAt" :slim="slim" :hide-label="hideLabel" :animated="animated"
                            @end="note('end')" @warn="note(`warn: ${$event.at} s`)"/>
                        <ul class="min-h-16 text-xs opacity-60 font-mono" aria-label="Events">
                            <li v-for="(line, index) in log" :key="index">{{ line }}</li>
                        </ul>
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
