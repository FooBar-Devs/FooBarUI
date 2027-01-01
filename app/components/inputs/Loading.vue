<!-- @version 0.1.0 (InputsLoading, work in progress, see utils/componentVersions.ts) -->
<script setup lang="ts">
    // Swaps its content (usually a button) for a spinner in the same place while something is being saved or loaded
    defineProps({
        updating: { type: Boolean, required: true }, // shows the spinner instead of the content
    });
</script>

<template>
    <div class="relative">            
        <div :class="updating ? 'pointer-events-none opacity-0 scale-50' : 'delay-500'" class="transition-300">
            <slot/>
        </div>
        <div :class="updating ? 'delay-500' : 'opacity-0 scale-0'" class="absolute-center flex-center text-2xl pointer-events-none transition-300">
            <Icon name="tabler:loader-2" class="mr-2 animate-spin motion-reduce:animate-none"/>
        </div>           
    </div>
</template>
