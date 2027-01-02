<!-- @version 1.1.2 (InputsDate, see utils/componentVersions.ts) -->
<script setup lang="ts">
    import { inputBaseProps } from '../../utils/inputs/props';

    // attributes (aria-*, data-*, @keydown, ...) go to the <input>; class/style stay on the root
    defineOptions({ inheritAttrs: false });

    const props = defineProps({
        // disabled, readonly, required, label, description, hint, hintAbsolute, errorAbsolute, messagesAbsolute, errorPosition, errorStyle, slim
        ...inputBaseProps,

        // v-model value: 'YYYY-MM-DD', with time a timestamp in ms; null when empty
        modelValue: { type: [String, Number, null] as PropType<string | number | null>, default: null, required: false },

        // form field props
        name:        { type: String,  default: "",    required: false }, // input name/id (also used for form + validation)
        placeholder: { type: String,  default: "",    required: false }, // placeholder text shown when empty ("" = the date format, e.g. dd.mm.yyyy)

        // optional icon
        icon:        { type: String,  default: "",    required: false }, // Iconify icon

        // date behavior props
        time:        { type: Boolean, default: false, required: false }, // picks a time too, the value is then a timestamp (ms)
        min:         { type: [String, Number], default: null, required: false }, // earliest allowed date ('YYYY-MM-DD') or moment (timestamp)
        max:         { type: [String, Number], default: null, required: false }, // latest allowed date ('YYYY-MM-DD', the whole day) or moment (timestamp)
        weekStart:   { type: Number,  default: null,  required: false }, // first day of the week, 0 = Sunday … 6 = Saturday (null = by language)
        clearable:   { type: Boolean, default: false, required: false }, // shows a Clear button in the calendar
    });

    // Vue v-model emit definition
    const emit = defineEmits<{ (e: 'update:modelValue', value: string | number | null): void }>();

    const themeStore = useThemeStore();
    const { t } = useI18n();

    // split fallthrough attributes between the root and the <input>
    const attrs = useAttrs();
    const rootAttrs = computed(() => ({ class: attrs.class, style: attrs.style }));
    const inputAttrs = computed(() => {
        const { class: _class, style: _style, ...rest } = attrs;
        return rest;
    });

    // reactive reference to field name
    const name = useFieldName(() => props.name, 'InputsDate'); // given name or a unique fallback

    // form field integration (vee-validate useField)
    const {
        value: inputValue, // reactive input value ('YYYY-MM-DD', a timestamp or null)
        errorMessage,      // validation error message
        handleBlur,        // blur handler for validation trigger
    } = useField<string | number | null>(name, undefined, {
        initialValue: props.modelValue,
    });

    type View = 'days' | 'months' | 'years' | 'hours' | 'minutes';

    const WEEK_DAYS = 7;
    const GRID_DAYS = 42;      // 6 weeks, so the calendar keeps its height in every month
    const YEARS_PER_PAGE = 12;
    const GRID_COLUMNS = 3;    // columns of the month, year and minute views
    const HOUR_COLUMNS = 4;    // columns of the hour view
    const MINUTE_STEP = 5;     // minutes between the cells of the minute view (any minute can be typed or stepped to)
    const MINUTE_MS = 60_000;
    const GAP = 6;             // px between the input and the calendar
    const MARGIN = 8;          // px kept from the window edges

    const fieldRef = ref<HTMLElement | null>(null);         // input container, the calendar opens next to it
    const inputField = ref<HTMLInputElement | null>(null);  // reference to actual input element
    const calendarRef = ref<HTMLElement | null>(null);      // teleported calendar
    const position = ref({ top: '0px', left: '0px' });      // calendar position (viewport coordinates)

    const show = ref(false);                                // calendar visibility
    const view = ref<View>('days');                         // what the grid shows
    const today = ref(todayIsoDate());                      // refreshed on every opening
    const cursor = ref(today.value);                        // date the calendar is at: decides the month shown, moved by the keyboard
    const cursorVisible = ref(false);                       // the keyboard moves the cursor: show it, Enter picks it
    const nowMinutes = ref(0);                              // time of the last opening, used until a time is picked
    const draft = ref<string | null>(null);                 // text being typed; null when the field shows the formatted value

    // ------------------------------------------------------------------ language & limits

    const language = computed(() => intlLocale());
    const partOrder = computed(() => datePartOrder(language.value));
    const firstDay = computed(() => props.weekStart ?? firstWeekday(language.value));

    // Formats a date in the language of the app
    const format = (value: string | null, options: Intl.DateTimeFormatOptions) => formatIsoDate(value, language.value, options);

    // Numeric date, as shown in the field
    const formatShort = (value: string | null) => format(value, { day: '2-digit', month: '2-digit', year: 'numeric' });

    const SHORT_MOMENT = { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' } as const;

    // Numeric date and time of a timestamp, as shown in the field; '' when it is not one
    const formatMoment = (value: unknown) => splitTimestamp(value)
        ? new Intl.DateTimeFormat(language.value, SHORT_MOMENT).format(value as number) : '';

    // The date format as a placeholder (dd. mm. yyyy.), made from the language's own order and separators
    const formatHint = computed(() => {
        const labels: Record<string, string> = {
            day: t('ui.date.format.day'), month: t('ui.date.format.month'), year: t('ui.date.format.year'),
            hour: t('ui.date.format.hour'), minute: t('ui.date.format.minute'), dayPeriod: 'AM/PM',
        };
        return new Intl.DateTimeFormat(language.value, props.time ? SHORT_MOMENT : { day: '2-digit', month: '2-digit', year: 'numeric' })
            .formatToParts(new Date()).map((part) => labels[part.type] ?? part.value).join('');
    });

    // The value split into its date and its time (minutes after midnight; null without one)
    const selected = computed<{ date: string; minutes: number | null } | null>(() => {
        if (props.time) return splitTimestamp(inputValue.value);
        return isIsoDate(inputValue.value) ? { date: inputValue.value, minutes: null } : null;
    });

    const displayValue = computed(() => {
        if (draft.value !== null) return draft.value;
        return props.time ? formatMoment(inputValue.value) : formatShort(selected.value?.date ?? null);
    });

    // One limit: its date, and the first and last moment it allows (a date stands for its whole day)
    const readLimit = (value: unknown, fallback: string) => {
        const moment = splitTimestamp(value);
        if (moment) return { date: moment.date, from: value as number, until: value as number, given: true };
        const given = isIsoDate(value);
        const date = given ? value : fallback;
        return { date, from: toTimestamp(date, 0), until: toTimestamp(date, MINUTES_PER_DAY - 1) + MINUTE_MS - 1, given };
    };

    // min/max, swapped if given the wrong way round; without them the whole supported range
    const bounds = computed(() => {
        let min = readLimit(props.min, MIN_ISO_DATE);
        let max = readLimit(props.max, MAX_ISO_DATE);
        if (props.time ? min.from > max.until : min.date > max.date) {
            if (import.meta.dev) console.warn(`[InputsDate:${name.value}] min (${props.min}) is after max (${props.max}), swapping them.`);
            [min, max] = [max, min];
        }
        return { min: min.date, max: max.date, from: min.from, until: max.until, hasMin: min.given, hasMax: max.given };
    });

    // Keeps a date within min/max
    const clamp = (value: string) => clampIsoDate(value, bounds.value.min, bounds.value.max);

    // Keeps a moment within min/max
    const clampMoment = (value: number) => Math.min(Math.max(value, bounds.value.from), bounds.value.until);

    // Why a date outside min/max cannot be picked (with the time, where a limit has one)
    const limitText = computed(() => {
        const { min, max, from, until, hasMin, hasMax } = bounds.value;
        const exact = props.time && (typeof props.min === 'number' || typeof props.max === 'number');
        const params = {
            min: exact ? formatMoment(from) : formatShort(min),
            max: exact ? formatMoment(until) : formatShort(max),
        };
        if (hasMin && hasMax) return t('ui.date.between', params);
        return hasMin ? t('ui.date.from', params) : t('ui.date.until', params);
    });

    // ------------------------------------------------------------------ v-model

    // Central update function (syncs local + parent state): keeps the date within min/max, ignores text that is not a date.
    // keepDraft: called while typing, so the typed text stays as it is
    const update = (value: string | number | null, keepDraft = false) => {
        if (value !== null && !(props.time ? splitTimestamp(value) : isIsoDate(value))) return;
        const newValue = typeof value === 'number' ? clampMoment(value) : value === null ? null : clamp(value);

        if (!keepDraft) draft.value = null;
        inputValue.value = newValue;
        if (newValue !== props.modelValue) emit('update:modelValue', newValue);
    };

    // The value for a date: with time a timestamp, at the given time or the one the field is at
    const valueOf = (date: string, minutes: number | null = null) =>
        props.time ? toTimestamp(date, minutes ?? currentMinutes.value) : date;

    // ------------------------------------------------------------------ typing

    // Reads the typed text as a date, and with time also its time
    const parseDraft = (text: string) => {
        if (props.time) return parseTypedDateTime(text, partOrder.value);
        const date = parseTypedDate(text, partOrder.value);
        return date ? { date, minutes: null } : null;
    };

    // Whether the text may still become something else when typed on, so it waits for the commit: a two-digit year
    // (31.12.20|26), and with time a missing time, minutes (14:|30) or AM / PM
    const isUnfinished = (text: string, minutes: number | null) => {
        if (!/\d{4}/.test(text)) return true;
        if (!props.time) return false;
        return minutes === null || !/(\d{2}|\d[:.])\d{2}\s*([ap]\.?\s?m\.?)?$/i.test(text.trim()) || (dayPeriods.value && !/m\.?$/i.test(text.trim()));
    };

    // Keeps the typed text and applies it as soon as it is a whole, allowed date
    const handleInput = (event: Event) => {
        const text = (event.target as HTMLInputElement).value;
        draft.value = text;
        cursorVisible.value = false;

        if (!text.trim()) return update(null, true);
        const typed = parseDraft(text);
        if (!typed || isUnfinished(text, typed.minutes)) return;
        const value = valueOf(typed.date, typed.minutes);
        if (value !== (typeof value === 'number' ? clampMoment(value) : clamp(value))) return;
        update(value, true);
        cursor.value = typed.date;
        view.value = 'days';
    };

    // Applies the typed text; text that is not a date goes back to the last value
    const commitDraft = () => {
        if (draft.value === null) return;
        if (!draft.value.trim()) return update(null);
        if (!show.value) refreshNow(); // a date typed without a time gets the current one
        const typed = parseDraft(draft.value);
        draft.value = null;
        if (!typed) return;
        update(valueOf(typed.date, typed.minutes));
        cursor.value = clamp(typed.date);
    };

    // Leaving the field applies the text, then validates
    const onBlur = (event: Event) => {
        commitDraft();
        handleBlur(event);
    };

    // ------------------------------------------------------------------ open / close

    // Opens the calendar at the selected date (or today)
    const open = () => {
        if (props.disabled || props.readonly || show.value) return;
        refreshNow();
        cursor.value = clamp(selected.value?.date ?? today.value);
        cursorVisible.value = false;
        view.value = 'days';
        show.value = true;
    };

    // Closes the calendar
    const close = () => { show.value = false; };

    // Calendar button: the focus stays in the input, so typing and the keyboard keep working
    const toggleFromButton = () => {
        if (props.disabled || props.readonly) return;
        inputField.value?.focus();
        if (show.value) close();
        else open();
    };

    // Click on the field
    const openFromField = () => {
        inputField.value?.focus();
        open();
    };

    // ------------------------------------------------------------------ calendar

    // The part of a date that names its month or year
    const monthKey = (value: string) => value.slice(0, 7);
    const yearOf = (value: string) => Number(value.slice(0, 4));

    // First year of the page of years a date is on
    const yearPage = (value: string) => Math.floor(yearOf(value) / YEARS_PER_PAGE) * YEARS_PER_PAGE;

    // Weekday names, from the first day of the week (2023-01-01 is a Sunday)
    const weekdays = computed(() => Array.from({ length: WEEK_DAYS }, (_, index) => {
        const date = addIsoDays('2023-01-01', firstDay.value + index);
        return { short: format(date, { weekday: 'short' }), long: format(date, { weekday: 'long' }) };
    }));

    // Days of the month shown, filled up with the days around it, in weeks
    const weeks = computed(() => {
        const first = `${monthKey(cursor.value)}-01`;
        const offset = (isoWeekday(first) - firstDay.value + WEEK_DAYS) % WEEK_DAYS;
        const days = Array.from({ length: GRID_DAYS }, (_, index) => addIsoDays(first, index - offset)).map((date) => ({
            date,
            label: String(Number(date.slice(8))),
            name: format(date, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }),
            outside: monthKey(date) !== monthKey(first),
            blocked: date !== clamp(date),
            selected: date === selected.value?.date,
            today: date === today.value,
        }));
        return Array.from({ length: GRID_DAYS / WEEK_DAYS }, (_, index) => days.slice(index * WEEK_DAYS, (index + 1) * WEEK_DAYS));
    });

    // Months of the year, or years of the page: each with the date the cursor goes to
    const periods = computed(() => {
        const { min, max } = bounds.value;
        const picked = selected.value?.date ?? '';

        if (view.value === 'months') {
            const month = Number(cursor.value.slice(5, 7));
            return Array.from({ length: 12 }, (_, index) => {
                const date = addIsoMonths(cursor.value, index + 1 - month);
                const key = monthKey(date);
                return {
                    key,
                    date: clamp(date),
                    label: format(date, { month: 'short' }),
                    name: format(date, { month: 'long', year: 'numeric' }),
                    blocked: key < monthKey(min) || key > monthKey(max),
                    selected: monthKey(picked) === key,
                    current: monthKey(today.value) === key,
                    cursor: monthKey(cursor.value) === key,
                };
            });
        }

        const start = yearPage(cursor.value);
        return Array.from({ length: YEARS_PER_PAGE }, (_, index) => {
            const year = start + index;
            return {
                key: String(year),
                date: clamp(addIsoMonths(cursor.value, (year - yearOf(cursor.value)) * 12)),
                label: String(year),
                name: String(year),
                blocked: year < yearOf(min) || year > yearOf(max),
                selected: yearOf(picked) === year,
                current: yearOf(today.value) === year,
                cursor: yearOf(cursor.value) === year,
            };
        });
    });

    // Title over the grid; a click on it goes one level up
    const title = computed(() => {
        if (view.value === 'days') return format(cursor.value, { month: 'long', year: 'numeric' });
        if (view.value === 'months') return String(yearOf(cursor.value));
        if (view.value === 'hours') return t('ui.date.chooseHour');
        if (view.value === 'minutes') return t('ui.date.chooseMinute');
        return `${yearPage(cursor.value)} – ${yearPage(cursor.value) + YEARS_PER_PAGE - 1}`;
    });

    // What the title button does ('' in the last level)
    const titleTip = computed(() => {
        if (isTimeView.value) return t('ui.date.backToDays');
        if (view.value === 'days') return t('ui.date.chooseMonth');
        return view.value === 'months' ? t('ui.date.chooseYear') : '';
    });

    // Goes from days to months to years
    const zoomOut = () => {
        if (view.value === 'years') return;
        if (isTimeView.value) { view.value = 'days'; return; }
        view.value = view.value === 'days' ? 'months' : 'years';
    };

    // Opens a month or year from its grid
    const zoomIn = (date: string) => {
        cursor.value = date;
        view.value = view.value === 'years' ? 'months' : 'days';
    };

    // The cursor one page (month, year or 12 years) earlier or later
    const pageTarget = (direction: 1 | -1) => {
        const months = { days: 1, months: 12, years: YEARS_PER_PAGE * 12, hours: 0, minutes: 0 }[view.value];
        return clamp(addIsoMonths(cursor.value, direction * months));
    };

    // Whether there is anything to show on the page before / after this one
    const hasPage = (direction: 1 | -1) => {
        if (isTimeView.value) return false;
        const target = pageTarget(direction);
        if (view.value === 'days') return monthKey(target) !== monthKey(cursor.value);
        if (view.value === 'months') return yearOf(target) !== yearOf(cursor.value);
        return yearPage(target) !== yearPage(cursor.value);
    };

    // The arrows next to the title
    const pageButtons = computed(() => {
        const labels = {
            hours: ['', ''],
            minutes: ['', ''],
            days:   [t('ui.date.previousMonth'), t('ui.date.nextMonth')],
            months: [t('ui.date.previousYear'),  t('ui.date.nextYear')],
            years:  [t('ui.date.previousYears'), t('ui.date.nextYears')],
        }[view.value];
        return {
            previous: { label: labels[0], enabled: hasPage(-1) },
            next:     { label: labels[1], enabled: hasPage(1) },
        };
    });

    // Turns the page
    const turnPage = (direction: 1 | -1) => {
        if (hasPage(direction)) cursor.value = pageTarget(direction);
    };

    // Picks a day and closes the calendar; with time it stays open for the time (the keyboard goes on to the hours)
    const pick = (date: string, byKeyboard = false) => {
        if (date !== clamp(date)) return;
        update(valueOf(date));
        cursor.value = date;
        if (!props.time) close();
        else if (byKeyboard) view.value = 'hours';
    };

    // Clears the value and closes the calendar
    const clear = () => {
        update(null);
        close();
    };

    // ------------------------------------------------------------------ time

    const isTimeView = computed(() => view.value === 'hours' || view.value === 'minutes');
    const dayPeriods = computed(() => usesDayPeriod(language.value));

    // Time the field is at: the picked one, or the current time until there is one
    const currentMinutes = computed(() => selected.value?.minutes ?? nowMinutes.value);

    // Reads the clock again
    function refreshNow() {
        const now = splitTimestamp(Date.now())!;
        today.value = now.date;
        nowMinutes.value = now.minutes;
    }

    const twoDigits = (value: number) => String(value).padStart(2, '0');
    const periodOf = (minutes: number) => minutes < MINUTES_PER_DAY / 2 ? 'AM' : 'PM';

    // Hour of a time as the language writes it: 14, or 2 with AM / PM next to it
    const hourLabel = (minutes: number) => {
        const hour = Math.floor(minutes / 60);
        return dayPeriods.value ? String(hour % 12 || 12) : twoDigits(hour);
    };

    // Sets the time; the date stays (an empty field gets the one the calendar is at)
    const setTime = (minutes: number) => update(toTimestamp(selected.value?.date ?? cursor.value, minutes));

    // Moves the time by minutes, staying on the same day (23:59 goes on to 00:00)
    const stepTime = (minutes: number) => {
        commitDraft();
        const date = selected.value?.date ?? cursor.value;
        const target = (selected.value ? inputValue.value as number : toTimestamp(date, currentMinutes.value)) + minutes * MINUTE_MS;
        if (splitTimestamp(target)?.date === date) update(target);
        else setTime((currentMinutes.value + minutes + MINUTES_PER_DAY) % MINUTES_PER_DAY);
    };

    // Mouse wheel over the hours or minutes
    const wheelTime = (event: WheelEvent, minutes: number) => { if (event.deltaY) stepTime(event.deltaY < 0 ? minutes : -minutes); };

    // The two parts of the time under the calendar
    const timeParts = computed(() => [
        { view: 'hours' as const, step: 60, label: hourLabel(currentMinutes.value),
          choose: t('ui.date.chooseHour'), less: t('ui.date.previousHour'), more: t('ui.date.nextHour') },
        { view: 'minutes' as const, step: 1, label: twoDigits(currentMinutes.value % 60),
          choose: t('ui.date.chooseMinute'), less: t('ui.date.previousMinute'), more: t('ui.date.nextMinute') },
    ]);

    // Hours of the day, or minutes of the hour: each with the time it sets
    const timeCells = computed(() => {
        const date = selected.value?.date ?? cursor.value;
        const now = currentMinutes.value;
        const hours = view.value === 'hours';
        const hour = Math.floor(now / 60);
        return Array.from({ length: hours ? 24 : 60 / MINUTE_STEP }, (_, index) => {
            const minutes = hours ? index * 60 + now % 60 : hour * 60 + index * MINUTE_STEP;
            const start = toTimestamp(date, hours ? index * 60 : minutes);
            return {
                key: index * (hours ? 1 : MINUTE_STEP),
                minutes,
                label: hours ? `${hourLabel(minutes)}${dayPeriods.value ? ` ${periodOf(minutes)}` : ''}`
                    : `${hourLabel(minutes)}:${twoDigits(minutes % 60)}`,
                blocked: start > bounds.value.until || start + (hours ? 60 : 1) * MINUTE_MS <= bounds.value.from,
                selected: !!selected.value && (hours ? index === hour : minutes === now),
            };
        });
    });

    // Picks an hour and goes on to the minutes, or picks the minutes and goes back to the days
    const pickTime = (cell: { minutes: number; blocked: boolean }) => {
        if (cell.blocked) return;
        setTime(cell.minutes);
        view.value = view.value === 'hours' ? 'minutes' : 'days';
    };

    // Opens the hours or minutes, a second click goes back to the days
    const toggleTimeView = (target: 'hours' | 'minutes') => {
        commitDraft();
        view.value = view.value === target ? 'days' : target;
    };

    // Sets the current date, with time the current moment
    const isNowBlocked = computed(() => props.time
        ? toTimestamp(today.value, nowMinutes.value) !== clampMoment(toTimestamp(today.value, nowMinutes.value))
        : today.value !== clamp(today.value));
    const pickNow = () => {
        refreshNow();
        if (isNowBlocked.value) return;
        if (!props.time) return pick(today.value);
        update(toTimestamp(today.value, nowMinutes.value));
        cursor.value = today.value;
        view.value = 'days';
    };

    // ------------------------------------------------------------------ keyboard (the focus stays in the input)

    // id of a grid cell, so aria-activedescendant can point at the cursor
    const cellId = (key: string) => `${name.value}-cell-${key}`;
    const activeCell = computed(() => {
        if (!show.value || !cursorVisible.value) return undefined;
        if (isTimeView.value) {
            const cell = timeCells.value.find((item) => item.selected);
            return cell && cellId(String(cell.key));
        }
        const length = { days: 10, months: 7, years: 4, hours: 0, minutes: 0 }[view.value];
        return cellId(cursor.value.slice(0, length));
    });

    // The date an arrow, Page or Home/End key moves the cursor to; null for other keys
    const keyTarget = (event: KeyboardEvent): string | null => {
        const date = cursor.value;
        const days = view.value === 'days';
        const unit = view.value === 'years' ? 12 : 1;    // months in one cell of the month / year view
        const weekday = (isoWeekday(date) - firstDay.value + WEEK_DAYS) % WEEK_DAYS;

        switch (event.key) {
            case 'ArrowLeft':  return days ? addIsoDays(date, -1) : addIsoMonths(date, -unit);
            case 'ArrowRight': return days ? addIsoDays(date, 1) : addIsoMonths(date, unit);
            case 'ArrowUp':    return days ? addIsoDays(date, -WEEK_DAYS) : addIsoMonths(date, -unit * GRID_COLUMNS);
            case 'ArrowDown':  return days ? addIsoDays(date, WEEK_DAYS) : addIsoMonths(date, unit * GRID_COLUMNS);
            case 'PageUp':     return days && event.shiftKey ? addIsoMonths(date, -12) : pageTarget(-1);
            case 'PageDown':   return days && event.shiftKey ? addIsoMonths(date, 12) : pageTarget(1);
            case 'Home':       return days ? addIsoDays(date, -weekday) : null;
            case 'End':        return days ? addIsoDays(date, WEEK_DAYS - 1 - weekday) : null;
            default:           return null;
        }
    };

    // Arrow keys in the hour and minute views change the time right away; 0 for other keys
    const timeKeyStep = (key: string) => {
        const [cell, columns] = view.value === 'hours' ? [60, HOUR_COLUMNS] : [MINUTE_STEP, GRID_COLUMNS];
        const steps: Record<string, number> = { ArrowLeft: -cell, ArrowRight: cell, ArrowUp: -cell * columns, ArrowDown: cell * columns };
        return steps[key] ?? 0;
    };

    // Enter: applies the typed text, or picks what the cursor is on
    const onEnter = (event: KeyboardEvent) => {
        const typed = draft.value !== null;
        commitDraft();
        if (!show.value) return; // a closed calendar lets Enter submit the form
        event.preventDefault();
        if (typed || !cursorVisible.value) close();
        else if (view.value === 'hours') view.value = 'minutes';
        else if (view.value === 'minutes') close();
        else if (view.value === 'days') pick(cursor.value, true);
        else zoomIn(cursor.value);
    };

    // ⇑/⇓ open the calendar; while it is open the keys move the cursor, Enter picks, Escape closes
    const onKeydown = (event: KeyboardEvent) => {
        if (props.disabled || props.readonly) return;
        if (event.key === 'Enter') return onEnter(event);

        if (!show.value) {
            if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
            event.preventDefault();
            commitDraft();
            open();
            cursorVisible.value = true;
            return;
        }

        if (event.key === 'Escape') {
            event.preventDefault();
            event.stopPropagation(); // only the calendar closes, not a dialog around it
            return close();
        }

        // while typing, these move the caret or select text
        const caretKey = ['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key);
        if (event.ctrlKey || event.metaKey || event.altKey || (caretKey && (draft.value !== null || event.shiftKey))) return;

        if (isTimeView.value) {
            if (!timeKeyStep(event.key)) return;
            event.preventDefault();
            stepTime(timeKeyStep(event.key));
            cursorVisible.value = true;
            return;
        }

        if (keyTarget(event) === null) return;
        event.preventDefault();
        commitDraft(); // may move the cursor, so the target is read after it
        cursor.value = clamp(keyTarget(event) ?? cursor.value);
        cursorVisible.value = true;
    };

    // Look of the calendar's buttons and cells
    const buttonClass = (state: { selected?: boolean; current?: boolean; blocked?: boolean; cursor?: boolean } = {}) => [
        'rounded-md transition-150',
        state.selected
            ? 'bg-UI-primary-light dark:bg-UI-primary-dark text-UI-text-light dark:text-UI-text-dark font-bold'
            : state.current ? 'text-UI-primary-light dark:text-UI-primary-dark font-bold' : '',
        state.blocked
            ? 'opacity-25 cursor-not-allowed'
            : state.selected
                ? 'cursor-pointer hover:bg-UI-primary-light/75 dark:hover:bg-UI-primary-dark/75'
                : 'cursor-pointer hover:bg-UI-primary-light/10 dark:hover:bg-UI-primary-dark/10',
        state.cursor ? 'ring-2 ring-UI-primary-light dark:ring-UI-primary-dark' : '',
        state.cursor && state.selected ? 'ring-offset-2 ring-offset-UI-bg-light dark:ring-offset-UI-bg-dark' : '',
    ];

    // ------------------------------------------------------------------ positioning

    // Places the calendar under the field (above when it only fits there), inside the window
    const calculatePosition = () => {
        if (!fieldRef.value || !calendarRef.value) return;
        const field = fieldRef.value.getBoundingClientRect();
        const { offsetWidth: width, offsetHeight: height } = calendarRef.value;
        const below = window.innerHeight - field.bottom - GAP - MARGIN;
        const above = field.top - GAP - MARGIN;
        const free = height > below && above > below ? field.top - GAP - height : field.bottom + GAP;
        const top = Math.max(MARGIN, Math.min(free, window.innerHeight - height - MARGIN));
        const left = Math.max(MARGIN, Math.min(field.left, window.innerWidth - width - MARGIN));
        position.value = { top: `${top}px`, left: `${left}px` };
    };

    let positionFrame: number | null = null;

    // One measurement per frame
    const schedulePosition = () => {
        if (positionFrame !== null) return;
        positionFrame = requestAnimationFrame(() => {
            positionFrame = null;
            calculatePosition();
        });
    };

    // Position listeners are only active while the calendar is open
    const toggleListeners = (active: boolean) => {
        const method = active ? 'addEventListener' : 'removeEventListener';
        window[method]('resize', schedulePosition);
        window[method]('scroll', schedulePosition, true);
    };

    // ------------------------------------------------------------------ accessibility

    // ids used to link the description, hint and error to the input
    const slots = useSlots();
    // those given from outside count too: a dialog that shows the error of the field itself
    const describedBy = computed(() => [
        isNonEmptyString(props.description) && `${name.value}-description`,
        (isNonEmptyString(props.hint) || !!slots.below) && `${name.value}-hint`,
        errorMessage.value && `${name.value}-error`,
        attrs['aria-describedby'],
    ].filter(Boolean).join(' ') || undefined);
    const isInvalid = computed(() => !!errorMessage.value || (!!attrs['aria-invalid'] && attrs['aria-invalid'] !== 'false'));

    // ------------------------------------------------------------------ watchers & lifecycle

    // Keep internal value in sync if parent changes modelValue externally (own emits are already in sync)
    watch(() => props.modelValue, (newValue) => {
        if (newValue === inputValue.value) return;
        draft.value = null;
        inputValue.value = newValue;
    });

    // Placed once it has rendered (its height decides above / below)
    watch(show, async (isOpen) => {
        toggleListeners(isOpen);
        if (!isOpen) return;
        await nextTick();
        calculatePosition();
    });

    // The views differ in height
    watch(view, () => { if (show.value) void nextTick(calculatePosition); });

    // A field that gets locked cannot keep its calendar open
    watch(() => props.disabled || props.readonly, (locked) => { if (locked) close(); });

    onBeforeUnmount(() => {
        toggleListeners(false);
        if (positionFrame !== null) cancelAnimationFrame(positionFrame);
    });

    // Expose methods for parent components
    defineExpose({ update, open, close, focus: () => inputField.value?.focus() });
</script>

<template>
    <InputsHelpersInputWrapper v-bind="rootAttrs" :input-id="name" :label="label" :description="description" :hint="hint" :required="required"
        :error-message="errorMessage" :error-absolute="errorAbsolute" :hint-absolute="hintAbsolute" :messages-absolute="messagesAbsolute"
        :error-position="errorPosition" :error-style="errorStyle" :slim="slim">

        <!-- LABEL SLOT -->
        <template v-if="$slots.label" #label> <slot name="label"/> </template>
        <template v-if="$slots.description" #description> <slot name="description"/> </template>
        <template v-if="$slots.below" #below> <slot name="below"/> </template>

        <!-- INPUT SLOT -->
        <template #input>
            <div ref="fieldRef" @click="openFromField" @focusout="close"
                class="relative flex-center rounded-md outline-none transition-300 backdrop-blur-sm"
                :class="[
                    slim ? 'h-7 gap-1.5 pl-1.5 pr-1' : 'h-12 gap-2 px-3',

                    // error vs normal styles
                    !errorMessage
                        ? 'input-bg input-ring input-text focus-within-input-ring focus-within-input-text'
                        : 'input-bg-error input-ring-error input-text-error focus-within-input-ring-error focus-within-input-text-error',

                    // disabled state opacity
                    { 'opacity-25': disabled },

                    // readonly visual state
                    { 'opacity-50': readonly && !disabled },

                    // disable cursor for all children when disabled
                    { 'cursor-not-allowed *:cursor-not-allowed': disabled },
                ]">

                <!-- OPTIONAL ICON -->
                <div v-if="icon" @mousedown.prevent class="flex-center" :class="slim ? 'text-xl' : 'text-2xl'">
                    <Icon :name="icon"/>
                </div>

                <!-- DATE INPUT FIELD (native placeholder, faded) -->
                <input v-bind="inputAttrs" ref="inputField" type="text" inputmode="text" autocomplete="off" :name="name" :id="name"
                    :value="displayValue"
                    :disabled="disabled" :readonly="readonly"
                    :placeholder="placeholder || formatHint"

                    role="combobox" aria-haspopup="grid"
                    :aria-expanded="show"
                    :aria-controls="show ? `${name}-grid` : undefined"
                    :aria-activedescendant="activeCell"
                    :aria-required="required || undefined"
                    :aria-invalid="isInvalid || undefined"
                    :aria-describedby="describedBy"

                    @input="handleInput" @blur="onBlur" @keydown="onKeydown"

                    class="wh-full min-w-0 bg-transparent outline-none mt-px transition-300
                        placeholder:text-current placeholder:opacity-50"
                    :class="{ '-mb-px': !slim }"/>

                <!-- CALENDAR BUTTON (mousedown.prevent keeps the focus in the input; the keyboard opens it with ⇑/⇓) -->
                <button type="button" tabindex="-1" :disabled="disabled || readonly"
                    :aria-label="show ? $t('ui.date.close') : $t('ui.date.open')"
                    v-tip="show ? $t('ui.date.close') : $t('ui.date.open')"
                    class="flex-center shrink-0 transition-300"
                    :class="[
                        slim ? 'text-base' : 'text-xl',
                        disabled || readonly ? 'pointer-events-none' : 'cursor-pointer opacity-70 hover:opacity-100',
                    ]"
                    @mousedown.prevent @click.stop="toggleFromButton">
                    <Icon name="tabler:calendar"/>
                </button>
            </div>

            <!-- CALENDAR (mousedown.prevent keeps the focus in the input, so focusout only fires on a real blur).
                 Only the opacity is animated: the position is set after the first render, it must not slide there -->
            <Teleport to="body">
                <Transition enter-from-class="opacity-0" leave-to-class="opacity-0" enter-active-class="transition-opacity duration-150" leave-active-class="transition-opacity duration-150 pointer-events-none">
                    <!-- the wrapper holds the place (and, outside the app root, the mode), the card the look: the user's card opacity and blur,
                         over a tint of its own that keeps the numbers readable above anything -->
                    <div v-if="show" ref="calendarRef" @mousedown.prevent
                        class="fixed z-10 select-none text-UI-text-dark dark:text-UI-text-light"
                        :class="[slim ? 'w-56 text-xs' : 'w-76 text-sm', { 'dark': themeStore.isDarkMode }]"
                        :style="position">
                        <ContainersCard variant="glass" shadow :padding="slim ? 'sm' : 'md'" class="bg-UI-bg-light/75 dark:bg-UI-bg-dark/75">

                            <!-- HEADER: previous, title, next -->
                            <div class="flex items-center justify-between gap-1">
                                <button v-if="!isTimeView" type="button" tabindex="-1" class="flex-center"
                                    :class="[slim ? 'size-6 text-base' : 'size-8 text-xl', buttonClass({ blocked: !pageButtons.previous.enabled })]"
                                    :aria-disabled="!pageButtons.previous.enabled"
                                    :aria-label="pageButtons.previous.label"
                                    v-tip="pageButtons.previous.enabled ? pageButtons.previous.label : limitText"
                                    @click="turnPage(-1)">
                                    <Icon name="tabler:chevron-left"/>
                                </button>

                                <button type="button" tabindex="-1" class="px-2 mx-auto font-semibold whitespace-nowrap first-letter:uppercase"
                                    :class="[slim ? 'h-6' : 'h-8', view === 'years' ? 'cursor-default' : buttonClass()]"
                                    :aria-disabled="view === 'years'" aria-live="polite"
                                    v-tip="titleTip"
                                    @click="zoomOut">
                                    {{ title }}
                                </button>

                                <button v-if="!isTimeView" type="button" tabindex="-1" class="flex-center"
                                    :class="[slim ? 'size-6 text-base' : 'size-8 text-xl', buttonClass({ blocked: !pageButtons.next.enabled })]"
                                    :aria-disabled="!pageButtons.next.enabled"
                                    :aria-label="pageButtons.next.label"
                                    v-tip="pageButtons.next.enabled ? pageButtons.next.label : limitText"
                                    @click="turnPage(1)">
                                    <Icon name="tabler:chevron-right"/>
                                </button>
                            </div>

                            <!-- DAYS -->
                            <div v-if="view === 'days'" :id="`${name}-grid`" role="grid" :aria-label="title" class="flex flex-col gap-0.5">
                                <div role="row" class="grid grid-cols-7">
                                    <span v-for="day in weekdays" :key="day.long" role="columnheader" :aria-label="day.long"
                                        class="flex-center text-2xs uppercase opacity-60" :class="slim ? 'h-5' : 'h-7'">
                                        {{ day.short }}
                                    </span>
                                </div>
                                <div v-for="week in weeks" :key="week[0]!.date" role="row" class="grid grid-cols-7 gap-0.5">
                                    <button v-for="day in week" :key="day.date" :id="cellId(day.date)" type="button" tabindex="-1" role="gridcell"
                                        class="flex-center"
                                        :class="[
                                            slim ? 'h-6' : 'h-9',
                                            buttonClass({ selected: day.selected, current: day.today, blocked: day.blocked, cursor: cursorVisible && day.date === cursor }),
                                            { 'opacity-50': day.outside && !day.selected && !day.blocked },
                                        ]"
                                        :aria-label="day.name"
                                        :aria-selected="day.selected"
                                        :aria-current="day.today ? 'date' : undefined"
                                        :aria-disabled="day.blocked"
                                        v-tip="day.blocked ? limitText : ''"
                                        @click="pick(day.date)">
                                        {{ day.label }}
                                    </button>
                                </div>
                            </div>

                            <!-- HOURS / MINUTES -->
                            <div v-else-if="isTimeView" :id="`${name}-grid`" role="grid" :aria-label="title"
                                class="grid gap-1 tabular-nums" :class="view === 'hours' ? 'grid-cols-4' : 'grid-cols-3'">
                                <button v-for="cell in timeCells" :key="cell.key" :id="cellId(String(cell.key))" type="button" tabindex="-1" role="gridcell"
                                    class="flex-center whitespace-nowrap"
                                    :class="[
                                        view === 'hours' ? (slim ? 'h-6' : 'h-9') : (slim ? 'h-10' : 'h-15'),
                                        buttonClass({ selected: cell.selected, blocked: cell.blocked, cursor: cursorVisible && cell.selected }),
                                    ]"
                                    :aria-selected="cell.selected"
                                    :aria-disabled="cell.blocked"
                                    v-tip="cell.blocked ? limitText : ''"
                                    @click="pickTime(cell)">
                                    {{ cell.label }}
                                </button>
                            </div>

                            <!-- MONTHS / YEARS -->
                            <div v-else :id="`${name}-grid`" role="grid" :aria-label="title" class="grid grid-cols-3 gap-1">
                                <button v-for="period in periods" :key="period.key" :id="cellId(period.key)" type="button" tabindex="-1" role="gridcell"
                                    class="flex-center first-letter:uppercase"
                                    :class="[
                                        slim ? 'h-10' : 'h-15',
                                        buttonClass({ selected: period.selected, current: period.current, blocked: period.blocked, cursor: cursorVisible && period.cursor }),
                                    ]"
                                    :aria-label="period.name"
                                    :aria-selected="period.selected"
                                    :aria-disabled="period.blocked"
                                    v-tip="period.blocked ? limitText : ''"
                                    @click="!period.blocked && zoomIn(period.date)">
                                    {{ period.label }}
                                </button>
                            </div>

                            <!-- TIME: steps (also the mouse wheel), a click on a number opens all of them -->
                            <div v-if="time" role="group" :aria-label="$t('ui.date.time')"
                                class="flex-center gap-0.5 border-t border-UI-bg-dark/10 dark:border-UI-bg-light/10 tabular-nums"
                                :class="slim ? 'pt-1' : 'pt-2'">
                                <template v-for="(part, index) in timeParts" :key="part.view">
                                    <span v-if="index" class="font-semibold opacity-50">:</span>
                                    <div class="flex items-center" @wheel.prevent="wheelTime($event, part.step)">
                                        <button type="button" tabindex="-1" class="flex-center" :class="[slim ? 'size-5' : 'size-7', buttonClass()]"
                                            :aria-label="part.less" v-tip="part.less" @click="stepTime(-part.step)">
                                            <Icon name="tabler:minus"/>
                                        </button>
                                        <button type="button" tabindex="-1" class="flex-center font-semibold"
                                            :class="[slim ? 'h-6 w-7 text-sm' : 'h-8 w-9 text-lg', buttonClass({ current: view === part.view })]"
                                            :aria-label="`${part.choose}: ${part.label}`" :aria-pressed="view === part.view" v-tip="part.choose"
                                            @click="toggleTimeView(part.view)">
                                            {{ part.label }}
                                        </button>
                                        <button type="button" tabindex="-1" class="flex-center" :class="[slim ? 'size-5' : 'size-7', buttonClass()]"
                                            :aria-label="part.more" v-tip="part.more" @click="stepTime(part.step)">
                                            <Icon name="tabler:plus"/>
                                        </button>
                                    </div>
                                </template>
                                <button v-if="dayPeriods" type="button" tabindex="-1" class="px-1 font-semibold" :class="[slim ? 'h-6' : 'h-8', buttonClass()]"
                                    :aria-label="$t('ui.date.switchPeriod')" v-tip="$t('ui.date.switchPeriod')" @click="stepTime(MINUTES_PER_DAY / 2)">
                                    {{ periodOf(currentMinutes) }}
                                </button>
                            </div>

                            <!-- FOOTER: today / now, clear, done -->
                            <div class="flex items-center justify-between gap-2">
                                <button type="button" tabindex="-1" class="px-2 text-xs"
                                    :class="[slim ? 'h-6' : 'h-7', buttonClass({ blocked: isNowBlocked })]"
                                    :aria-disabled="isNowBlocked"
                                    v-tip="isNowBlocked ? limitText : ''"
                                    @click="pickNow">
                                    {{ time ? $t('ui.date.now') : $t('ui.date.today') }}
                                </button>
                                <button v-if="clearable" type="button" tabindex="-1" class="px-2 text-xs"
                                    :class="[slim ? 'h-6' : 'h-7', buttonClass({ blocked: !inputValue })]"
                                    :aria-disabled="!inputValue"
                                    @click="clear">
                                    {{ $t('ui.date.clear') }}
                                </button>
                                <button v-if="time" type="button" tabindex="-1" class="px-2 text-xs font-semibold"
                                    :class="[slim ? 'h-6' : 'h-7', buttonClass({ current: true })]"
                                    @click="close">
                                    {{ $t('ui.date.done') }}
                                </button>
                            </div>
                        </ContainersCard>
                    </div>
                </Transition>
            </Teleport>
        </template>

    </InputsHelpersInputWrapper>
</template>
