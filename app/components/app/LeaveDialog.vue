<!-- @version 1.0.0 (AppLeaveDialog, see utils/componentVersions.ts) -->
<script setup lang="ts">
    // The question of useLeaveGuard before unsaved changes are lost: save, leave or stay, with a list of what is unsaved.
    // While a save runs it says so, and goes on by itself. Mounted once in app.vue.
    const { t } = useI18n();

    const MAX_CHANGES = 6; // more are counted

    const panel = useTemplateRef<HTMLElement>('panel');
    const stayButton = useTemplateRef<{ $el: HTMLElement }>('stayButton');

    const isRemembered = ref(false); // "Don't ask again" is ticked

    // #region REQUEST
        // the open question, and how far it is
        const request = computed(() => activeLeaveRequest.value?.isShown.value ? activeLeaveRequest.value : null);
        const stage = computed(() => request.value?.stage.value ?? 'ask');
        const isSaving = computed(() => stage.value !== 'ask');
        const hasFailed = computed(() => !!request.value?.hasFailed.value);

        // the guards it is about; the last ones stay while the dialog fades out
        const asked = computed<LeaveGuardEntry[]>((before) => {
            if (!request.value) return before ?? [];
            return request.value.guards.filter((guard) => guard.isActive() && (guard.isDirty() || guard.isBusy()));
        });

        // what is unsaved, and what all of the guards allow
        const changes = computed(() => [...new Set(asked.value.flatMap((guard) => guard.changes()))]);
        const canSave = computed(() => asked.value.length > 0 && asked.value.every((guard) => !!guard.options.save));
        const canRemember = computed(() => asked.value.length > 0 && asked.value.every((guard) => !!guard.options.remember));
    // #endregion

    // #region TEXTS
        const texts = computed(() => leaveTexts(asked.value));
        const title = computed(() => isSaving.value ? t('ui.leaveGuard.saving') : texts.value.title);
        const message = computed(() => isSaving.value ? t('ui.leaveGuard.savingMessage') : texts.value.message);

        // the message in parts: what is in [square brackets] is bold
        const parts = computed(() => message.value
            .split(/\[([^[\]]+)\]/)
            .map((text, index) => ({ text, isMarked: index % 2 === 1 }))
            .filter((part) => part.text));
    // #endregion

    // Answers the question; useLeaveGuard does the rest
    const answer = (kind: 'save' | 'leave' | 'stay'): void => request.value?.answer(kind, isRemembered.value);

    // focus starts on the answer that loses nothing, and Escape gives it
    useDialog(panel, () => !!request.value, () => answer('stay'), {
        initialFocus: () => stayButton.value?.$el,
    });

    // every question starts without the tick
    watch(() => request.value?.id, () => { isRemembered.value = false; });

    // without a mounted dialog useLeaveGuard asks with confirmDialog
    onMounted(() => { leaveDialogs.value++; });
    onBeforeUnmount(() => { leaveDialogs.value--; });
</script>

<template>
    <Transition name="blur-fade">
        <!-- BACKDROP: above the other dialogs, as one of them may be what is being left -->
        <div v-if="request" class="fixed inset-0 z-7700 flex-center p-4 backdrop-blur-sm bg-UI-bg-dark/30 dark:bg-UI-bg-dark/50"
            @click.self="answer('stay')">

            <div ref="panel" tabindex="-1" role="alertdialog" aria-modal="true"
                aria-labelledby="leave-dialog-title" aria-describedby="leave-dialog-message"
                class="w-full max-w-md outline-none">
                <ContainersBlock class="w-full max-h-[calc(100dvh-2rem)] bg-UI-bg-light/90 dark:bg-UI-bg-dark/90">
                    <div class="flex-col-full gap-4">

                        <!-- HEADER -->
                        <div class="flex items-center gap-2">
                            <Icon v-if="isSaving" name="tabler:loader-2" aria-hidden="true"
                                class="shrink-0 text-2xl text-UI-primary-light dark:text-UI-primary-dark animate-spin"/>
                            <Icon v-else name="tabler:alert-triangle" aria-hidden="true"
                                class="shrink-0 text-2xl text-UI-error-light dark:text-UI-error-dark"/>
                            <h2 id="leave-dialog-title" class="font-bold">{{ title }}</h2>
                        </div>

                        <!-- MESSAGE: the marked parts are bold -->
                        <p id="leave-dialog-message" aria-live="polite" class="text-sm wrap-break-word opacity-80">
                            <template v-for="(part, index) in parts" :key="index">
                                <b v-if="part.isMarked">{{ part.text }}</b>
                                <template v-else>{{ part.text }}</template>
                            </template>
                        </p>

                        <!-- CHANGES: what is unsaved -->
                        <ul v-if="changes.length && !isSaving"
                            class="flex flex-col gap-1 p-3 rounded-lg text-xs bg-UI-bg-dark/5 dark:bg-UI-bg-light/5">
                            <li v-for="change in changes.slice(0, MAX_CHANGES)" :key="change" class="flex items-center gap-2 min-w-0">
                                <Icon name="tabler:pencil" class="shrink-0 opacity-60" aria-hidden="true"/>
                                <span class="truncate">{{ change }}</span>
                            </li>
                            <li v-if="changes.length > MAX_CHANGES" class="opacity-60">
                                {{ $t('ui.leaveGuard.moreChanges', { count: changes.length - MAX_CHANGES }) }}
                            </li>
                        </ul>

                        <!-- ERROR: the save did not work out -->
                        <p v-if="hasFailed && !isSaving" role="alert" class="text-sm font-semibold text-UI-error-light dark:text-UI-error-dark">
                            {{ $t('ui.leaveGuard.failed') }}
                        </p>

                        <!-- DON'T ASK AGAIN -->
                        <InputsCheckBox v-if="canRemember && !isSaving" v-model="isRemembered" slim name="leave-dialog-remember"
                            :label="$t('ui.leaveGuard.remember')"/>

                        <!-- ACTIONS -->
                        <div class="flex flex-wrap items-center gap-3">
                            <ButtonsButton ref="stayButton" slim outline color="neutral" class="mr-auto" @click="answer('stay')">
                                {{ texts.cancelText }}
                            </ButtonsButton>
                            <template v-if="!isSaving">
                                <ButtonsButton slim :outline="canSave" color="error" @click="answer('leave')">
                                    {{ texts.confirmText }}
                                </ButtonsButton>
                                <ButtonsButton v-if="canSave" slim @click="answer('save')">
                                    {{ hasFailed ? $t('ui.leaveGuard.retry') : $t('ui.leaveGuard.saveAndLeave') }}
                                </ButtonsButton>
                            </template>
                        </div>

                    </div>
                </ContainersBlock>
            </div>
        </div>
    </Transition>
</template>
