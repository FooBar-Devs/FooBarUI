<!-- @version-of ButtonsCopyButton (versioned with its parent, see utils/componentVersions.ts) -->
<script setup lang="ts">
    // The selected text in the dialog for copying by hand (utils/clipboard.ts). Copying closes the dialog
    const props = defineProps({
        modelValue:  { type: Boolean, default: false, required: false },    // it was copied
        text:        { type: String,  default: '',    required: false },
        html:        { type: String,  default: '',    required: false },    // the same text formatted
        secret:      { type: Boolean, default: false, required: false },    // dots instead of the text
        name:        { type: String,  default: '',    required: false },
        label:       { type: String,  default: '',    required: false },
        description: { type: String,  default: '',    required: false },
    });

    const emit = defineEmits<{ (e: 'update:modelValue', value: boolean): void }>();

    // a fixed number of dots: the length of a password is not shown either
    const shown = computed(() => props.secret ? '•'.repeat(12) : props.text);

    // Everything is selected whenever the field gets the focus
    const selectAll = (event: Event) => (event.target as HTMLTextAreaElement).select();

    // Puts the whole text into the clipboard (the field may show dots, or only a part is selected) and closes the dialog
    function onCopy(event: ClipboardEvent): void {
        if (!event.clipboardData) return;
        event.preventDefault();
        event.clipboardData.setData('text/plain', props.text);
        if (props.html) event.clipboardData.setData('text/html', props.html);
        emit('update:modelValue', true);
        answerPrompt(true, { copied: true });
    }
</script>

<template>
    <InputsTextArea :name="name" :label="label" :description="description" :model-value="shown" readonly slim auto-grow :max-lines="8" :maxlength="-1"
        :aria-label="label || $t('ui.copy.manualTitle')" @focus="selectAll" @click="selectAll" @copy="onCopy"/>
</template>
