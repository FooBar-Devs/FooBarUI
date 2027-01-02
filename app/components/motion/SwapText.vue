<!-- @version 1.1.0 (MotionSwapText, see utils/componentVersions.ts) -->
<script setup lang="ts">
    // A word, a number or an icon in a line or a button that changes smoothly, with its width: Save ⇒ Saved
    const props = defineProps({
        text:      { type: [String, Number] as PropType<string | number>, default: '', required: false }, // a new text moves in
        icon:      { type: String,  default: '',      required: false },                                  // before the text
        iconClass: { type: String,  default: '',      required: false },                                  // classes of the icon, e.g. its size: text-base
        effect:    { type: String as PropType<SwapEffect>, default: 'slide', required: false },           // slide, fade, zoom, flip or none
        direction: { type: String as PropType<SwapDirection>, default: 'auto', required: false },         // forward (upwards) or back; auto: a smaller number goes back
        duration:  { type: Number,  default: 250,     required: false },                                  // ms
        live:      { type: Boolean, default: false,   required: false },                                  // screen readers say the new text
    });

    const swapKey = computed(() => `${props.icon}|${props.text}`);

    // numbers go up or down by their size
    const way = ref<SwapDirection>('forward');
    watch(() => props.text, (text, previous) => { way.value = swapDirection(text, previous) < 0 ? 'back' : 'forward'; });
</script>

<template>
    <MotionSwap :swap-key="swapKey" inline vertical together :effect="effect" :direction="direction === 'auto' ? way : direction" :duration="duration" focus="never" :announce="live ? String(text) : ''">
        <span class="flex items-center gap-1.5 whitespace-nowrap">
            <Icon v-if="icon" :name="icon" class="shrink-0" :class="iconClass" aria-hidden="true"/><slot :text="text"><span v-if="text !== ''">{{ text }}</span></slot>
        </span>
    </MotionSwap>
</template>
