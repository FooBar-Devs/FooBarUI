<!-- @version 1.0.0 (ButtonsCopyButton, see utils/componentVersions.ts) -->
<script setup lang="ts">
    // A button that copies a text or an image and says so on itself, with no popup (for a menu or a command: copyText)
    import type { ButtonColor } from '../Button.vue';

    const props = defineProps({
        // what to copy
        text:        { type: [String, Function] as PropType<string | (() => string | Promise<string>)>, default: '', required: false }, // the text, or a function that gives it at the click (also later: a promise)
        html:        { type: [String, Function] as PropType<string | (() => string | Promise<string>)>, default: '', required: false }, // the same text formatted, for Word or an e-mail
        image:       { type: String,  default: '',    required: false },    // the address of an image to copy instead of a text
        secret:      { type: Boolean, default: false, required: false },    // a password or a token: never shown, also not in the dialog for Ctrl+C

        // texts
        label:       { type: String,  default: '',    required: false },    // 'Kopiraj' by default; the tooltip of an icon-only button
        copiedLabel: { type: String,  default: '',    required: false },    // 'Kopirano' by default
        tip:         { type: String,  default: '',    required: false },    // tooltip (icon-only: the label)

        // look
        icon:        { type: Boolean, default: false, required: false },    // only the icon
        bare:        { type: Boolean, default: false, required: false },    // only the icon, without a button around it (next to a value in a line)
        color:       { type: String as PropType<ButtonColor>, default: 'primary', required: false },
        stateColor:  { type: Boolean, default: false, required: false },    // green once copied, red when it did not work
        outline:     { type: Boolean, default: false, required: false },
        slim:        { type: Boolean, default: false, required: false },
        disabled:    { type: Boolean, default: false, required: false },    // also while there is nothing to copy
    });

    const emit = defineEmits<{
        (e: 'copied', text: string): void;          // '' for an image
        (e: 'failed', result: CopyResult): void;    // status: empty, blocked or failed (with its error)
    }>();

    const { t } = useI18n();
    const { copy, copyImage, state } = useCopy();

    const iconOnly = computed(() => props.icon || props.bare);
    const isDisabled = computed(() => props.disabled || (!props.image && !props.text));

    const idleLabel = computed(() => props.label || t('ui.copy.copy'));
    const stateLabel = computed(() => state.value === 'copied' ? props.copiedLabel || t('ui.copy.copied') : state.value === 'failed' ? t('ui.copy.failed') : '');
    const tipText = computed(() => props.tip || (iconOnly.value ? stateLabel.value || idleLabel.value : ''));

    const STATE_ICONS: Record<CopyState, string> = { idle: 'tabler:copy', busy: 'tabler:loader-2', copied: 'tabler:check', failed: 'tabler:x' };
    const iconClass = computed(() => [props.slim || props.bare ? '' : 'text-lg', state.value === 'busy' ? 'animate-spin' : ''].join(' '));

    const shownColor = computed<ButtonColor>(() => {
        if (!props.stateColor) return props.color;
        return state.value === 'copied' ? 'confirm' : state.value === 'failed' ? 'error' : props.color;
    });

    // Copies the image or the text and tells the parent how it went
    async function onClick(): Promise<void> {
        const result = props.image
            ? await copyImage(props.image)
            : await copy(props.text, { html: props.html || undefined, secret: props.secret });
        if (!result) return;
        if (result.status === 'copied') emit('copied', result.text);
        else emit('failed', result);
    }
</script>

<template>
    <!-- BARE -->
    <button v-if="bare" type="button" :disabled="isDisabled" :aria-label="idleLabel" v-tip="tipText"
        class="flex-center shrink-0 rounded opacity-50 not-disabled:hover:opacity-100 focus-visible:opacity-100 disabled:opacity-25 disabled:cursor-not-allowed
            transition-150 cursor-pointer outline-none focus-visible:outline-2 focus-visible:outline-offset-2
            focus-visible:outline-UI-primary-light dark:focus-visible:outline-UI-primary-dark"
        @click="onClick">
        <MotionSwapText :icon="STATE_ICONS[state]" :icon-class="iconClass" effect="zoom" class="text-sm"/>
        <span class="sr-only" role="status">{{ stateLabel }}</span>
    </button>

    <!-- BUTTON -->
    <ButtonsButton v-else :icon="icon" :slim="slim" :outline="outline" :color="shownColor" :disabled="isDisabled"
        :aria-label="icon ? idleLabel : undefined" v-tip="tipText" @click="onClick">
        <template v-if="icon">
            <MotionSwapText :icon="STATE_ICONS[state]" :icon-class="iconClass" effect="zoom" class="text-base"/>
            <span class="sr-only" role="status">{{ stateLabel }}</span>
        </template>
        <MotionSwapText v-else live :icon="STATE_ICONS[state]" :icon-class="`text-base ${iconClass}`" :text="stateLabel || idleLabel"/>
    </ButtonsButton>
</template>
