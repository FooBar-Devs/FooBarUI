<!-- @version 2.1.0 (InputsHelpersErrorMessage, see utils/componentVersions.ts) -->
<script setup lang="ts">
    const props = defineProps({
        errorMessage:  { type: String,  default: "",    required: false }, // validation/error text to display
        errorAbsolute: { type: Boolean, default: false, required: false }, // switch between layout modes
        slim:          { type: Boolean, default: false, required: false }, // input size variant (affects absolute positioning)

        // position of error message relative to input (left or right)
        errorPosition: { type: String as PropType<ErrorPosition>, default: "right", required: false },
        // optional style override for error message container
        errorStyle:    { type: String, default: '', required: false },

        appear:        { type: Boolean, default: false, required: false }, // opens with the animation when it is mounted with a message
    });

    // last non-empty message: stays visible while the box collapses/fades out
    const shownMessage = ref(props.errorMessage);
    watch(() => props.errorMessage, (message) => { if (message) shownMessage.value = message; });

    const visible = computed(() => !!props.errorMessage);
</script>

<template>
    <!-- NON-ABSOLUTE ERROR MODE (pushes layout: opens and closes with its height) -->
    <MotionCollapse v-if="!errorAbsolute" :expanded="visible" :appear="appear" aria-live="polite"
        class="text-UI-error-light dark:text-UI-error-dark text-xs -mb-1"
        :style="errorStyle"
        :class="[
            errorPosition === 'left' ? 'text-left ml-1.5' : 'text-right mr-1.5',
            slim ? 'mt-px' : 'mt-0.75'
        ]">
        <div class="-mt-0.5">{{ visible ? errorMessage : shownMessage }}</div>
    </MotionCollapse>

    <!-- ABSOLUTE ERROR MODE (overlays below the input, fades) -->
    <div v-else aria-live="polite"
        class="absolute text-UI-error-light dark:text-UI-error-dark text-xs transition-opacity duration-300 ease-in-out"
        :style="[errorStyle, { top: slim ? 'calc(100% + 0.2rem)' : 'calc(100% + 0.3rem)' }]"
        :class="[
            visible ? 'opacity-100' : 'opacity-0 pointer-events-none',
            errorPosition === 'left' ? 'text-left left-1.5' : 'text-right right-1.5',
        ]">

        <div>{{ visible ? errorMessage : shownMessage }}</div>

    </div>
</template>
