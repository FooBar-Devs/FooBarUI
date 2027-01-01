<!-- @version 0.1.0 (InputsChipPicker, work in progress, see utils/componentVersions.ts) -->
<script setup lang="ts">
    // Chosen things as chips (a tag, a course), each with a remove button and optionally a link. An add button opens a
    // search over the rest, listed below it (no dropdown: the lists grow). A chip that no longer exists (missing) is
    // marked and can only be removed
    type Chip = { id: string; label: string; missing?: boolean; to?: string | Record<string, unknown> };
    type Option = { id: string; label: string };

    const props = defineProps({
        chips:        { type: Array as PropType<Chip[]>, default: () => [], required: false },   // the chosen ones
        options:      { type: Array as PropType<Option[]>, default: () => [], required: false }, // what can be added
        name:         { type: String, required: true },                                          // id prefix of the chips and the dropdown
        icon:         { type: String, default: 'tabler:tag', required: false },                  // before each chip's label
        placeholder:  { type: String, default: '', required: false },                            // the add button's text (default: "Add", translated)
        emptyText:    { type: String, default: '', required: false },                            // shown when nothing is chosen
        listLabel:    { type: String, default: '', required: false },                            // aria-label of the chips
        removeLabel:  { type: Function as PropType<(label: string) => string>, required: true }, // a chip's remove button
        openLabel:    { type: Function as PropType<(label: string) => string>, default: null, required: false }, // a chip's link
        disabled:     { type: Boolean, default: false, required: false }, // nothing can be added or removed
        noAdd:        { type: Boolean, default: false, required: false },                        // only the chips, no add button
    });
    const emit = defineEmits<{
        (e: 'add', id: string): void;
        (e: 'remove', id: string): void;
    }>();

    const { t } = useI18n();

    const MAX_SHOWN = 50;

    const adding = ref(false);
    const search = ref('');
    const searchWrap = ref<HTMLElement | null>(null);
    const root = ref<HTMLElement | null>(null);

    const matches = computed(() => {
        const text = search.value.trim().toLocaleLowerCase();
        return text ? props.options.filter(option => option.label.toLocaleLowerCase().includes(text)) : props.options;
    });
    const shown = computed(() => matches.value.slice(0, MAX_SHOWN));
    const addDisabledReason = computed(() => {
        if (props.disabled) return '';
        return props.options.length ? '' : t('ui.chipPicker.nothingLeft');
    });

    // Opens or closes the search; opening focuses it
    async function toggleAdding(): Promise<void> {
        adding.value = !adding.value;
        search.value = '';
        if (!adding.value) return;
        await nextTick();
        searchWrap.value?.querySelector('input')?.focus();
    }
    // Adds one; the search stays open for more and keeps the focus (the added one leaves the list)
    async function add(id: string): Promise<void> {
        emit('add', id);
        await nextTick();
        searchWrap.value?.querySelector('input')?.focus();
    }
    // Removes a chip; the focus moves to the next chip's remove button, else the previous one, else the add button
    async function remove(id: string): Promise<void> {
        const index = props.chips.findIndex(chip => chip.id === id);
        emit('remove', id);
        await nextTick();
        const buttons = [...(root.value?.querySelectorAll<HTMLElement>('[data-chip-remove]') ?? [])];
        const next = buttons[Math.min(index, buttons.length - 1)] ?? root.value?.querySelector<HTMLElement>('[aria-expanded]');
        next?.focus();
    }
    // A chip's menu: open it (when it links somewhere), copy its name, remove it
    function chipMenu(chip: Chip): ContextMenuItem[] {
        return [
            { label: props.openLabel ? props.openLabel(chip.label) : t('ui.chipPicker.open'), icon: 'tabler:external-link', hidden: !chip.to || !!chip.missing,
                action: () => void navigateTo(chip.to!) },
            { label: t('ui.chipPicker.copy'), icon: 'tabler:copy', action: () => void copyText(chip.label) },
            { type: 'separator' },
            { label: props.removeLabel(chip.label), icon: 'tabler:x', color: 'error', disabled: props.disabled, action: () => void remove(chip.id) },
        ];
    }
    // An option's menu: add it, copy its name
    function optionMenu(option: Option): ContextMenuItem[] {
        return [
            { label: t('ui.chipPicker.addOne', { name: option.label }), icon: 'tabler:plus', disabled: props.disabled, action: () => void add(option.id) },
            { label: t('ui.chipPicker.copy'), icon: 'tabler:copy', action: () => void copyText(option.label) },
        ];
    }

    // Escape closes the search
    function closeOnEscape(event: KeyboardEvent): void {
        if (event.key !== 'Escape' || !adding.value) return;
        event.stopPropagation();
        adding.value = false;
    }

    watch(() => props.disabled, (disabled) => {
        if (disabled) adding.value = false;
    });
</script>

<template>
    <div ref="root" class="flex flex-col gap-2 min-w-0">
        <!-- CHIPS -->
        <p v-if="!chips.length && emptyText" class="text-xs opacity-60">{{ emptyText }}</p>
        <ul v-else-if="chips.length" class="flex flex-wrap gap-1.5" :aria-label="listLabel || undefined">
            <li v-for="chip in chips" :id="`${name}-${chip.id}`" :key="chip.id" v-context-menu="() => chipMenu(chip)"
                class="flex items-center gap-1 min-w-0 max-w-full pl-2 pr-1 py-0.5 rounded-full text-xs"
                :class="[
                    // a missing one in the warning colour
                    chip.missing ? 'bg-UI-warning-light/15 dark:bg-UI-warning-dark/15' : 'bg-UI-primary-light/10 dark:bg-UI-primary-dark/10',
                ]">
                <Icon :name="chip.missing ? 'tabler:alert-triangle' : icon" class="shrink-0 text-sm" aria-hidden="true"
                    :class="chip.missing ? 'text-UI-warning-light dark:text-UI-warning-dark' : 'text-UI-primary-light dark:text-UI-primary-dark'"/>
                <NuxtLink v-if="chip.to && !chip.missing" :to="chip.to" class="truncate rounded-sm underline-offset-2 hover:underline outline-none
                    focus-visible:ring-2 focus-visible:ring-UI-primary-light dark:focus-visible:ring-UI-primary-dark"
                    :aria-label="openLabel ? openLabel(chip.label) : undefined" v-tip="openLabel ? openLabel(chip.label) : ''">
                    {{ chip.label }}
                </NuxtLink>
                <span v-else class="truncate" :class="{ 'italic': chip.missing }">{{ chip.label }}</span>
                <button type="button" :disabled="disabled" class="flex-center shrink-0 size-5 rounded-full cursor-pointer transition-150 outline-none
                    hover:bg-UI-error-light/15 dark:hover:bg-UI-error-dark/15 focus-visible:ring-2 focus-visible:ring-UI-primary-light
                    dark:focus-visible:ring-UI-primary-dark disabled:opacity-25 disabled:cursor-not-allowed"
                    data-chip-remove :aria-label="removeLabel(chip.label)" v-tip="removeLabel(chip.label)" @click="remove(chip.id)">
                    <Icon name="tabler:x" class="text-sm" aria-hidden="true"/>
                </button>
            </li>
        </ul>

        <!-- ADD: A BUTTON THAT OPENS A SEARCH OVER THE REST -->
        <div v-if="!noAdd" class="flex flex-col gap-1.5 min-w-0" @keydown="closeOnEscape">
            <span class="self-start" v-tip="addDisabledReason">
                <ButtonsButton slim outline type="button" text-class="gap-1.5" :disabled="disabled || !options.length"
                    :aria-expanded="adding" :aria-controls="`${name}-add`" @click="toggleAdding()">
                    <Icon :name="adding ? 'tabler:chevron-up' : 'tabler:plus'" class="text-sm" aria-hidden="true"/>
                    {{ placeholder || $t('ui.chipPicker.add') }}
                </ButtonsButton>
            </span>
            <div v-if="adding" :id="`${name}-add`" ref="searchWrap" class="flex flex-col gap-1.5 min-w-0 max-w-sm pl-2 border-l
                border-UI-bg-dark/10 dark:border-UI-bg-light/10" @keydown.enter.prevent>
                <InputsText v-model="search" slim clearable type="search" :name="`${name}-search`" icon="tabler:search" :maxlength="200"
                    :placeholder="$t('ui.chipPicker.search')" :aria-label="$t('ui.chipPicker.search')"/>
                <p v-if="!matches.length" class="text-xs opacity-60">{{ $t('ui.chipPicker.noMatches') }}</p>
                <ul v-else class="flex max-h-48 flex-col gap-0.5 overflow-y-auto pr-1" :aria-label="placeholder || $t('ui.chipPicker.add')">
                    <li v-for="option in shown" :key="option.id" v-context-menu="() => optionMenu(option)">
                        <button type="button" :id="`${name}-option-${option.id}`" class="flex items-center gap-2 w-full min-w-0 px-2 py-1 rounded-md
                            text-left text-xs cursor-pointer transition-150 outline-none hover:bg-UI-primary-light/10 dark:hover:bg-UI-primary-dark/10
                            focus-visible:ring-2 focus-visible:ring-UI-primary-light dark:focus-visible:ring-UI-primary-dark"
                            :aria-label="$t('ui.chipPicker.addOne', { name: option.label })" @click="add(option.id)">
                            <Icon name="tabler:plus" class="shrink-0 text-sm text-UI-primary-light dark:text-UI-primary-dark" aria-hidden="true"/>
                            <span class="truncate">{{ option.label }}</span>
                        </button>
                    </li>
                </ul>
                <p v-if="matches.length > shown.length" class="text-2xs opacity-60">
                    {{ $t('ui.chipPicker.more', { n: matches.length - shown.length }) }}
                </p>
            </div>
        </div>
    </div>
</template>
