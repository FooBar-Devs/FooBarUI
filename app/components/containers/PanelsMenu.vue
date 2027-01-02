<!-- @version 1.0.0 (ContainersPanelsMenu, see utils/componentVersions.ts) -->
<script setup lang="ts">
    // A button with everything usePanelsLayout can do for the user: undo, the app's layouts, the user's own ones under a name,
    // closed panels to open again, copying a layout to another computer and the default one
    const props = defineProps({
        layouts:  { type: Object as PropType<PanelsLayoutState>, required: true },                                   // what usePanelsLayout returned
        panels:   { type: Array as PropType<PanelDefinition[]>, default: () => [], required: false },                // names and icons of the panels; without them the closed ones are not listed
        slim:     { type: Boolean, default: false, required: false },                                                // compact button
        noSaving: { type: Boolean, default: false, required: false },                                                // the user can not save layouts
        noExport: { type: Boolean, default: false, required: false },                                                // no copying, downloading and loading
    });

    const MAX_NAME = 40;

    const { t } = useI18n();
    const open = ref(false);
    const button = useTemplateRef<HTMLElement>('button');
    const anchor = computed(() => button.value?.querySelector<HTMLElement>('button') ?? null);
    const file = useTemplateRef<HTMLInputElement>('file');

    const { presets, saved, activeId, isChanged, closed, history } = props.layouts;
    const closedPanels = computed(() => props.panels.filter((panel) => closed.value.includes(panel.id)));

    // Hides the menu while a dialog asks something (dialogs lie under it), then shows it again
    const ask = async <T>(question: () => Promise<T>): Promise<T> => {
        open.value = false;
        const answer = await question();
        open.value = true;
        return answer;
    };

    // Saves the shown layout; the same name replaces the earlier one
    const save = async () => {
        const name = await ask(() => promptDialog({
            title: t('ui.panelsMenu.saveTitle'), label: t('ui.panelsMenu.name'), maxlength: MAX_NAME,
            validate: (value) => !!value.trim() || t('ui.panelsMenu.nameRequired'),
        }));
        if (name !== null) props.layouts.saveAs(name);
    };

    const rename = async (entry: PanelsSavedLayout) => {
        const name = await ask(() => promptDialog({
            title: t('ui.panelsMenu.rename'), label: t('ui.panelsMenu.name'), defaultValue: entry.name, maxlength: MAX_NAME,
            validate: (value) => !value.trim() ? t('ui.panelsMenu.nameRequired')
                : saved.value.some(({ id, name: other }) => id !== entry.id && other === value.trim()) ? t('ui.panelsMenu.nameTaken') : true,
        }));
        if (name !== null) props.layouts.rename(entry.id, name);
    };

    const remove = async (entry: PanelsSavedLayout) => {
        if (await ask(() => confirmDialog({ title: t('ui.panelsMenu.removeTitle', { name: entry.name }), color: 'error' }))) props.layouts.remove(entry.id);
    };

    // Shows a layout from a text, or says that it is not one
    const load = (text: string) => { if (!props.layouts.importText(text)) pushPopup(getMessage(PANELS_MSGS.LAYOUT_IMPORT__ERROR)); };

    const paste = async () => {
        const text = await ask(() => promptDialog({ title: t('ui.panelsMenu.paste'), label: t('ui.panelsMenu.text'), maxlength: 20000 }));
        if (text !== null) load(text);
    };

    const onFile = async (event: Event) => {
        const input = event.target as HTMLInputElement;
        const picked = input.files?.[0];
        input.value = ''; // the same file can be picked again
        if (picked) load(await picked.text().catch(() => ''));
    };
</script>

<template>
    <span ref="button" class="flex w-fit">
        <ButtonsButton icon outline color="neutral" :slim="slim" :aria-label="t('ui.panelsMenu.title')" aria-haspopup="dialog" :aria-expanded="open" v-tip="t('ui.panelsMenu.title')" @click="open = !open">
            <Icon name="tabler:layout-dashboard" aria-hidden="true" :class="slim ? 'text-base' : 'text-xl'"/>
        </ButtonsButton>
        <input ref="file" type="file" accept=".json,application/json" class="hidden" tabindex="-1" aria-hidden="true" @change="onFile">

        <ContainersSettingsPopover v-model:open="open" :anchor="anchor" :title="t('ui.panelsMenu.title')" :changed="isChanged" @reset="layouts.reset()">
            <div class="flex flex-col gap-3 px-4 pb-4">
                <ButtonsHistory :history="history" slim/>

                <!-- LAYOUTS OF THE APP -->
                <section v-if="presets.length" class="flex flex-col gap-1.5">
                    <h3 class="text-2xs uppercase tracking-ultrawide font-semibold opacity-60">{{ t('ui.panelsMenu.presets') }}</h3>
                    <div class="grid grid-cols-3 gap-1.5">
                        <button v-for="preset in presets" :key="preset.id" type="button" :aria-pressed="activeId === preset.id"
                            class="flex flex-col gap-1 min-w-0 p-1.5 rounded-md border cursor-pointer outline-none transition-300
                                focus-visible:ring-2 focus-visible:ring-UI-primary-light dark:focus-visible:ring-UI-primary-dark"
                            :class="activeId === preset.id
                                ? 'border-UI-primary-light dark:border-UI-primary-dark bg-UI-primary-light/10 dark:bg-UI-primary-dark/10'
                                : 'border-UI-bg-dark/10 dark:border-UI-bg-light/10 hover:bg-UI-bg-dark/10 dark:hover:bg-UI-bg-light/10'"
                            @click="layouts.apply(preset.id)">
                            <span class="flex h-10"><ContainersPanelsPreview :node="preset.layout"/></span>
                            <span class="flex-center gap-1 min-w-0 text-2xs">
                                <Icon v-if="preset.icon" :name="preset.icon" aria-hidden="true" class="shrink-0"/><span class="truncate">{{ preset.name }}</span>
                            </span>
                        </button>
                    </div>
                </section>

                <!-- OWN LAYOUTS -->
                <section v-if="!noSaving" class="flex flex-col gap-1.5">
                    <h3 class="text-2xs uppercase tracking-ultrawide font-semibold opacity-60">{{ t('ui.panelsMenu.saved') }}</h3>
                    <ul v-if="saved.length" class="flex flex-col gap-0.5">
                        <li v-for="entry in saved" :key="entry.id" class="flex items-center gap-1 rounded-md transition-300"
                            :class="activeId === entry.id ? 'bg-UI-primary-light/15 dark:bg-UI-primary-dark/20' : 'hover:bg-UI-bg-dark/10 dark:hover:bg-UI-bg-light/10'">
                            <button type="button" :aria-pressed="activeId === entry.id" class="flex items-center gap-2 grow min-w-0 p-1 rounded-md text-xs text-left cursor-pointer outline-none
                                    focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-UI-primary-light dark:focus-visible:ring-UI-primary-dark" @click="layouts.apply(entry.id)">
                                <span class="flex shrink-0 w-10 h-7"><ContainersPanelsPreview :node="entry.layout"/></span>
                                <span class="truncate">{{ entry.name }}</span>
                            </button>
                            <ButtonsButton icon slim outline color="neutral" :aria-label="`${t('ui.panelsMenu.rename')}: ${entry.name}`" v-tip="t('ui.panelsMenu.rename')" @click="rename(entry)">
                                <Icon name="tabler:pencil" aria-hidden="true" class="text-base"/>
                            </ButtonsButton>
                            <ButtonsButton icon slim outline color="error" class="mr-1" :aria-label="`${t('ui.panelsMenu.remove')}: ${entry.name}`" v-tip="t('ui.panelsMenu.remove')" @click="remove(entry)">
                                <Icon name="tabler:trash" aria-hidden="true" class="text-base"/>
                            </ButtonsButton>
                        </li>
                    </ul>
                    <ButtonsButton slim outline class="w-fit" :disabled="!layouts.layout.value" @click="save">{{ t('ui.panelsMenu.save') }}</ButtonsButton>
                </section>

                <!-- CLOSED PANELS -->
                <section v-if="closedPanels.length" class="flex flex-col gap-1.5">
                    <h3 class="text-2xs uppercase tracking-ultrawide font-semibold opacity-60">{{ t('ui.panelsMenu.closed') }}</h3>
                    <div class="flex flex-wrap gap-1.5">
                        <ButtonsButton v-for="panel in closedPanels" :key="panel.id" slim outline color="neutral" @click="layouts.open(panel.id)">
                            <span class="flex items-center gap-1"><Icon :name="panel.icon ?? 'tabler:plus'" aria-hidden="true"/>{{ panel.title }}</span>
                        </ButtonsButton>
                    </div>
                </section>

                <!-- TO ANOTHER COMPUTER -->
                <section v-if="!noExport" class="flex flex-col gap-1.5">
                    <h3 class="text-2xs uppercase tracking-ultrawide font-semibold opacity-60">{{ t('ui.panelsMenu.transfer') }}</h3>
                    <div class="flex gap-1">
                        <ButtonsButton icon slim outline color="neutral" :aria-label="t('ui.panelsMenu.copy')" v-tip="t('ui.panelsMenu.copy')" @click="copyText(layouts.exportText(), { label: t('ui.panelsMenu.title') })">
                            <Icon name="tabler:copy" aria-hidden="true" class="text-base"/>
                        </ButtonsButton>
                        <ButtonsButton icon slim outline color="neutral" :aria-label="t('ui.panelsMenu.paste')" v-tip="t('ui.panelsMenu.paste')" @click="paste">
                            <Icon name="tabler:clipboard-text" aria-hidden="true" class="text-base"/>
                        </ButtonsButton>
                        <ButtonsButton icon slim outline color="neutral" :aria-label="t('ui.panelsMenu.download')" v-tip="t('ui.panelsMenu.download')" @click="downloadFile(layouts.exportText(), 'layout', 'json')">
                            <Icon name="tabler:download" aria-hidden="true" class="text-base"/>
                        </ButtonsButton>
                        <ButtonsButton icon slim outline color="neutral" :aria-label="t('ui.panelsMenu.upload')" v-tip="t('ui.panelsMenu.upload')" @click="file?.click()">
                            <Icon name="tabler:upload" aria-hidden="true" class="text-base"/>
                        </ButtonsButton>
                    </div>
                </section>
            </div>
        </ContainersSettingsPopover>
    </span>
</template>
