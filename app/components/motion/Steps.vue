<!-- @version 1.0.0 (MotionSteps, see utils/componentVersions.ts) -->
<script setup lang="ts">
    // A task in steps: the steps on top, the content of one of them (MotionSwap), and Back and Next under it. What was typed in
    // a step stays when going back
    const props = defineProps({
        // steps
        steps:       { type: Array as PropType<SwapStep[]>, default: () => [], required: false },              // { value, title, icon, disabled }; the slot named like the value is its content
        check:       { type: Function as PropType<((step: SwapStep) => unknown) | null>, default: null, required: false }, // before the next step and the finish, also async: false or a text (shown as an error) stays
        free:        { type: Boolean, default: false,  required: false },                                      // every step can be picked, not only those already reached

        // look
        effect:      { type: String as PropType<SwapEffect>, default: 'slide', required: false },              // slide, fade, zoom, flip or none
        slim:        { type: Boolean, default: false,  required: false },                                      // smaller
        hideBar:     { type: Boolean, default: false,  required: false },                                      // without the steps on top
        hideButtons: { type: Boolean, default: false,  required: false },                                      // without Back and Next
        swipe:       { type: Boolean, default: false,  required: false },                                      // a finger moved left or right goes on or back

        // text
        backText:    { type: String,  default: '',     required: false },                                      // default: "Back", translated
        nextText:    { type: String,  default: '',     required: false },                                      // default: "Next", translated
        finishText:  { type: String,  default: '',     required: false },                                      // the last step (default: "Finish", translated)
    });

    const step = defineModel<string>('step', { default: '' }); // value of the current step (default: the first)

    const emit = defineEmits<{ (e: 'finish'): void }>(); // Finish was pressed and the check has passed

    const { t } = useI18n();

    const index = computed(() => Math.max(props.steps.findIndex((item) => item.value === step.value), 0));
    const current = computed(() => props.steps[index.value]);
    const reached = ref(index.value); // the furthest step so far
    watch(index, (now) => { reached.value = Math.max(reached.value, now); });

    const isChecking = ref(false);
    const error = ref('');
    const direction = ref<SwapDirection>('forward');
    watch(index, (now, before) => {
        direction.value = now < before ? 'back' : 'forward';
        error.value = '';
    });

    // the next step that is not disabled, in either direction (-1: none)
    const nextIndex = computed(() => props.steps.findIndex((item, place) => place > index.value && !item.disabled));
    const backIndex = computed(() => props.steps.findLastIndex((item, place) => place < index.value && !item.disabled));

    const canPick = (place: number) => !isChecking.value && !props.steps[place]?.disabled && (props.free || place <= reached.value);

    // Asks the check about the current step; false and a text mean no
    const isAllowed = async (): Promise<boolean> => {
        if (!props.check || !current.value) return true;
        isChecking.value = true;
        error.value = '';
        try {
            const answer = await props.check(current.value);
            if (typeof answer === 'string' && answer) error.value = answer;
            return answer !== false && !error.value;
        } finally {
            isChecking.value = false;
        }
    };

    // Goes to a step; forward only when the check lets it
    const goTo = async (value: string) => {
        const place = props.steps.findIndex((item) => item.value === value);
        if (place < 0 || place === index.value || !canPick(place)) return;
        if (place > index.value && !await isAllowed()) return;
        step.value = value;
    };

    // Goes on, or finishes on the last step
    const next = async () => {
        if (isChecking.value || !await isAllowed()) return;
        const following = props.steps[nextIndex.value];
        if (following) step.value = following.value;
        else emit('finish');
    };

    const back = () => {
        const previous = props.steps[backIndex.value];
        if (previous && !isChecking.value) step.value = previous.value;
    };

    // A finger goes on, but does not finish
    const onSwipe = (way: 'forward' | 'back') => {
        if (way === 'back') back();
        else if (nextIndex.value >= 0) void next();
    };

    const progressText = computed(() => t('ui.steps.progress', { step: index.value + 1, count: props.steps.length, title: current.value?.title ?? '' }));

    defineExpose({ next, back, goTo });
</script>

<template>
    <div class="@container flex flex-col gap-4 w-full min-w-0">
        <!-- STEPS -->
        <ol v-if="!hideBar" class="flex items-center gap-2" :aria-label="$t('ui.steps.label')">
            <li v-for="(item, place) in steps" :key="item.value" class="flex items-center gap-2 min-w-0" :class="{ 'grow': place }">
                <span v-if="place" class="grow h-0.5 min-w-3 rounded-full transition-500" :class="place <= index ? 'bg-UI-primary-light dark:bg-UI-primary-dark' : 'bg-UI-bg-dark/15 dark:bg-UI-bg-light/15'" aria-hidden="true"/>
                <button type="button" :disabled="!canPick(place)" :aria-current="place === index ? 'step' : undefined" :aria-label="`${place + 1}. ${item.title}`" v-tip="item.title" @click="goTo(item.value)"
                    class="flex items-center gap-2 min-w-0 rounded-md outline-none transition-300 not-disabled:cursor-pointer focus-visible:ring-2 ring-UI-primary-light dark:ring-UI-primary-dark"
                    :class="[slim ? 'text-xs' : 'text-sm', { 'opacity-50': item.disabled || (place > reached && !free) }]">
                    <span class="flex-center shrink-0 rounded-full border-2 font-semibold transition-300" :class="[
                        slim ? 'size-6 text-2xs' : 'size-8 text-xs',
                        place <= index ? 'border-UI-primary-light dark:border-UI-primary-dark' : 'border-UI-bg-dark/25 dark:border-UI-bg-light/25',
                        place < index ? 'bg-UI-primary-light dark:bg-UI-primary-dark text-UI-text-light dark:text-UI-text-dark' : '',
                    ]">
                        <Icon v-if="place < index" name="tabler:check" aria-hidden="true"/>
                        <Icon v-else-if="item.icon" :name="item.icon" :class="slim ? 'text-sm' : 'text-base'" aria-hidden="true"/>
                        <template v-else>{{ place + 1 }}</template>
                    </span>
                    <!-- where there is no room only the current one has its title -->
                    <span class="truncate" :class="place === index ? 'font-semibold' : 'hidden @2xl:inline'">{{ item.title }}</span>
                </button>
            </li>
        </ol>

        <!-- CONTENT -->
        <MotionSwap :swap-key="current?.value ?? ''" :direction="direction" :effect="effect" keep to-top :swipe="swipe" :announce="progressText" @swipe="onSwipe">
            <template v-for="(_, name) in $slots" :key="name" #[name]="scope"><slot :name="name" v-bind="scope"/></template>
        </MotionSwap>

        <!-- BACK AND NEXT -->
        <MotionCollapse :expanded="!!error"><p role="alert" class="text-xs text-UI-error-light dark:text-UI-error-dark">{{ error }}</p></MotionCollapse>
        <div v-if="!hideButtons" class="flex items-center justify-between gap-2">
            <ButtonsButton :slim="slim" outline :disabled="backIndex < 0 || isChecking" @click="back">{{ backText || $t('ui.steps.back') }}</ButtonsButton>
            <ButtonsButton :slim="slim" :disabled="isChecking" @click="next"><MotionSwapText :text="nextIndex < 0 ? finishText || $t('ui.steps.finish') : nextText || $t('ui.steps.next')"/></ButtonsButton>
        </div>
    </div>
</template>
