<!-- @version 0.1.0 (MotionSwap, work in progress, see utils/componentVersions.ts) -->
<script setup lang="ts">
    // Swaps its content with an animation when swapKey changes: the old one fades out, the new one in, and the height
    // moves from one to the other, so what is below does not jump
    defineProps({
        swapKey: { type: [String, Number], required: true }, // a new value means new content
    });

    const container = ref<HTMLElement | null>(null);
    const reduced = usePreferredReducedMotion();

    // The old content starts to leave: it can't be used any more, and the height is held
    function beforeLeave(element: Element): void {
        (element as HTMLElement).inert = true;
        if (container.value) container.value.style.height = `${container.value.getBoundingClientRect().height}px`;
    }

    // The new content is in the page: the height moves to its own
    function enter(element: Element): void {
        (element as HTMLElement).inert = false;
        if (container.value) container.value.style.height = `${element.getBoundingClientRect().height}px`;
    }

    // The swap is over: the height follows the content again
    function settled(): void {
        if (container.value) container.value.style.height = '';
    }
</script>

<template>
    <div ref="container" class="relative min-w-0 overflow-hidden transition-[height] duration-300 ease-[cubic-bezier(0.22,0.75,0.2,1)] motion-reduce:transition-none">
        <Transition mode="out-in" :duration="reduced === 'reduce' ? 0 : { enter: 300, leave: 150 }"
            enter-active-class="transition-[opacity,transform] duration-300 ease-out motion-reduce:transition-none"
            enter-from-class="opacity-0 translate-y-1" enter-to-class="opacity-100 translate-y-0"
            leave-active-class="absolute inset-x-0 top-0 transition-[opacity,transform] duration-150 ease-in motion-reduce:transition-none"
            leave-from-class="opacity-100 translate-y-0" leave-to-class="opacity-0 -translate-y-1"
            @before-leave="beforeLeave" @enter="enter" @after-enter="settled" @enter-cancelled="settled">
            <div :key="swapKey" class="w-full min-w-0"><slot/></div>
        </Transition>
    </div>
</template>
