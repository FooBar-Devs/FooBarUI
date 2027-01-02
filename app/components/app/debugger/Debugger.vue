<!-- @version 1.4.1 (AppDebugger, see utils/componentVersions.ts) -->
<script setup lang="ts">
    // Development-only debugger (app.vue mounts it lazily when import.meta.dev): browse and edit every Pinia store,
    // and read the popup history (with each popup's details, undo and redo). Toggle: the button at the bottom or Ctrl+Shift+D.
    import type { StoreGeneric } from 'pinia';
    import VueJsonPretty from 'vue-json-pretty';
    import 'vue-json-pretty/lib/styles.css';

    const globalStore = useGlobalStore();
    const pinia = usePinia() as unknown as { _s: Map<string, StoreGeneric> };

    const panelRef = useTemplateRef<HTMLElement>('panel');
    const open = computed(() => globalStore.debugOpen);
    const close = () => { globalStore.debugOpen = false; };
    const toggle = () => { globalStore.debugOpen = !globalStore.debugOpen; };

    // focus in / back, Escape and the Tab trap
    useDialog(panelRef, open, close, {
        initialFocus: () => globalStore.debugTab === 'console'
            ? panelRef.value?.querySelector<HTMLElement>('input[aria-label="Console command"]')
            : undefined,
    });

    // Ctrl+Shift+D (⌘+Shift+D) toggles from anywhere
    useEventListener(window, 'keydown', (event: KeyboardEvent) => {
        if (event.code !== 'KeyD' || !event.shiftKey || !(event.ctrlKey || event.metaKey) || event.altKey) return;
        event.preventDefault();
        toggle();
    });

    // open tab (globalStore: the runner's "Otvori konzolu" opens the console directly)
    const category = computed({
        get: () => globalStore.debugTab,
        set: (tab) => { globalStore.debugTab = tab; },
    });
    const categoryTabs = computed(() => [
        { value: 'stores', label: 'Stores', icon: 'tabler:database' },
        { value: 'console', label: 'Console', icon: 'tabler:prompt' },
        { value: 'messages', label: `Messages (${popupHistory.length})`, icon: 'tabler:message' },
    ]);

    // #region STORES

        // every registered store (Pinia registers a store on its first use), refreshed whenever the panel opens
        const stores = shallowRef<StoreGeneric[]>([]);
        const refreshStores = () => { stores.value = [...pinia._s.values()].sort((a, b) => a.$id.localeCompare(b.$id)); };
        watch(open, (isOpen) => { if (isOpen) refreshStores(); }, { immediate: true });

        const storeTabs = computed(() => stores.value.map((store) => store.$id));
        const current = computed(() => stores.value.find((store) => store.$id === globalStore.storeSelected) ?? stores.value[0]);

        // size of the store's persisted copy in localStorage (null: nothing saved yet or not persisted), re-measured after each change
        const savedChars = ref<number | null>(null);
        const measure = () => { savedChars.value = current.value ? localStorage.getItem(current.value.$id)?.length ?? null : null; };
        watch(current, (store, _, onCleanup) => {
            measure();
            if (!store) return;
            onCleanup(store.$subscribe(() => nextTick(measure)));
        }, { immediate: true });
        const savedLabel = computed(() => savedChars.value === null ? 'not saved (yet)' : `${(savedChars.value / 1024).toFixed(1)} KB saved`);

        // actions
        const { copy, copied } = useClipboard({ copiedDuring: 1500 });
        const copyState = () => current.value && copy(JSON.stringify(current.value.$state, null, 2));

        // a fresh start for any store (setup stores have no generic $reset): its saved copy is removed, then the page reloads
        async function resetStore() {
            const store = current.value;
            if (!store) return;
            const ok = await confirmDialog({
                title: `Reset ${store.$id}?`,
                message: 'Its [saved copy] is removed and the page reloads, so every value starts from its initial state.',
                confirmText: 'Reset and reload', color: 'error',
            });
            if (!ok) return;
            localStorage.removeItem(store.$id);
            location.reload();
        }

        async function clearStorage() {
            const ok = await confirmDialog({
                title: 'Clear localStorage?',
                message: 'Every saved store, theme and setting (and the [seen tours]) is removed, then the page reloads.',
                confirmText: 'Clear and reload', color: 'error',
            });
            if (!ok) return;
            localStorage.clear();
            location.reload();
        }

    // #endregion

    // #region MESSAGES

        const messageFilter = ref<'all' | T_PopupTypes>('all');
        const messageTabs = ['all', 'success', 'error', 'warning', 'info'];
        const messages = computed(() => messageFilter.value === 'all'
            ? popupHistory
            : popupHistory.filter((popup) => popup.type === messageFilter.value));
        const time = (ms: number) => new Date(ms).toLocaleTimeString(intlLocale());
        const { t } = useI18n();

        // the messages whose details are open (the one a popup opened starts open and is scrolled to)
        const openDetails = ref(new Set<number>());
        const messageList = useTemplateRef<HTMLElement>('messageList');
        const { copy: copyDetails, copied: detailsCopied } = useClipboard({ copiedDuring: 1500 });
        // how details show: the short lines like on the popup (default) or all of it as JSON (remembered)
        const detailsView = useLocalStorage<'basic' | 'json'>('debugger-details-view', 'basic');
        const detailsViews = computed(() => [
            { value: 'basic', label: t('popups.details.viewBasic'), icon: 'tabler:list-details' },
            { value: 'json', label: t('popups.details.viewJson'), icon: 'tabler:braces' },
        ]);

        // Opens or closes a message's details
        function toggleDetails(id: number): void {
            const next = new Set(openDetails.value);
            if (next.has(id)) next.delete(id);
            else next.add(id);
            openDetails.value = next;
        }

        // Undoes (or redoes) a message's change; one no longer on screen asks first, as it may be long ago
        async function undoMessage(popup: PopupItem): Promise<void> {
            const live = popups.some((entry) => entry.id === popup.id);
            if (!live) {
                const ok = await confirmDialog({
                    title: t('popups.undo.confirmTitle'),
                    message: t('popups.undo.confirmMessage', { message: popup.message.replace(/[[\]]/g, ''), time: time(popup.createdAt) }),
                    confirmText: popup.undoKind === 'redo' ? t('popups.undo.redo') : t('popups.undo.confirm'),
                    color: 'warning',
                });
                if (!ok) return;
            }
            await undoPopup(popup.id);
        }

        // a popup's "open in the debugger": its message opens, the filter shows it, and it scrolls into sight
        watch(() => [open.value, globalStore.debugMessageId] as const, async ([isOpen, id]) => {
            if (!isOpen || id === null) return;
            messageFilter.value = 'all';
            openDetails.value = new Set([...openDetails.value, id]);
            globalStore.debugMessageId = null;
            await nextTick();
            messageList.value?.querySelector(`[data-message-id="${id}"]`)?.scrollIntoView({ block: 'center', behavior: motionScrollBehavior() });
        }, { immediate: true });

    // #endregion
</script>

<template>
    <Transition name="blur-fade">
        <!-- backdrop: a click on it (not on the panel) closes -->
        <div v-if="globalStore.debugOpen" class="fixed inset-0 z-1500 flex-center p-4 sm:p-8 backdrop-blur-sm bg-UI-bg-dark/30 dark:bg-UI-bg-dark/50"
            @click.self="close">

            <div ref="panel" role="dialog" aria-modal="true" aria-labelledby="debugger-title"
                class="flex flex-col gap-3 w-full h-full max-w-7xl p-4 rounded-xl shadow-xl
                    bg-UI-bg-light dark:bg-UI-bg-dark text-UI-text-dark dark:text-UI-text-light">

                <!-- HEADER -->
                <div class="flex items-center gap-3">
                    <h2 id="debugger-title" class="flex items-center gap-2 text-lg font-bold">
                        <Icon name="tabler:terminal-2" aria-hidden="true"/> Debugger
                    </h2>
                    <span class="text-xs opacity-60">dev only · <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>D</kbd></span>
                    <ButtonsTabs :model-value="category" :tabs="categoryTabs" @update:model-value="(tab) => category = tab as typeof category" slim label="Debugger view" class="ml-auto"/>
                    <button type="button" aria-label="Close the debugger" v-tip="'Close (Esc)'"
                        class="flex-center size-8 rounded-md cursor-pointer opacity-60 transition-300 hover:opacity-100 hover:bg-UI-bg-dark/10 dark:hover:bg-UI-bg-light/10"
                        @click="close">
                        <Icon name="tabler:x" aria-hidden="true" class="text-xl"/>
                    </button>
                </div>

                <!-- STORES -->
                <div v-if="category === 'stores'" class="flex flex-col gap-3 grow min-h-0">

                    <!-- store picker and actions -->
                    <div class="flex flex-wrap items-center gap-3 pb-3 border-b border-UI-bg-dark/15 dark:border-UI-bg-light/15">
                        <ButtonsTabs v-if="storeTabs.length" :model-value="current?.$id" :tabs="storeTabs" variant="underline" slim label="Store"
                            @update:model-value="(id) => globalStore.storeSelected = String(id)"/>

                        <label class="flex items-center gap-3 text-xs ml-auto">
                            <span class="whitespace-nowrap">Depth {{ globalStore.depth }}</span>
                            <Slider v-model="globalStore.depth" :min="1" :max="8" :tooltips="false" :lazy="false"
                                class="w-32 zuza-slider" aria-label="Expanded levels"/>
                        </label>

                        <span class="text-xs opacity-60 whitespace-nowrap">{{ savedLabel }}</span>

                        <div class="flex gap-2">
                            <ButtonsButton slim outline @click="copyState">
                                <span class="flex-center gap-1"><Icon :name="copied ? 'tabler:check' : 'tabler:copy'" aria-hidden="true"/> {{ copied ? 'Copied' : 'Copy JSON' }}</span>
                            </ButtonsButton>
                            <ButtonsButton slim outline color="warning" @click="resetStore">
                                <span class="flex-center gap-1"><Icon name="tabler:refresh" aria-hidden="true"/> Reset store</span>
                            </ButtonsButton>
                            <ButtonsButton slim outline color="error" @click="clearStorage">
                                <span class="flex-center gap-1"><Icon name="tabler:trash" aria-hidden="true"/> Clear localStorage</span>
                            </ButtonsButton>
                        </div>
                    </div>

                    <div v-if="current" class="grid grid-cols-1 md:grid-cols-2 gap-3 grow min-h-0">
                        <!-- read-only tree (re-rendered when the depth changes: vue-json-pretty reads deep only once) -->
                        <VueJsonPretty :key="`${current.$id}-${globalStore.depth}`" :data="current.$state" :deep="globalStore.depth"
                            show-icon show-length class="overflow-auto min-h-0 text-xs"/>

                        <!-- field editor -->
                        <div class="flex flex-col min-h-0 rounded-lg border border-UI-bg-dark/15 dark:border-UI-bg-light/15 overflow-hidden">
                            <p class="flex items-center gap-2 px-3 py-2 text-xs font-semibold bg-UI-error-light/10 dark:bg-UI-error-dark/15 text-UI-error-light dark:text-UI-error-dark">
                                <Icon name="tabler:alert-triangle" aria-hidden="true" class="text-base shrink-0"/>
                                Changes apply to the live store immediately (and are saved if the store is persisted).
                            </p>
                            <div class="overflow-auto grow">
                                <AppDebuggerStores :store="current"/>
                            </div>
                        </div>
                    </div>
                    <p v-else class="text-sm opacity-60">No store has been used yet.</p>
                </div>

                <!-- CONSOLE -->
                <AppDebuggerConsole v-else-if="category === 'console'"/>

                <!-- MESSAGES -->
                <div v-else class="flex flex-col gap-3 grow min-h-0">
                    <div class="flex items-center gap-3 pb-3 border-b border-UI-bg-dark/15 dark:border-UI-bg-light/15">
                        <ButtonsTabs v-model="messageFilter" :tabs="messageTabs" variant="underline" slim label="Message type"/>
                        <ButtonsButton slim outline color="neutral" class="ml-auto" :disabled="!popupHistory.length" @click="clearPopupHistory">
                            <span class="flex-center gap-1"><Icon name="tabler:clear-all" aria-hidden="true"/> Clear history</span>
                        </ButtonsButton>
                    </div>

                    <!-- newest first -->
                    <ol v-if="messages.length" ref="messageList" class="flex flex-col gap-2 overflow-y-auto grow min-h-0">
                        <li v-for="popup in messages" :key="popup.id" :data-message-id="popup.id" class="flex flex-col gap-2">
                            <div class="flex flex-wrap items-start gap-3">
                                <time class="text-xs font-mono opacity-60 pt-2 shrink-0" :datetime="new Date(popup.createdAt).toISOString()">{{ time(popup.createdAt) }}</time>
                                <AppPopupsItem :popup="popup" detailed class="w-fit"/>
                                <div class="flex items-center gap-1 pt-0.5">
                                    <!-- UNDO / REDO: later too, while nothing newer changed the same objects -->
                                    <ButtonsButton v-if="popup.undo || popup.restored && popup.subjects" slim outline color="neutral" text-class="gap-1"
                                        :disabled="!popupUndoState(popup).can"
                                        v-tip="popupUndoState(popup).can ? undefined : $t(`popups.undo.reasons.${popupUndoState(popup).reason}`)"
                                        @click="undoMessage(popup)">
                                        <Icon :name="popup.undoKind === 'redo' ? 'tabler:arrow-forward-up' : 'tabler:arrow-back-up'" class="text-base" aria-hidden="true"/>
                                        {{ popup.undoKind === 'redo' ? $t('popups.undo.redo') : $t('popups.undo.undo') }}
                                    </ButtonsButton>
                                    <!-- DETAILS -->
                                    <ButtonsButton v-if="popup.details" slim outline color="neutral" text-class="gap-1" :aria-expanded="openDetails.has(popup.id)"
                                        @click="toggleDetails(popup.id)">
                                        <Icon name="tabler:chevron-right" class="text-base transition-150" :class="{ 'rotate-90': openDetails.has(popup.id) }" aria-hidden="true"/>
                                        {{ openDetails.has(popup.id) ? $t('popups.details.hide') : $t('popups.details.show') }}
                                    </ButtonsButton>
                                </div>
                            </div>
                            <MotionCollapse v-if="popup.details" :expanded="openDetails.has(popup.id)" class="ml-20"
                                content-class="flex flex-col gap-2 p-3 rounded-lg text-xs border border-UI-bg-dark/10 dark:border-UI-bg-light/10">
                                <!-- THE VIEW (basic or JSON) AND COPY -->
                                <div class="flex flex-wrap items-center justify-between gap-2">
                                    <ButtonsTabs v-model="detailsView" slim :name="`debugger-details-view-${popup.id}`" :tabs="detailsViews"
                                        :label="$t('popups.details.view')" class="w-fit"/>
                                    <ButtonsButton slim outline color="neutral" text-class="gap-1" @click="copyDetails(JSON.stringify(popup.details, null, 2))">
                                        <Icon :name="detailsCopied ? 'tabler:check' : 'tabler:copy'" class="text-base" aria-hidden="true"/>
                                        {{ detailsCopied ? $t('popups.details.copied') : $t('popups.details.copy') }}
                                    </ButtonsButton>
                                </div>
                                <MotionSwap :swap-key="detailsView" :duration="200" focus="never">
                                    <AppPopupsDetailLines v-if="detailsView === 'basic'" :details="popup.details"/>
                                    <VueJsonPretty v-else :data="popup.details as any" :deep="2" show-length :show-icon="true" class="font-mono"/>
                                </MotionSwap>
                            </MotionCollapse>
                        </li>
                    </ol>
                    <p v-else class="text-sm opacity-60">No messages{{ messageFilter === 'all' ? '' : ` of type ${messageFilter}` }}.</p>
                </div>

            </div>
        </div>
    </Transition>

    <!-- toggle (also Ctrl+Shift+D) -->
    <button type="button" :aria-label="globalStore.debugOpen ? 'Close the debugger' : 'Open the debugger'" :aria-expanded="globalStore.debugOpen"
        v-tip="'Debugger (Ctrl+Shift+D)'"
        class="fixed bottom-2 right-2 z-1500 flex-center size-9 rounded-full cursor-pointer opacity-40 transition-300 hover:opacity-100 focus-visible:opacity-100"
        :class="globalStore.debugOpen ? 'text-UI-confirm-light dark:text-UI-confirm-dark' : 'text-UI-error-light dark:text-UI-error-dark'"
        @click="toggle">
        <Icon name="tabler:terminal-2" aria-hidden="true" class="text-2xl"/>
    </button>
</template>
