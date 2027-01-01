<!-- @version 1.0.0 (TextPing, see utils/componentVersions.ts) -->
<script lang="ts">
    // module-level: built once for all instances
    const PING_COLORS = {
        primary:   'bg-UI-primary-light dark:bg-UI-primary-dark',
        secondary: 'bg-UI-secondary-light dark:bg-UI-secondary-dark',
        confirm:   'bg-UI-confirm-light dark:bg-UI-confirm-dark',
        warning:   'bg-UI-warning-light dark:bg-UI-warning-dark',
        error:     'bg-UI-error-light dark:bg-UI-error-dark',
    };
    // outline: the edge and the content take the colour, the inside is the background
    const PING_OUTLINE_COLORS = {
        primary:   'text-UI-primary-light dark:text-UI-primary-dark',
        secondary: 'text-UI-secondary-light dark:text-UI-secondary-dark',
        confirm:   'text-UI-confirm-light dark:text-UI-confirm-dark',
        warning:   'text-UI-warning-light dark:text-UI-warning-dark',
        error:     'text-UI-error-light dark:text-UI-error-dark',
    };
    // corners of the positioned parent, or in the text; a mark with content is centred near the corner, so a wide one covers less
    const PING_POSITIONS = {
        'top-right':    { dot: 'absolute -top-0.5 -right-0.5',   content: 'absolute top-0.5 right-0.5 -translate-y-1/2 translate-x-1/2' },
        'top-left':     { dot: 'absolute -top-0.5 -left-0.5',    content: 'absolute top-0.5 left-0.5 -translate-y-1/2 -translate-x-1/2' },
        'bottom-right': { dot: 'absolute -bottom-0.5 -right-0.5', content: 'absolute bottom-0.5 right-0.5 translate-y-1/2 translate-x-1/2' },
        'bottom-left':  { dot: 'absolute -bottom-0.5 -left-0.5',  content: 'absolute bottom-0.5 left-0.5 translate-y-1/2 -translate-x-1/2' },
        'inline':       { dot: 'relative align-middle',          content: 'relative align-middle' },
    };

    export type PingColor = keyof typeof PING_COLORS;
    export type PingPosition = keyof typeof PING_POSITIONS;
</script>

<script setup lang="ts">
    // A mark that points to something new: a dot, a number, an icon or a short text, with an expanding ring (none when
    // motion is reduced). With a slot it wraps the content and sits on its corner; without one its parent is relative
    defineOptions({ inheritAttrs: false });

    const props = defineProps({
        // content (none: a dot)
        count:    { type: Number as PropType<number | null>, default: null, required: false },       // a number; at 0 the mark is hidden
        max:      { type: Number,  default: 99,    required: false },                                // a greater count shows as "99+"
        icon:     { type: String,  default: '',    required: false },                                // leading Iconify icon
        text:     { type: String,  default: '',    required: false },                                // a short text (NEW), when there is no count

        // look
        color:    { type: String as PropType<PingColor>, default: 'primary', required: false },      // theme colour
        outline:  { type: Boolean, default: false, required: false },                                // hollow: a coloured edge and content instead of a fill
        position: { type: String as PropType<PingPosition>, default: 'top-right', required: false }, // corner of the content or parent, or inline
        slim:     { type: Boolean, default: false, required: false },                                // compact size
        border:   { type: Boolean, default: false, required: false },                                // thin edge in the background colour, to stand out on a fill

        // behaviour
        pulse:    { type: [Boolean, Number], default: true, required: false },                       // the ring: always, never (false), or this many times
        strong:   { type: Boolean, default: false, required: false },                                // a stronger signal: the ring goes further, in two waves
        show:     { type: Boolean, default: true,  required: false },                                // appears and disappears with a short animation
        label:    { type: String,  default: '',    required: false },                                // what it means, for screen readers ('' = decorative)
        tip:      { type: Boolean, default: false, required: false },                                // the label as a tooltip on the mark
    });

    const slots = useSlots();
    const [DefineMark, ReuseMark] = createReusableTemplate(); // one mark for both uses

    const visible = computed(() => props.show && (props.count === null || props.count > 0));

    // The number or the text in the mark. While it fades out at 0 it keeps the last number
    const lastCount = ref(props.count);
    watch(() => props.count, (count) => { if (count !== 0) lastCount.value = count; });
    const content = computed(() => {
        if (lastCount.value === null) return props.text;
        return lastCount.value > props.max ? `${props.max}+` : String(lastCount.value);
    });
    const hasContent = computed(() => !!content.value || !!props.icon);

    // "New messages: 3"
    const fullLabel = computed(() => props.label && content.value ? `${props.label}: ${content.value}` : props.label);

    // A fill, or an edge in the same colour (thicker on the bare dot, so it is still seen)
    const edge = computed(() => `${PING_OUTLINE_COLORS[props.color]} border-current ${hasContent.value || props.slim ? 'border' : 'border-2'}`);

    const pulses = computed(() => props.pulse === true ? 'infinite' : Number(props.pulse));

    // How far the ring goes: less around content, which is bigger than a dot
    const ringScale = computed(() => hasContent.value ? (props.strong ? 2.1 : 1.6) : (props.strong ? 3.25 : 2));

    // With a tooltip the mark takes the pointer, so a click on it is passed to the wrapped content
    const passClick = (event: MouseEvent) => {
        const target = slots.default && (event.currentTarget as HTMLElement).previousElementSibling;
        if (!(target instanceof HTMLElement)) return;
        event.stopPropagation();
        target.click();
    };
</script>

<template>
    <!-- THE MARK: on the corner of the wrapped content, or on its own -->
    <DefineMark>
        <Transition appear enter-active-class="transition-150 ease-out" leave-active-class="transition-150 ease-in"
            enter-from-class="opacity-0 scale-0" leave-to-class="opacity-0 scale-0">
            <span v-if="visible" v-bind="$slots.default ? {} : $attrs" v-tip="tip ? fullLabel : ''"
                class="inline-flex items-center justify-center shrink-0"
                :class="[
                    // a dot, or as wide as its content
                    hasContent ? PING_POSITIONS[position].content : PING_POSITIONS[position].dot,
                    hasContent ? (slim ? 'min-h-3.5 min-w-3.5' : 'min-h-4.5 min-w-4.5') : (slim ? 'size-1.5' : 'size-2'),
                    tip && fullLabel ? 'cursor-default' : 'pointer-events-none',
                ]"
                :role="fullLabel ? 'img' : undefined" :aria-label="fullLabel || undefined" :aria-hidden="fullLabel ? undefined : true"
                @click="passClick">
                <!-- RING: starts again when the content changes, so a limited one pulses for every new number -->
                <template v-if="pulses">
                    <span v-for="wave in (strong ? 2 : 1)" :key="`${content}-${wave}`" class="ping-ring absolute inset-0 rounded-full"
                        :class="[outline ? edge : PING_COLORS[color], { 'ping-ring-strong': strong }]"
                        :style="{ animationIterationCount: pulses, '--ping-scale': ringScale, animationDelay: `${(wave - 1) * 0.35}s` }"/>
                </template>

                <!-- BODY -->
                <span class="relative flex items-center justify-center gap-0.5 min-w-full min-h-[inherit] rounded-full
                    font-semibold leading-none whitespace-nowrap tabular-nums"
                    :class="[
                        // filled or hollow
                        outline ? [edge, 'bg-UI-bg-light dark:bg-UI-bg-dark'] : [PING_COLORS[color], 'text-UI-text-light dark:text-UI-text-dark'],
                        // room around the content (the outline's edge takes a part of it)
                        content ? (slim ? (outline ? 'px-0.5' : 'px-0.75') : (outline ? 'px-1' : 'px-1.25')) : '',
                        hasContent ? '' : 'min-h-full',
                        { 'ring-2 ring-UI-bg-light dark:ring-UI-bg-dark': border },
                    ]">
                    <Icon v-if="icon" :name="icon" aria-hidden="true" class="shrink-0" :class="slim ? 'text-2xs' : 'text-sm'"/>
                    <span v-if="content" class="ping-text" :class="{ 'ping-text-slim': slim }">{{ content }}</span>
                </span>
            </span>
        </Transition>
    </DefineMark>

    <span v-if="$slots.default" v-bind="$attrs" class="relative inline-flex w-fit" :class="{ 'items-center gap-2': position === 'inline' }">
        <slot/>
        <ReuseMark/>
    </span>
    <ReuseMark v-else/>
</template>

<style scoped>
    /* smaller than the text scale goes, but it follows the chosen size too. The box is cut to the capitals, so the text is
       in the middle in every font */
    .ping-text { font-size: calc(0.6rem * var(--font-scale, 1)); text-box: trim-both cap alphabetic; }
    .ping-text-slim { font-size: calc(0.525rem * var(--font-scale, 1)); }

    /* opacity 0 at the end: a limited ring stays hidden when it is done */
    .ping-ring { opacity: 0; animation: ping-ring 1s cubic-bezier(0, 0, 0.2, 1) infinite; }
    .ping-ring-strong { --ping-opacity: 1; animation-duration: 1.4s; }
    @keyframes ping-ring {
        from      { transform: scale(1); opacity: var(--ping-opacity, 0.75); }
        75%, 100% { transform: scale(var(--ping-scale)); opacity: 0; }
    }
    @media (prefers-reduced-motion: reduce) { .ping-ring { display: none; } }
    :global(.no-motion .ping-ring) { display: none; }
</style>
