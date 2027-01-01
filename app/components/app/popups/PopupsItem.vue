<!-- @version-of AppPopups (versioned with its parent, see utils/componentVersions.ts) -->
<script lang="ts">
    // icon and colours per popup type (module-level: built once)
    const POPUP_STYLE: Record<T_PopupTypes, { icon: string; accent: string; border: string; bar: string }> = {
        success: {
            icon: 'tabler:circle-check',
            accent: 'text-UI-confirm-light dark:text-UI-confirm-dark',
            border: 'border-UI-confirm-light/60 dark:border-UI-confirm-dark/60',
            bar: 'bg-UI-confirm-light dark:bg-UI-confirm-dark',
        },
        error: {
            icon: 'tabler:alert-circle',
            accent: 'text-UI-error-light dark:text-UI-error-dark',
            border: 'border-UI-error-light/60 dark:border-UI-error-dark/60',
            bar: 'bg-UI-error-light dark:bg-UI-error-dark',
        },
        warning: {
            icon: 'tabler:alert-triangle',
            accent: 'text-UI-warning-light dark:text-UI-warning-dark',
            border: 'border-UI-warning-light/60 dark:border-UI-warning-dark/60',
            bar: 'bg-UI-warning-light dark:bg-UI-warning-dark',
        },
        info: {
            icon: 'tabler:info-circle',
            accent: 'text-UI-primary-light dark:text-UI-primary-dark',
            border: 'border-UI-primary-light/60 dark:border-UI-primary-dark/60',
            bar: 'bg-UI-primary-light dark:bg-UI-primary-dark',
        },
    };
</script>

<script setup lang="ts">
    // One popup (toast). AppPopups renders the live ones; the debugger shows the history with it.
    const props = defineProps({
        popup:       { type: Object as PropType<Pick<PopupItem, 'type' | 'message'> & Partial<Omit<PopupItem, 'type' | 'message'>>>, required: true }, // a PopupItem, or just { type, message }
        dismissible: { type: Boolean, default: false, required: false }, // x button (emits dismiss), the time-left bar, its undo and action
        detailed:    { type: Boolean, default: false, required: false }, // the debugger shows the details itself: no details button here
    });

    const emit = defineEmits<{
        (e: 'dismiss'): void;
    }>();

    const globalStore = useGlobalStore();
    const { t } = useI18n();

    // the admin opened the short details on the popup
    const detailsOpen = ref(false);

    const style = computed(() => POPUP_STYLE[props.popup.type] ?? POPUP_STYLE.info);
    const parts = computed(() => props.popup.parts ?? parsePopupMessage(props.popup.message));
    // the details button: admins, a popup with details, not inside the debugger
    const hasDetails = computed(() => !props.detailed && popupDetailsEnabled.value && !!props.popup.details);
    const detailLines = computed(() => props.popup.details ? popupDetailLines(props.popup.details).map((line) => ({ ...line, label: t(`popups.details.${line.label}`) })) : []);
    const undoState = computed(() => props.popup.id ? popupUndoState(props.popup as PopupItem) : { can: false, reason: 'none' as const });
    const undoLabel = computed(() => props.popup.undoKind === 'redo' ? t('popups.undo.redo') : t('popups.undo.undo'));
    const detailsLabel = computed(() => detailsOpen.value ? t('popups.details.hide') : t('popups.details.show'));

    // Runs the popup's action and closes it
    function runAction(): void {
        props.popup.action?.run();
        emit('dismiss');
    }

    // Undoes (or redoes) the popup's change; the popup that says it is done takes its place
    function runUndo(): void {
        if (props.popup.id) void undoPopup(props.popup.id);
    }

    // Opens the debugger at this popup's message
    function openInDebugger(): void {
        globalStore.debugMessageId = props.popup.id ?? null;
        globalStore.debugTab = 'messages';
        globalStore.debugOpen = true;
    }
</script>

<template>
    <!-- errors interrupt the screen reader (alert); the rest wait for a pause (status, inside AppPopups' polite live region) -->
    <div :role="popup.type === 'error' ? 'alert' : 'status'"
        class="relative flex flex-col w-fit max-w-full overflow-hidden rounded-md border shadow-md text-sm font-semibold backdrop-blur-sm pointer-events-auto
            bg-UI-bg-light/90 dark:bg-UI-bg-dark/90 text-UI-text-dark dark:text-UI-text-light"
        :class="style.border">
        <div class="flex items-center gap-2 pl-2 pr-1 py-1" :class="{ 'pr-2': !dismissible }">

        <Icon :name="style.icon" aria-hidden="true" class="shrink-0 text-xl" :class="style.accent"/>

        <!-- text only: [highlights] become spans, nothing is parsed as HTML -->
        <p class="py-0.5 wrap-break-word">
            <template v-for="(part, index) in parts" :key="index">
                <span v-if="part.highlight" class="font-bold" :class="style.accent">{{ part.text }}</span>
                <template v-else>{{ part.text }}</template>
            </template>
        </p>

        <!-- UNDO (live popups; the debugger has its own, which asks first for an older one) -->
        <ButtonsButton v-if="dismissible && popup.undo && undoState.reason !== 'done'" slim outline type="button" class="shrink-0" text-class="gap-1"
            :disabled="!undoState.can" v-tip="undoState.can ? undefined : $t(`popups.undo.reasons.${undoState.reason}`)" @click="runUndo()">
            <Icon :name="popup.undoKind === 'redo' ? 'tabler:arrow-forward-up' : 'tabler:arrow-back-up'" class="text-base" aria-hidden="true"/>{{ undoLabel }}
        </ButtonsButton>

        <!-- ACTION (only live popups: in the debugger's history it would run late) -->
        <ButtonsButton v-if="dismissible && popup.action" slim outline type="button" class="shrink-0" @click="runAction()">{{ popup.action.label }}</ButtonsButton>

        <!-- DETAILS (admins): the short part opens under the message -->
        <button v-if="hasDetails" type="button" :aria-label="detailsLabel" :aria-expanded="detailsOpen" v-tip="detailsLabel"
            class="shrink-0 flex-center size-6 rounded cursor-pointer opacity-60 transition-300
                hover:opacity-100 hover:bg-UI-bg-dark/10 dark:hover:bg-UI-bg-light/10
                focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-UI-primary-light dark:focus-visible:outline-UI-primary-dark"
            @click="detailsOpen = !detailsOpen">
            <Icon name="tabler:list-details" aria-hidden="true" class="text-base"/>
        </button>

        <button v-if="dismissible" type="button" :aria-label="$t('popups.dismiss')" v-tip="$t('common.close')"
            class="shrink-0 flex-center size-6 rounded cursor-pointer opacity-60 transition-300
                hover:opacity-100 hover:bg-UI-bg-dark/10 dark:hover:bg-UI-bg-light/10
                focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-UI-primary-light dark:focus-visible:outline-UI-primary-dark"
            @click="emit('dismiss')">
            <Icon name="tabler:x" aria-hidden="true" class="text-base"/>
        </button>

        </div>

        <!-- SHORT DETAILS (admins): where, the request, the answer; all of it in the debugger -->
        <div v-if="hasDetails && detailsOpen" class="flex flex-col gap-1 max-w-md px-2 pb-2 text-xs font-normal">
            <dl v-if="detailLines.length" class="grid grid-cols-[auto_1fr] gap-x-2 gap-y-0.5">
                <template v-for="line in detailLines" :key="line.label">
                    <dt class="font-semibold opacity-60">{{ line.label }}</dt>
                    <dd class="min-w-0 font-mono break-all">{{ line.value }}</dd>
                </template>
            </dl>
            <span v-else class="opacity-60">{{ $t('popups.details.none') }}</span>
            <ButtonsButton slim outline color="neutral" class="self-start" text-class="gap-1" @click="openInDebugger()">
                <Icon name="tabler:terminal-2" class="text-base" aria-hidden="true"/>{{ $t('popups.details.openDebugger') }}
            </ButtonsButton>
        </div>

        <!-- time left; stops while the timers are paused (pausePopups: hover, focus or a call) -->
        <span v-if="dismissible && popup.duration" aria-hidden="true"
            class="popup-progress absolute left-0 bottom-0 h-0.5 w-full origin-left opacity-60"
            :class="style.bar" :style="{ animationDuration: `${popup.duration}ms`, animationPlayState: popupsPaused ? 'paused' : 'running' }"/>
    </div>
</template>

<style scoped>
    .popup-progress {
        animation: popup-progress linear forwards;
    }
    @keyframes popup-progress {
        from { transform: scaleX(1); }
        to   { transform: scaleX(0); }
    }
</style>
