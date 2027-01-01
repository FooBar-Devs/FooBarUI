// Calendar dates as 'YYYY-MM-DD' strings (InputsDate). Such a date has no time and no time zone, so a day never shifts;
// the strings also compare in date order (a < b). Calculations go through UTC, where every day has 24 hours.
// With a time (InputsDate time) the value is a timestamp instead: a moment, split into a date and minutes in the user's zone.

export type DatePartName = 'day' | 'month' | 'year';

// the years a date can have: always four digits, so the strings stay comparable
export const MIN_ISO_DATE = '1000-01-01';
export const MAX_ISO_DATE = '9999-12-31';

// 'YYYY-MM-DD' of a UTC date
const formatUtc = (date: Date) => date.toISOString().slice(0, 10);

// Builds a date from its parts (month 1-12); null when there is no such day (31 February) or the year is out of range
export const createIsoDate = (year: number, month: number, day: number): string | null => {
    if (year < 1000 || year > 9999) return null;
    const date = new Date(Date.UTC(year, month - 1, day));
    return date.getUTCMonth() === month - 1 && date.getUTCDate() === day ? formatUtc(date) : null;
};

// Splits a 'YYYY-MM-DD' string into numbers (month 1-12); null when it is not a real date
export const splitIsoDate = (value: unknown): { year: number; month: number; day: number } | null => {
    const match = typeof value === 'string' ? value.match(/^(\d{4})-(\d{2})-(\d{2})$/) : null;
    if (!match) return null;
    const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
    return createIsoDate(year, month, day) ? { year, month, day } : null;
};

// Whether a value is a real 'YYYY-MM-DD' date
export const isIsoDate = (value: unknown): value is string => splitIsoDate(value) !== null;

// The user's current day
export const todayIsoDate = () => {
    const now = new Date();
    return createIsoDate(now.getFullYear(), now.getMonth() + 1, now.getDate()) ?? MIN_ISO_DATE;
};

// Keeps a date within [min, max]
export const clampIsoDate = (value: string, min: string, max: string) => value < min ? min : value > max ? max : value;

// Moves a date by days, staying in the supported years
export const addIsoDays = (value: string, days: number) => {
    const date = new Date(`${value}T00:00:00Z`);
    date.setUTCDate(date.getUTCDate() + days);
    if (date.getUTCFullYear() < 1000) return MIN_ISO_DATE;
    if (date.getUTCFullYear() > 9999) return MAX_ISO_DATE;
    return formatUtc(date);
};

// Moves a date by months; a day the new month does not have becomes its last one (31 January + 1 = 28 February)
export const addIsoMonths = (value: string, months: number) => {
    const parts = splitIsoDate(value);
    if (!parts) return value;
    const index = parts.year * 12 + parts.month - 1 + months;
    const [year, month] = [Math.floor(index / 12), (index % 12 + 12) % 12 + 1];
    if (year < 1000) return MIN_ISO_DATE;
    if (year > 9999) return MAX_ISO_DATE;
    const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
    return createIsoDate(year, month, Math.min(parts.day, lastDay)) ?? value;
};

// Day of the week, 0 = Sunday … 6 = Saturday
export const isoWeekday = (value: string) => new Date(`${value}T00:00:00Z`).getUTCDay();

// Formats a date for a language; '' when it is not a date
export const formatIsoDate = (value: string | null | undefined, language: string, options: Intl.DateTimeFormatOptions) =>
    isIsoDate(value) ? new Intl.DateTimeFormat(language, { ...options, timeZone: 'UTC' }).format(new Date(`${value}T00:00:00Z`)) : '';

// Order of day, month and year in a language's numeric dates (hr: day month year, en-US: month day year)
export const datePartOrder = (language: string): DatePartName[] =>
    new Intl.DateTimeFormat(language, { day: '2-digit', month: '2-digit', year: 'numeric' }).formatToParts(new Date())
        .map((part) => part.type)
        .filter((type): type is DatePartName => type === 'day' || type === 'month' || type === 'year');

// First day of the week in a language, 0 = Sunday … 6 = Saturday (Monday where the browser cannot tell)
export const firstWeekday = (language: string) => {
    type WeekInfo = { firstDay: number };
    const locale = new Intl.Locale(language) as Intl.Locale & { getWeekInfo?: () => WeekInfo; weekInfo?: WeekInfo };
    const info = locale.getWeekInfo?.() ?? locale.weekInfo;
    return (info?.firstDay ?? 1) % 7;
};

// Reads a typed date in the given part order, with any separators (31.12.2026, 31/12/26) or none (31122026); ISO dates
// always work. A two-digit year is in this century. null when it is not a (whole) date.
export const parseTypedDate = (text: string, order: DatePartName[]): string | null => {
    const clean = text.trim();
    if (!/^[\d\s./-]+$/.test(clean)) return null;

    let groups: string[] = clean.match(/\d+/g) ?? [];
    let names = order;

    if (groups.length === 1 && groups[0]!.length === 8) {
        // no separators: cut by the length of each part
        const digits = groups[0]!;
        let position = 0;
        groups = order.map((name) => digits.slice(position, position += name === 'year' ? 4 : 2));
    }
    if (groups.length !== 3) return null;
    if (groups[0]!.length === 4) names = ['year', 'month', 'day'];

    const parts = { day: 0, month: 0, year: 0 };
    for (const [index, name] of names.entries()) {
        const group = groups[index]!;
        if (name === 'year' ? group.length !== 4 && group.length !== 2 : group.length > 2) return null;
        parts[name] = Number(group) + (name === 'year' && group.length === 2 ? 2000 : 0);
    }
    return createIsoDate(parts.year, parts.month, parts.day);
};

// ------------------------------------------------------------------ date and time

export const MINUTES_PER_DAY = 24 * 60;

// Timestamp (ms) of a date and its minutes after midnight, in the user's time zone
export const toTimestamp = (date: string, minutes: number) => {
    const parts = splitIsoDate(date);
    return parts ? new Date(parts.year, parts.month - 1, parts.day, Math.floor(minutes / 60), minutes % 60).getTime() : NaN;
};

// Splits a timestamp into its date and minutes after midnight, in the user's time zone; null when it is not one
export const splitTimestamp = (value: unknown): { date: string; minutes: number } | null => {
    if (typeof value !== 'number') return null;
    const moment = new Date(value);
    const date = createIsoDate(moment.getFullYear(), moment.getMonth() + 1, moment.getDate());
    return date ? { date, minutes: moment.getHours() * 60 + moment.getMinutes() } : null;
};

// Whether a language writes the time with AM / PM
export const usesDayPeriod = (language: string) =>
    new Intl.DateTimeFormat(language, { hour: 'numeric' }).resolvedOptions().hour12 === true;

// Reads a typed time (14:30, 14.30, 1430, 14, 2:30 PM) as minutes after midnight; null when it is not a (whole) time
export const parseTypedTime = (text: string): number | null => {
    const match = text.trim().match(/^(\d{1,2})(?:[:.]?(\d{2}))?\s*(?:([ap])\.?\s?m\.?)?$/i);
    if (!match) return null;
    const [hour, minute, period] = [Number(match[1]), Number(match[2] ?? 0), match[3]?.toLowerCase()];
    if (minute > 59 || hour > 23 || (period && (hour < 1 || hour > 12))) return null;
    return (period ? hour % 12 + (period === 'p' ? 12 : 0) : hour) * 60 + minute;
};

// Reads a typed date with an optional time after it (31.12.2026 14:30); minutes is null without a time, the whole result
// is null when the text is something else
export const parseTypedDateTime = (text: string, order: DatePartName[]): { date: string; minutes: number | null } | null => {
    const dateOnly = parseTypedDate(text, order);
    if (dateOnly) return { date: dateOnly, minutes: null };

    const match = text.trim().match(/^(.*?)[\sT,]+([\d:.]+\s*(?:[ap]\.?\s?m\.?)?)$/i);
    const date = match ? parseTypedDate(match[1]!, order) : null;
    const minutes = match ? parseTypedTime(match[2]!) : null;
    return date && minutes !== null ? { date, minutes } : null;
};
