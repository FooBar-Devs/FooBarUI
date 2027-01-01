<!-- @version 1.0.0 (InputsChipPicker, see utils/componentVersions.ts) -->
<script setup lang="ts">
    // Several things out of many, as chips (TextMark) in a field with a search; what is left opens in a floating list. The
    // focus stays in the search: arrows and Enter choose, ArrowLeft or Backspace go to the chips. Chips of things that no
    // longer exist are marked
    import { inputBaseProps } from '../../../utils/inputs/props';

    // attributes (aria-*, data-*, ...) go to the search field; class/style stay on the root
    defineOptions({ inheritAttrs: false });

    const props = defineProps({
        // disabled, readonly, required, label, description, hint, hintAbsolute, errorAbsolute, messagesAbsolute, errorPosition, errorStyle, slim
        ...inputBaseProps,

        // value
        modelValue:   { type: Array as PropType<ChipId[]>, default: () => [], required: false },      // ids of the chosen ones, in order
        name:         { type: String,  default: '',    required: false },                             // field name/id (also used for form + validation)
        options:      { type: Array as PropType<ChipOption[]>, default: () => [], required: false },  // everything that can be chosen: { id, label, icon, color, description, group, to, disabled }
        chips:        { type: Array as PropType<ChipOption[]>, default: () => [], required: false },  // chosen ones that are not in options (searched on the server, or missing: true)
        manualUpdate: { type: Boolean, default: false, required: false },                             // only emits add, remove and move; the parent changes the value (after saving)

        // what can be done
        min:          { type: Number,  default: 0,     required: false },                             // fewest: chips can't be removed at this count
        max:          { type: Number,  default: -1,    required: false },                             // most: nothing can be added at this count, -1 = no limit
        creatable:    { type: Boolean, default: false, required: false },                             // a text that is no option can be added (its id is the text); a list can be pasted
        sortable:     { type: Boolean, default: false, required: false },                             // chips are dragged, or moved with Alt + arrows
        noAdd:        { type: Boolean, default: false, required: false },                             // only the chips, nothing can be added

        // search on the server
        serverSearch: { type: Boolean, default: false, required: false },                             // options come already filtered: the parent fetches them on search
        loading:      { type: Boolean, default: false, required: false },                             // options are being fetched

        // look
        addButton:    { type: Boolean, default: false, required: false },                             // no frame: the chips and an Add button, which becomes the search
        icon:         { type: String,  default: 'tabler:tag', required: false },                      // of chips and options without their own ('' = none)
        color:        { type: String as PropType<ChipColor>, default: 'primary', required: false },   // of chips without their own
        maxShown:     { type: Number,  default: 0,     required: false },                             // so many chips show, the rest behind "+12" (0: all)

        // texts
        placeholder:  { type: String,  default: '',    required: false },                             // of the search, and on the Add button (default: "Add", translated)
        emptyText:    { type: String,  default: '',    required: false },                             // instead of chips, with addButton or when nothing can be added
        removeLabel:  { type: Function as PropType<(label: string) => string>, default: null, required: false }, // a chip's x (default: "Remove …", translated)
        openLabel:    { type: Function as PropType<(label: string) => string>, default: null, required: false }, // a chip's link (default: "Open …", translated)
    });

    const emit = defineEmits<{
        (e: 'update:modelValue', value: ChipId[]): void;
        (e: 'add', id: ChipId): void;               // one was added (also a created one)
        (e: 'create', label: string): void;         // a text that is no option was added
        (e: 'remove', id: ChipId): void;            // one was removed
        (e: 'move', from: number, to: number): void; // a chip changed its place
        (e: 'search', text: string): void;          // what is searched, once the typing pauses
    }>();

    const { t } = useI18n();
    const slots = useSlots();

    // split fallthrough attributes between the root and the search field
    const attrs = useAttrs();
    const rootAttrs = computed(() => ({ class: attrs.class, style: attrs.style }));
    const inputAttrs = computed(() => {
        const { class: _class, style: _style, ...rest } = attrs;
        return rest;
    });

    const MAX_LISTED = 50;      // rows in the list; the search narrows the rest
    const SEARCH_MS = 300;      // pause in typing before search is emitted
    // size of a chip (slim: TextMark's own), also of the Add button and its search, so they are equally high
    const CHIP_SIZE = { slim: 'text-2xs! px-2! pt-0.5! pb-px!', normal: 'text-xs! px-2.5! py-1!' };
    const DRAG_THRESHOLD = 5;   // px before a press on a chip is a drag

    const name = useFieldName(() => props.name, 'InputsChipPicker');
    const { value: fieldValue, errorMessage, handleBlur, setValue } = useField<ChipId[]>(name, undefined, { initialValue: [...props.modelValue] });

    const root = useTemplateRef<HTMLElement>('root');
    const field = useTemplateRef<HTMLElement>('field');
    const input = useTemplateRef<HTMLInputElement>('input');
    const chipList = useTemplateRef<HTMLElement>('chipList');

    const open = ref(false);
    const searching = ref(false);   // addButton: the search stands in place of the button
    const search = ref('');
    const active = ref(-1);         // marked row of the list
    const current = ref(0);         // the chip whose x is the chips' one stop in the tab order
    const expanded = ref(false);    // maxShown: all chips show

    // #region VALUE

        const ids = computed(() => fieldValue.value ?? []);

        // Every option seen so far: a chosen one keeps its name when the server sends other options
        const seen = shallowRef(new Map<ChipId, ChipOption>());
        watch(() => [props.options, props.chips], () => {
            const all = new Map(seen.value);
            for (const option of [...props.options, ...props.chips]) all.set(option.id, option);
            seen.value = all;
        }, { immediate: true, deep: true });

        // The chosen ones; an unknown id is a created one, or something that no longer exists
        const chosen = computed<ChipOption[]>(() => ids.value.map((id) =>
            seen.value.get(id) ?? { id, label: String(id), missing: !props.creatable && !props.serverSearch && !props.loading }));
        const shownChips = computed(() => props.maxShown > 0 && !expanded.value ? chosen.value.slice(0, props.maxShown) : chosen.value);
        const hiddenCount = computed(() => chosen.value.length - shownChips.value.length);

        const editable = computed(() => !props.disabled && !props.readonly);
        const isFull = computed(() => props.max >= 0 && ids.value.length >= props.max);
        const canRemove = computed(() => editable.value && ids.value.length > props.min);
        const canSort = computed(() => editable.value && props.sortable && ids.value.length > 1);
        const canAdd = computed(() => editable.value && !props.noAdd && !isFull.value);

        // Central update function: field + v-model (validates once). With manualUpdate the parent does it
        const update = (value: ChipId[]) => {
            if (props.manualUpdate) return;
            setValue(value);
            emit('update:modelValue', value);
        };

        // Adds one or more at once, up to max; new names are created
        const addAll = (added: { id: ChipId; isNew: boolean }[]) => {
            const room = props.max < 0 ? Infinity : props.max - ids.value.length;
            const fresh = added.filter(({ id }, index) => !ids.value.includes(id) && added.findIndex((other) => other.id === id) === index).slice(0, Math.max(room, 0));
            if (!fresh.length || !editable.value) return;
            expanded.value = true; // the added one is seen
            update([...ids.value, ...fresh.map(({ id }) => id)]);
            for (const { id, isNew } of fresh) {
                if (isNew) emit('create', String(id));
                emit('add', id);
            }
        };

        // Adds an option; the search starts again for the next one
        const add = (id: ChipId) => {
            addAll([{ id, isNew: false }]);
            clearSearch();
        };

        // Adds typed or pasted names: options by their name, others as new ones
        const addNames = (names: string[]) => {
            addAll(names.map((label) => {
                const option = chipNamed([...props.options, ...chosen.value], label);
                return { id: option?.id ?? label, isNew: !option };
            }));
            clearSearch();
        };

        // Removes one; the focus goes to the chip that takes its place, else to the search
        const remove = async (id: ChipId) => {
            const index = ids.value.indexOf(id);
            if (index < 0 || !canRemove.value) return;
            const hadFocus = !!chipList.value?.contains(document.activeElement);
            update(ids.value.filter((own) => own !== id));
            emit('remove', id);
            await nextTick();
            if (hadFocus) focusChip(Math.min(index, shownChips.value.length - 1));
        };

        // Moves a chip before the one at index before
        const move = (from: number, before: number) => {
            const to = before > from ? before - 1 : before;
            if (to === from || to < 0 || to >= ids.value.length) return;
            update(chipMove(ids.value, from, before));
            emit('move', from, to);
        };

        // Keep the field in sync when the parent changes modelValue (no validation, e.g. on form reset)
        watch(() => props.modelValue, (value) => {
            if (STRINGIFY(value) !== STRINGIFY(fieldValue.value)) setValue([...value], false);
        }, { deep: true });

    // #endregion

    // #region SEARCH

        const left = computed(() => {
            const chosenIds = new Set(ids.value);
            return props.options.filter((option) => !chosenIds.has(option.id) && !option.missing);
        });
        const matches = computed(() => chipGroups(props.serverSearch ? left.value : chipMatches(left.value, search.value)));
        const listed = computed(() => matches.value.slice(0, MAX_LISTED));
        const createText = computed(() => {
            const text = search.value.trim();
            return props.creatable && text && !chipNamed([...props.options, ...chosen.value], text) ? text : '';
        });
        const message = computed(() => {
            if (listed.value.length || createText.value) return '';
            if (search.value.trim() || props.serverSearch) return t('ui.chipPicker.noMatches');
            return props.options.length ? t('ui.chipPicker.nothingLeft') : t('ui.chipPicker.nothing');
        });
        const rowCount = computed(() => listed.value.length + (createText.value ? 1 : 0));

        const show = () => {
            if (!canAdd.value || open.value) return;
            open.value = true;
            active.value = firstRow();
        };
        const hide = () => {
            open.value = false;
            active.value = -1;
        };
        const clearSearch = () => { search.value = ''; };

        // What Enter would choose: the first row once something is typed
        const firstRow = () => {
            if (!search.value.trim() || props.loading) return -1;
            const first = listed.value.findIndex((option) => !option.disabled);
            return first < 0 && createText.value ? listed.value.length : first;
        };

        // The next row that can be chosen, round the end
        const step = (direction: 1 | -1) => {
            const count = rowCount.value;
            let index = active.value < 0 && direction < 0 ? count : active.value;
            for (let tries = 0; tries < count; tries++) {
                index = (index + direction + count) % count;
                if (!listed.value[index]?.disabled) { active.value = index; return; }
            }
        };

        // Chooses the marked row
        const chooseActive = () => {
            const option = listed.value[active.value];
            if (option && !option.disabled) add(option.id);
            else if (createText.value && active.value === listed.value.length) addNames([createText.value]);
        };

        watch(search, () => {
            if (search.value) show();
            // from a server: no row is marked until its results are here, Enter must not choose an old one
            void nextTick(() => { active.value = open.value && !props.serverSearch ? firstRow() : -1; });
        });
        watch([listed, () => props.loading], () => {
            if (open.value && (props.serverSearch || active.value >= rowCount.value)) active.value = firstRow();
        });
        watchDebounced(search, (text) => emit('search', text.trim()), { debounce: SEARCH_MS });
        watch(canAdd, (can) => { if (!can) { hide(); clearSearch(); } });

        const onInputKeydown = (event: KeyboardEvent) => {
            if (event.isComposing) return;
            const atStart = input.value?.selectionStart === 0 && input.value.selectionEnd === 0;

            if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
                event.preventDefault();
                show();
                step(event.key === 'ArrowDown' ? 1 : -1);
            }
            else if (event.key === 'Enter' && (open.value || search.value)) {
                event.preventDefault(); // adds, does not submit the form
                chooseActive();
            }
            else if (event.key === ',' && props.creatable && search.value.trim()) {
                event.preventDefault();
                addNames([search.value]);
            }
            else if (event.key === 'Escape' && open.value) {
                event.stopPropagation(); // only the list closes, not a dialog around it
                hide();
            }
            else if ((event.key === 'Backspace' || event.key === 'ArrowLeft') && atStart && shownChips.value.length) {
                event.preventDefault();
                focusChip(shownChips.value.length - 1);
            }
        };

        // A pasted list adds all its names (creatable)
        const onPaste = (event: ClipboardEvent) => {
            const names = chipSplit(event.clipboardData?.getData('text') ?? '');
            if (!props.creatable || names.length < 2) return;
            event.preventDefault();
            addNames(names);
        };

        // The focus left the picker
        const onFocusout = (event: FocusEvent) => {
            if (root.value?.contains(event.relatedTarget as Node | null)) return;
            if (searching.value && event.target !== input.value && !input.value?.isConnected) return; // the Add button gives its place to the search
            hide();
            clearSearch();
            searching.value = false;
            handleBlur(event);
        };

        // A press on the frame (not on a chip or a button) goes to the search and opens or closes the list
        const onFieldPointer = (event: MouseEvent) => {
            if ((event.target as HTMLElement).closest('[data-chip], button, a')) return;
            if (event.target !== input.value) event.preventDefault();
            input.value?.focus();
            if (open.value && !search.value) hide(); else show();
        };

        // addButton: the search takes the button's place
        const startSearch = async () => {
            searching.value = true;
            await nextTick();
            input.value?.focus();
            show();
        };

    // #endregion

    // #region CHIPS

        const chipLabel = (chip: ChipOption) => props.removeLabel ? props.removeLabel(chip.label) : t('ui.chipPicker.remove', { name: chip.label });
        const linkLabel = (chip: ChipOption) => props.openLabel ? props.openLabel(chip.label) : t('ui.chipPicker.openOne', { name: chip.label });

        // Focuses the x of a chip (-1: the search)
        const focusChip = (index: number) => {
            const button = chipList.value?.querySelectorAll<HTMLElement>('[data-chip]')[index]?.querySelector<HTMLElement>('button');
            if (!button) return focus();
            current.value = index;
            button.focus();
        };
        const focus = () => (input.value ?? root.value?.querySelector<HTMLElement>('[data-chip-add]'))?.focus();

        // Keys on a chip: arrows move between chips, with Alt the chip itself; Delete removes it
        const onChipKeydown = async (event: KeyboardEvent, index: number) => {
            const last = shownChips.value.length - 1;
            const back = event.key === 'ArrowLeft', forward = event.key === 'ArrowRight';
            if (event.altKey && (back || forward)) {
                if (!canSort.value) return;
                event.preventDefault();
                const to = Math.min(Math.max(index + (back ? -1 : 1), 0), last);
                move(index, back ? to : to + 1);
                await nextTick();
                focusChip(to);
                return;
            }
            if (back) focusChip(Math.max(index - 1, 0));
            else if (forward) focusChip(index === last ? -1 : index + 1);
            else if (event.key === 'Home') focusChip(0);
            else if (event.key === 'End') focusChip(last);
            else if (event.key === 'Delete' || event.key === 'Backspace') void remove(shownChips.value[index]!.id);
            else return;
            event.preventDefault();
        };

        // A chip's menu: open it (when it links somewhere), copy its name, remove it
        const chipMenu = (chip: ChipOption): ContextMenuItem[] => [
            { label: linkLabel(chip), icon: 'tabler:external-link', hidden: !chip.to || !!chip.missing, action: () => void navigateTo(chip.to!) },
            { label: t('ui.chipPicker.copy'), icon: 'tabler:copy', action: () => void copyText(chip.label) },
            { type: 'separator' },
            { label: chipLabel(chip), icon: 'tabler:x', color: 'error', disabled: !canRemove.value, action: () => void remove(chip.id) },
        ];

    // #endregion

    // #region DRAG TO REORDER (pointer events: mouse, touch and pen)

        const drag = ref<{ from: number; dx: number; dy: number; before: number } | null>(null);
        let press: { index: number; x: number; y: number; boxes: DOMRect[] } | null = null;

        const onChipPointerDown = (event: PointerEvent, index: number) => {
            if (!canSort.value || event.button !== 0 || (event.target as HTMLElement).closest('button')) return;
            press = { index, x: event.clientX, y: event.clientY, boxes: [] };
            window.addEventListener('pointermove', onDragMove);
            window.addEventListener('pointerup', onDragEnd);
            window.addEventListener('pointercancel', stopDrag);
            window.addEventListener('keydown', onDragKey, true);
        };

        // Starts the drag past the threshold, then the chip follows the pointer
        const onDragMove = (event: PointerEvent) => {
            if (!press) return;
            const dx = event.clientX - press.x, dy = event.clientY - press.y;
            if (!drag.value) {
                if (Math.hypot(dx, dy) < DRAG_THRESHOLD) return;
                hide();
                press.boxes = [...chipList.value?.querySelectorAll('[data-chip]') ?? []].map((chip) => chip.getBoundingClientRect());
            }
            drag.value = { from: press.index, dx, dy, before: chipDropIndex(press.boxes, event.clientX, event.clientY) };
        };
        const onDragEnd = () => {
            const dropped = drag.value;
            stopDrag();
            if (!dropped) return;
            // the click that ends a drag must not open the chip's link
            window.addEventListener('click', blockClick, { capture: true, once: true });
            setTimeout(() => window.removeEventListener('click', blockClick, true));
            move(dropped.from, dropped.before);
        };
        const blockClick = (event: MouseEvent) => {
            event.preventDefault();
            event.stopPropagation();
        };
        // Escape: the chip goes back to its place
        const onDragKey = (event: KeyboardEvent) => {
            if (event.key !== 'Escape' || !drag.value) return;
            event.stopPropagation();
            stopDrag();
        };
        const stopDrag = () => {
            press = null;
            drag.value = null;
            window.removeEventListener('pointermove', onDragMove);
            window.removeEventListener('pointerup', onDragEnd);
            window.removeEventListener('pointercancel', stopDrag);
            window.removeEventListener('keydown', onDragKey, true);
        };
        // The line that shows where the chip lands: before this one, or after the last
        const dropSide = (index: number): 'before' | 'after' | null => {
            const at = drag.value;
            if (!at || at.before === at.from || at.before === at.from + 1) return null;
            return at.before === index ? 'before' : at.before === shownChips.value.length && index === at.before - 1 ? 'after' : null;
        };

        onBeforeUnmount(stopDrag);

    // #endregion

    const hasInput = computed(() => !props.noAdd && (!props.addButton || searching.value));
    // nothing can be typed: the search takes no room (it could start a new row), but keeps the focus for the keyboard
    const isSearchHidden = computed(() => !props.addButton && !!chosen.value.length && (isFull.value || props.readonly));
    const hasCount = computed(() => props.max >= 0 && !props.noAdd);
    const inputPlaceholder = computed(() => isFull.value ? '' : props.placeholder || t('ui.chipPicker.add'));
    // the search asks only for the width of its text, so it stays in the row of the chips while that fits (ch: width of a 0)
    const searchBasis = computed(() => props.addButton ? '5rem' : `${Math.max((search.value || inputPlaceholder.value).length, 3) + 1}ch`);
    const listId = computed(() => `${name.value}-list`);
    const describedBy = computed(() => [
        isNonEmptyString(props.description) || slots.description ? `${name.value}-description` : '',
        isNonEmptyString(props.hint) || slots.below ? `${name.value}-hint` : '',
        errorMessage.value ? `${name.value}-error` : '',
    ].filter(Boolean).join(' ') || undefined);

    // the last chip may have been the tab stop
    watch(() => shownChips.value.length, (count) => { current.value = Math.min(current.value, Math.max(count - 1, 0)); });

    defineExpose({ update, add, remove, focus });
</script>

<template>
    <InputsHelpersInputWrapper v-bind="rootAttrs" :input-id="name" :label="label" :description="description" :required="required" :slim="slim"
        :hint="hint" :error-message="errorMessage" :error-absolute="errorAbsolute" :hint-absolute="hintAbsolute" :messages-absolute="messagesAbsolute"
        :error-position="errorPosition" :error-style="errorStyle">
        <template v-if="$slots.label" #label> <slot name="label"/> </template>
        <template v-if="$slots.description" #description> <slot name="description"/> </template>

        <template #input>
            <div ref="root" class="min-w-0" @focusout="onFocusout">
                <!-- FIELD: a frame like the other inputs, or none (addButton) -->
                <div ref="field" class="relative flex flex-wrap items-center rounded-md transition-300"
                    :class="[
                        slim ? 'gap-1' : 'gap-1.5',

                        // frame, error vs normal
                        addButton ? '' : [slim ? 'min-h-7 px-1.5 py-1' : 'min-h-12 px-3 py-2', 'backdrop-blur-sm', errorMessage
                            ? 'input-bg-error input-ring-error input-text-error focus-within-input-ring-error'
                            : 'input-bg input-ring input-text focus-within-input-ring'],

                        // room for the count
                        hasCount && !addButton ? (slim ? 'pr-12' : 'pr-14') : '',

                        // states
                        { 'cursor-text': canAdd && !addButton, 'opacity-25 cursor-not-allowed': disabled, 'opacity-50': readonly && !disabled },
                    ]" @mousedown="onFieldPointer">

                    <span v-if="!chosen.length && emptyText && (addButton || noAdd)" class="opacity-60" :class="slim ? 'text-xs' : 'text-sm'">{{ emptyText }}</span>

                    <!-- CHIPS (contents: they wrap together with the search) -->
                    <ul ref="chipList" role="list" class="contents" :aria-label="label || $t('ui.chipPicker.list')">
                        <li v-for="(chip, index) in shownChips" :key="chip.id" data-chip v-context-menu="() => chipMenu(chip)"
                            class="relative flex min-w-0 max-w-full"
                            :class="[
                                canSort ? (drag ? 'cursor-grabbing' : 'cursor-grab touch-none select-none') : 'cursor-default',
                                { 'z-1 opacity-75 pointer-events-none': drag?.from === index },
                            ]"
                            :style="drag?.from === index ? { transform: `translate(${drag.dx}px, ${drag.dy}px)` } : undefined"
                            @pointerdown="onChipPointerDown($event, index)" @keydown="onChipKeydown($event, index)" @focusin="current = index">

                            <span v-if="dropSide(index)" aria-hidden="true" class="absolute inset-y-0 w-0.5 rounded-full bg-UI-primary-light dark:bg-UI-primary-dark"
                                :class="dropSide(index) === 'before' ? (slim ? '-left-0.75' : '-left-1') : (slim ? '-right-0.75' : '-right-1')"/>

                            <TextMark :uppercase="false" :color="chip.missing ? 'warning' : chip.color ?? color" :icon="chip.missing ? 'tabler:alert-triangle' : chip.icon ?? icon"
                                :removable="canRemove" :remove-label="chipLabel(chip)" :remove-tabindex="index === current ? 0 : -1"
                                class="max-w-full min-w-0" :class="CHIP_SIZE[slim ? 'slim' : 'normal']" v-tip="chip.missing ? $t('ui.chipPicker.missing') : ''" @remove="remove(chip.id)">
                                <slot name="chip" :chip="chip">
                                    <NuxtLink v-if="chip.to && !chip.missing" :to="chip.to" draggable="false" :aria-label="linkLabel(chip)" v-tip="linkLabel(chip)"
                                        class="truncate rounded-sm underline-offset-2 hover:underline outline-none focus-visible:ring-1 focus-visible:ring-current">{{ chip.label }}</NuxtLink>
                                    <span v-else class="truncate" :class="{ italic: chip.missing }">{{ chip.label }}</span>
                                </slot>
                            </TextMark>
                        </li>
                    </ul>

                    <!-- THE REST OF THE CHIPS -->
                    <button v-if="hiddenCount || (expanded && maxShown > 0 && chosen.length > maxShown)" type="button" :aria-expanded="expanded" :disabled="disabled"
                        :aria-label="hiddenCount ? $t('ui.chipPicker.showMore', { n: hiddenCount }) : undefined" v-tip="hiddenCount ? $t('ui.chipPicker.showMore', { n: hiddenCount }) : ''"
                        class="shrink-0 px-1.5 rounded-full font-semibold cursor-pointer opacity-70 hover:opacity-100 transition-300 outline-none
                            focus-visible:ring-2 focus-visible:ring-UI-primary-light dark:focus-visible:ring-UI-primary-dark"
                        :class="slim ? 'text-2xs' : 'text-xs'" @click="expanded = !expanded">
                        {{ hiddenCount ? `+${hiddenCount}` : $t('ui.chipPicker.showLess') }}
                    </button>

                    <!-- SEARCH -->
                    <input v-if="hasInput" v-bind="inputAttrs" :id="name" ref="input" v-model="search" type="text" role="combobox" autocomplete="off" :maxlength="200"
                        :placeholder="inputPlaceholder" :disabled="disabled" :readonly="readonly || isFull"
                        aria-autocomplete="list" :aria-expanded="open" :aria-controls="open ? listId : undefined"
                        :aria-activedescendant="open && active >= 0 ? `${listId}-${active}` : undefined"
                        :aria-label="label ? undefined : inputPlaceholder || $t('ui.chipPicker.search')" :aria-describedby="describedBy"
                        :aria-required="required || undefined" :aria-invalid="!!errorMessage || undefined"
                        class="bg-transparent outline-none placeholder:text-current placeholder:opacity-50"
                        :class="[
                            isSearchHidden ? 'absolute bl-0 w-px opacity-0 pointer-events-none' : 'grow min-w-0 max-w-full',
                            // addButton: as high as a chip
                            addButton
                                ? ['max-w-60 rounded-full input-bg input-ring focus:ring-2 focus:ring-UI-primary-light dark:focus:ring-UI-primary-dark', CHIP_SIZE[slim ? 'slim' : 'normal']]
                                : slim ? 'h-5 text-xs' : 'h-7 text-sm',
                        ]"
                        :style="{ flexBasis: searchBasis }" @keydown="onInputKeydown" @paste="onPaste">

                    <!-- ADD BUTTON (addButton) -->
                    <ButtonsButton v-else-if="addButton && !noAdd" :id="name" slim outline type="button" data-chip-add text-class="gap-1" :disabled="!canAdd"
                        class="min-h-0! rounded-full!" :class="CHIP_SIZE[slim ? 'slim' : 'normal']"
                        :aria-describedby="describedBy" @click="startSearch">
                        <Icon name="tabler:plus" class="text-xs" aria-hidden="true"/>{{ placeholder || $t('ui.chipPicker.add') }}
                    </ButtonsButton>

                    <!-- HOW MANY OF THE MOST -->
                    <span v-if="hasCount" class="shrink-0 text-2xs tabular-nums"
                        :class="[isFull ? 'font-semibold' : 'opacity-60', addButton ? '' : ['absolute top-1/2 -translate-y-1/2', slim ? 'right-2' : 'right-3']]"
                        v-tip="isFull ? $t('ui.chipPicker.full', { max }) : ''">
                        <span aria-hidden="true">{{ ids.length }} / {{ max }}</span>
                        <span class="sr-only" role="status">{{ isFull ? $t('ui.chipPicker.full', { max }) : '' }}</span>
                    </span>
                </div>

                <!-- LIST -->
                <InputsChipPickerList v-if="open" :anchor="field" :list-id="listId" :label="label || $t('ui.chipPicker.search')" :options="listed" :active="active" :create="createText"
                    :icon="icon" :message="message" :more="matches.length - listed.length" :loading="loading" :slim="slim"
                    @choose="add($event.id)" @create="addNames([createText])" @point="active = $event">
                    <template v-if="$slots.option" #option="{ option }"> <slot name="option" :option="option"/> </template>
                </InputsChipPickerList>
            </div>
        </template>

        <template v-if="$slots.below" #below> <slot name="below"/> </template>
    </InputsHelpersInputWrapper>
</template>
