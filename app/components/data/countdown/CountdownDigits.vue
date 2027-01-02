<!-- @version-of DataCountdown (versioned with its parent, see utils/componentVersions.ts) -->
<script setup lang="ts">
    // A time whose digits slide when they change. All digits take the same room (not every font has such), so the time does not
    // tremble. They are counted from the end and keep their places when the text gets shorter
    const props = defineProps({
        text:     { type: String,  default: '',   required: false }, // the time
        animated: { type: Boolean, default: true, required: false }, // false: digits change at once
    });

    const characters = computed(() => [...props.text].map((character, index, all) => ({ character, place: all.length - index })));
</script>

<template>
    <span class="inline-flex">
        <span v-for="{ character, place } in characters" :key="place" class="relative grid justify-items-center overflow-hidden whitespace-pre">
            <!-- room for any digit -->
            <span v-if="/\d/.test(character)" class="invisible col-start-1 row-start-1">0</span>

            <Transition name="digit" :css="animated">
                <span :key="character" class="col-start-1 row-start-1">{{ character }}</span>
            </Transition>
        </span>
    </span>
</template>

<style scoped>
    /* the old digit leaves upwards, over the new one that comes from below */
    .digit-enter-active, .digit-leave-active { transition: transform 250ms ease-out, opacity 250ms ease-out; }
    .digit-enter-from { transform: translateY(70%); opacity: 0; }
    .digit-leave-to { transform: translateY(-70%); opacity: 0; }

    @media (prefers-reduced-motion: reduce) {
        .digit-enter-active, .digit-leave-active { transition: none; }
    }
</style>
