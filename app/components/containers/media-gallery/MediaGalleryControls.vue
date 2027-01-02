<!-- @version-of ContainersMediaGallery (versioned with its parent, see utils/componentVersions.ts) -->
<script setup lang="ts">
    // What is under the carousel of ContainersMediaGallery: pause, previous, dots, where it is, next (as set)
    const props = defineProps({
        // where it is
        index:    { type: Number,  required: true },                    // the first one in view
        places:   { type: Number,  required: true },                    // how many places the carousel can stop at
        text:     { type: String,  default: '',    required: false },   // "2 / 5"
        total:    { type: Number,  default: 0,     required: false },   // how many there are (the counter's width)

        // what is shown
        arrows:   { type: Boolean, default: false, required: false },
        dots:     { type: Boolean, default: false, required: false },
        counter:  { type: Boolean, default: false, required: false },
        loop:     { type: Boolean, default: false, required: false },   // the arrows go round the ends

        // turning by itself
        autoplay: { type: Boolean, default: false, required: false },   // it can turn: the pause button
        stopped:  { type: Boolean, default: false, required: false },   // stopped with the button
        turning:  { type: Boolean, default: false, required: false },   // turns now: the counter is not read out
    });

    const emit = defineEmits<{
        (e: 'step', by: number): void;
        (e: 'go', position: number): void;
        (e: 'toggle'): void;
    }>();

    const MAX_DOTS = 9; // more places: only the dots around the current one, smaller towards the hidden ones

    // as wide as its widest text, so nothing around it moves
    const counterStyle = computed(() => ({ minWidth: `${String(props.total).length * 2 + 3}ch` }));
    const shownDots = computed(() => {
        const length = Math.min(MAX_DOTS, props.places);
        const first = Math.min(props.places - length, Math.max(0, props.index - Math.floor(length / 2)));
        return Array.from({ length }, (_, at) => ({
            position: first + at,
            small: (at === 0 && first > 0) || (at === length - 1 && first + length < props.places),
        }));
    });
</script>

<template>
    <div class="flex items-center justify-center gap-2" role="group" :aria-label="$t('ui.gallery.carousel')">
        <!-- PAUSE -->
        <ButtonsButton v-if="autoplay" icon slim outline color="neutral" :aria-label="stopped ? $t('ui.gallery.resume') : $t('ui.gallery.pause')"
            v-tip="stopped ? $t('ui.gallery.resume') : $t('ui.gallery.pause')" @click="emit('toggle')">
            <MotionSwapText :icon="stopped ? 'tabler:player-play' : 'tabler:player-pause'" effect="zoom" class="text-base"/>
        </ButtonsButton>

        <!-- PREVIOUS -->
        <ButtonsButton v-if="arrows" icon slim outline color="neutral" :disabled="!loop && index === 0"
            :aria-label="$t('ui.gallery.previous')" v-tip="$t('ui.gallery.previous')" @click="emit('step', -1)">
            <Icon name="tabler:chevron-left" class="text-base" aria-hidden="true"/>
        </ButtonsButton>

        <!-- DOTS -->
        <div v-if="dots" class="flex items-center gap-1.5">
            <button v-for="{ position, small } in shownDots" :key="position" type="button"
                class="size-2 rounded-full cursor-pointer outline-none transition-150
                    focus-visible:ring-2 focus-visible:ring-UI-primary-light dark:focus-visible:ring-UI-primary-dark"
                :class="[
                    { 'scale-60': small },
                    position === index ? 'bg-UI-primary-light dark:bg-UI-primary-dark'
                        : 'bg-UI-bg-dark/25 dark:bg-UI-bg-light/25 hover:bg-UI-bg-dark/50 dark:hover:bg-UI-bg-light/50',
                ]"
                :aria-label="$t('ui.gallery.show', { n: position + 1 })" :aria-current="position === index" @click="emit('go', position)"/>
        </div>

        <!-- WHERE IT IS -->
        <span v-if="counter" class="text-2xs text-center tabular-nums opacity-60" :style="counterStyle" :aria-live="turning ? 'off' : 'polite'">{{ text }}</span>

        <!-- NEXT -->
        <ButtonsButton v-if="arrows" icon slim outline color="neutral" :disabled="!loop && index === places - 1"
            :aria-label="$t('ui.gallery.next')" v-tip="$t('ui.gallery.next')" @click="emit('step', 1)">
            <Icon name="tabler:chevron-right" class="text-base" aria-hidden="true"/>
        </ButtonsButton>
    </div>
</template>
