<!-- @version 1.2.0 (InputsHelpersMessages, see utils/componentVersions.ts) -->
<script setup lang="ts">
    defineOptions({ inheritAttrs: false }); // classes and styles go to the line itself

    const props = defineProps({
        inputId:       { type: String,  default: "",    required: false }, // id of the input: hint gets <inputId>-hint, error <inputId>-error
        slim:          { type: Boolean, default: false, required: false }, // input size variant

        // hint (text or #hint slot)
        hint:          { type: String,  default: "",    required: false }, // helper text under the input
        hintAbsolute:  { type: Boolean, default: false, required: false }, // hint overlays below instead of pushing layout

        // error message
        errorMessage:  { type: String,  default: "",    required: false }, // validation error message
        errorAbsolute: { type: Boolean, default: false, required: false }, // error overlays below instead of pushing layout
        errorPosition: { type: String as PropType<ErrorPosition>, default: "right", required: false }, // error side, the hint takes the other side
        errorStyle:    { type: String,  default: "",    required: false }, // optional style override for the error container

        // both
        messagesAbsolute: { type: Boolean, default: false, required: false }, // hint and error both overlay (= hintAbsolute + errorAbsolute)
    });

    const slots = useSlots();

    const hasHint = computed(() => isNonEmptyString(props.hint) || !!slots.hint);
    const hasError = computed(() => isNonEmptyString(props.errorMessage));
    const isShown = computed(() => hasHint.value || hasError.value);

    // what stands in the line: while it closes, still the last messages
    const isMounted = useMounted();
    const isLineOpen = ref(isShown.value); // a message that joins an open line opens on its own
    const shown = ref({ hint: props.hint, error: props.errorMessage });
    watch(() => [props.hint, props.errorMessage], () => { if (isShown.value) shown.value = { hint: props.hint, error: props.errorMessage }; });

    // a message that was there once stays mounted, so it can also close; they take part in the line only while they are shown
    const isHintShown = computed(() => isNonEmptyString(shown.value.hint) || !!slots.hint);
    const isErrorShown = computed(() => isNonEmptyString(shown.value.error));
    const used = ref({ line: isShown.value, hint: isHintShown.value, error: isErrorShown.value });
    watch([isShown, isHintShown, isErrorShown], ([line, hint, error]) => {
        used.value = { line: used.value.line || line, hint: used.value.hint || hint, error: used.value.error || error };
    });
    const hintPosition = computed(() => props.errorPosition === 'left' ? 'right' : 'left');

    const hintAbs = computed(() => props.hintAbsolute || props.messagesAbsolute);
    const errorAbs = computed(() => props.errorAbsolute || props.messagesAbsolute);

    // hint and error visible on the same line: each gets half (in flow: the hint shrinks; absolute: both are capped)
    const sharing = computed(() => isHintShown.value && isErrorShown.value);
</script>

<template>
    <!-- opens and closes the whole line with its height; before the first message there is nothing in the page -->
    <MotionCollapse v-if="used.line" :expanded="isShown" :appear="isMounted" render="open" @opened="isLineOpen = true" @closed="isLineOpen = false">

        <!-- hint and error share one line on opposite sides (not positioned, so absolute ones still anchor to the field).
             An absolute message sits right under the field when the other one is absolute too (or absent),
             otherwise below the in-flow one (clear of it). -->
        <div v-bind="$attrs" class="flex items-start gap-2" :class="[
                { 'flex-row-reverse' : errorPosition === 'left' },
            ]">

            <!-- HINT -->
            <InputsHelpersHint v-if="used.hint" :id="inputId ? `${inputId}-hint` : undefined"
                :appear="isLineOpen" :hint="shown.hint" :hint-absolute="hintAbs" :slim="slim" :position="hintPosition"
                class="min-w-0 transition-[max-width] duration-300"
                :class="hintAbs
                    ? [(!isErrorShown || errorAbs) && '-mt-1', sharing && errorAbs ? 'max-w-[calc(50%-0.75rem)]' : 'max-w-[calc(100%-0.75rem)]']
                    : (sharing && !errorAbs ? 'max-w-1/2' : 'max-w-full')">
                <template v-if="$slots.hint" #default><slot name="hint"/></template>
            </InputsHelpersHint>

            <!-- ERROR MESSAGE -->
            <InputsHelpersErrorMessage v-if="used.error" :id="inputId ? `${inputId}-error` : undefined" class="flex-1 min-w-0"
                :class="errorAbs && [
                    (!isHintShown || hintAbs) && '-mt-1',
                    sharing && hintAbs && 'max-w-[calc(50%-0.75rem)]',
                ]"
                :appear="isLineOpen" :error-message="shown.error" :error-absolute="errorAbs"
                :error-position="errorPosition" :error-style="errorStyle" :slim="slim"/>

        </div>
    </MotionCollapse>
</template>
