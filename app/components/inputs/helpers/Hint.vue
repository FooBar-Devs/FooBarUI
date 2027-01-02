<!-- @version 1.2.0 (InputsHelpersHint, see utils/componentVersions.ts) -->
<script setup lang="ts">
    const props = defineProps({
        hint:         { type: String,  default: "",     required: false },               // helper text under the input
        hintAbsolute: { type: Boolean, default: false,  required: false },               // overlays below the input (fades) instead of pushing layout
        position:     { type: String as PropType<'left' | 'right'>, default: "left", required: false }, // text side
        slim:         { type: Boolean, default: false,  required: false },               // input size variant (spacing)
        appear:       { type: Boolean, default: false,  required: false },               // opens with the animation when it is mounted with a hint
    });

    const slots = useSlots();

    // text or slot content counts
    const visible = computed(() => isNonEmptyString(props.hint) || !!slots.default);

    // last non-empty hint: stays visible while the box collapses/fades out
    const shownHint = ref(props.hint);
    watch(() => props.hint, (hint) => { if (hint) shownHint.value = hint; });
</script>

<template>
    <!-- NON-ABSOLUTE: same box model as the (non-absolute) error message, so both sit on one line -->
    <MotionCollapse v-if="!hintAbsolute" :expanded="visible" :appear="appear" class="text-xs -mb-1"
        :class="[
            position === 'left' ? 'text-left ml-1.5' : 'text-right mr-1.5',
            slim ? 'mt-px' : 'mt-0.75',
        ]">
        <div class="-mt-0.5 opacity-75">
            {{ visible ? hint : shownHint }}
            <slot/>
        </div>
    </MotionCollapse>

    <!-- ABSOLUTE: overlays below the input like the absolute error message (same offset), fades -->
    <div v-else class="absolute text-xs transition-opacity duration-300 ease-in-out"
        :style="{ top: slim ? 'calc(100% + 0.2rem)' : 'calc(100% + 0.3rem)' }"
        :class="[
            visible ? 'opacity-75' : 'opacity-0 pointer-events-none',
            position === 'left' ? 'text-left left-1.5' : 'text-right right-1.5',
        ]">
        {{ visible ? hint : shownHint }}
        <slot/>
    </div>
</template>
