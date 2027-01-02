// The days of an activity calendar (DataActivityGrid): their values, levels, streaks and how they are laid out. Days are
// 'YYYY-MM-DD' texts and the arithmetic is in UTC, so neither the time zone nor the clock change moves a day.

// one of several kinds of activity in the same calendar, with its own value per day
export type ActivityKind = { key: string; label: string; values: Record<string, number>; color?: ProgressItemColor };

// a sign on a day, e.g. a deadline or a holiday
export type ActivityMark = { date: string; label: string; color?: ProgressColor };

// a part of time that can be chosen, e.g. a year or a semester (both days included)
export type ActivityPeriod = { value: string; label: string; start: string; end: string };

// several days in a row (both included)
export type ActivityRange = { start: string; end: string };

export type ActivityDay = {
    date: string;       // 'YYYY-MM-DD'
    value: number;      // of all shown kinds together
    level: number;      // 0 (nothing) to the number of steps
    future: boolean;
    today: boolean;
    parts: { key: string; label: string; value: number }[]; // what each kind adds (only those that add something)
    marks: ActivityMark[];
};

// one week of a panel; a day that is not in it is null
export type ActivityLine = {
    days: (ActivityDay | null)[];
    week: number;       // its number in the year (ISO)
    total: number;      // of the days that are shown
    month: string;      // the name of the month that begins here
    monthTotal: number;
    gap: boolean;       // some room before it (a new month)
};

// a part of the calendar with its own weekday names: a month, or everything
export type ActivityPanel = { key: string; label: string; total: number; lines: ActivityLine[] };

const DAY_MS = 86_400_000;
export const ACTIVITY_MAX_DAYS = 731;   // of a longer time only the last two years are drawn
const AUTO_LEVELS = 4;

const dayOf = (time: number) => new Date(time).toISOString().slice(0, 10);

// Without the error of adding decimal numbers (0.1 + 0.2)
const exact = (value: number) => Math.round(value * 1e6) / 1e6;

const sumOf = (days: (ActivityDay | null)[]) => exact(days.reduce((sum, day) => sum + (day && !day.future ? day.value : 0), 0));

// A day as a time in UTC, or NaN when the text is not a day
export function activityTime(date: string): number {
    const time = /^\d{4}-\d{2}-\d{2}$/.test(date) ? Date.parse(`${date}T00:00:00Z`) : NaN;
    return Number.isFinite(time) && dayOf(time) === date ? time : NaN;
}

// Whether the text is a day
export const activityIsDay = (date: string) => Number.isFinite(activityTime(date));

// A date's day on this device
export function activityDay(date: Date = new Date()): string {
    const two = (value: number) => String(value).padStart(2, '0');
    return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;
}

// A day moved by this many days
export function activityMove(date: string, days: number): string {
    return dayOf(activityTime(date) + days * DAY_MS);
}

// Two days as a range, whichever comes first
export function activityRange(from: string, to: string): ActivityRange {
    return from <= to ? { start: from, end: to } : { start: to, end: from };
}

// The ISO number of the week a day is in
export function activityWeek(date: string): number {
    const time = activityTime(date);
    const thursday = time + (3 - (new Date(time).getUTCDay() + 6) % 7) * DAY_MS;
    return Math.floor((thursday - Date.UTC(new Date(thursday).getUTCFullYear(), 0, 1)) / DAY_MS / 7) + 1;
}

// The least value of each level worked out from the values: quarters of the active days, so one very busy day does not make
// all the others pale
export function activitySteps(values: number[]): number[] {
    const sorted = values.filter((value) => value > 0).sort((a, b) => a - b);
    if (!sorted.length) return [1];
    return [...new Set(Array.from({ length: AUTO_LEVELS }, (_, index) => sorted[Math.floor(sorted.length * index / AUTO_LEVELS)]!))];
}

// The days between two days (both included) with their totals. steps: the least value of each level, growing
// ([1, 2, 4, 8]: a day with 5 is on level 3); none: worked out from the values
export function buildActivity(kinds: ActivityKind[], start: string, end: string, options: {
    today: string; steps?: number[] | null; marks?: ActivityMark[];
}): { days: ActivityDay[]; steps: number[]; total: number; activeDays: number; max: number; best: ActivityDay | null } {
    const { today, marks = [] } = options;
    const last = activityTime(end);
    const first = Math.max(activityTime(start), last - (ACTIVITY_MAX_DAYS - 1) * DAY_MS);

    const marksOf = new Map<string, ActivityMark[]>();
    for (const mark of marks) marksOf.set(mark.date, [...marksOf.get(mark.date) ?? [], mark]);

    const days: ActivityDay[] = [];
    for (let time = first; time <= last; time += DAY_MS) {
        const date = dayOf(time);
        const parts = kinds.map(({ key, label, values }) => ({ key, label, value: values[date] ?? 0 })).filter((part) => part.value > 0);
        const value = exact(parts.reduce((sum, part) => sum + part.value, 0));
        days.push({ date, value, level: 0, future: date > today, today: date === today, parts, marks: marksOf.get(date) ?? [] });
    }

    const past = days.filter((day) => !day.future);
    const steps = options.steps?.length ? options.steps : activitySteps(past.map((day) => day.value));
    for (const day of days) day.level = day.value > 0 ? steps.filter((step) => day.value >= step).length : 0;

    const active = past.filter((day) => day.value > 0);
    const best = active.reduce<ActivityDay | null>((top, day) => !top || day.value > top.value ? day : top, null);
    return { days, steps, total: sumOf(past), activeDays: active.length, max: best?.value ?? 0, best };
}

// Days in a row with some activity, in all the values: the longest, and the one that still goes on (today may still be empty)
export function activityStreaks(kinds: ActivityKind[], today: string): { current: number; longest: number } {
    const active = new Set(kinds.flatMap(({ values }) => Object.keys(values).filter((date) => values[date]! > 0 && date <= today && activityIsDay(date))));
    let longest = 0;
    for (const date of active) {
        if (active.has(activityMove(date, -1))) continue; // not the first one of its row
        let length = 1;
        while (active.has(activityMove(date, length))) length++;
        longest = Math.max(longest, length);
    }
    let current = 0;
    const from = active.has(today) ? today : activityMove(today, -1);
    while (active.has(activityMove(from, -current))) current++;
    return { current, longest };
}

// The days as panels of weeks: one for everything, or one per month. gap: a month begins with a new week, after some room
export function activityPanels(days: ActivityDay[], options: { months: boolean; gap: boolean; sundayFirst: boolean; locale: string }): ActivityPanel[] {
    const { months, gap, sundayFirst, locale } = options;
    if (!days.length) return [];
    const years = days[0]!.date.slice(0, 4) !== days.at(-1)!.date.slice(0, 4);
    const nameOf = new Intl.DateTimeFormat(locale, { month: 'short', timeZone: 'UTC' });
    const titleOf = new Intl.DateTimeFormat(locale, { month: 'long', ...(years && { year: 'numeric' }), timeZone: 'UTC' });
    const monthOf = (day: ActivityDay) => day.date.slice(0, 7);

    const totals = new Map<string, number>();
    for (const day of days) totals.set(monthOf(day), exact((totals.get(monthOf(day)) ?? 0) + sumOf([day])));

    // weeks, cut where a month ends when months stand apart
    const weeks: { days: (ActivityDay | null)[]; month: string; isNew: boolean; middle: string }[] = [];
    let named = '';
    for (const day of days) {
        const place = (new Date(activityTime(day.date)).getUTCDay() + (sundayFirst ? 0 : 6)) % 7;
        const cut = (months || gap) && weeks.length > 0 && monthOf(day) !== weeks.at(-1)!.month;
        if (!weeks.length || place === 0 || cut) weeks.push({ days: Array<ActivityDay | null>(7).fill(null), month: monthOf(day), isNew: cut, middle: activityMove(day.date, (sundayFirst ? 4 : 3) - place) });
        weeks.at(-1)!.days[place] = day;
    }

    const lines = weeks.map((week): ActivityLine & { key: string } => {
        // a month's name stands at its first whole week (the calendar's first one may be cut)
        const firstDay = week.days.find((day) => day)!;
        const isNamed = monthOf(firstDay) !== named;
        if (isNamed) named = monthOf(firstDay);
        return {
            key: week.month, days: week.days, week: activityWeek(week.middle), total: sumOf(week.days),
            month: isNamed ? nameOf.format(activityTime(firstDay.date)) : '', monthTotal: totals.get(monthOf(firstDay)) ?? 0, gap: week.isNew && !months,
        };
    });

    if (!months) return [{ key: 'all', label: '', total: sumOf(days), lines }];
    return [...totals].map(([key, total]) => ({
        key, total, label: titleOf.format(activityTime(`${key}-01`)), lines: lines.filter((line) => line.key === key),
    }));
}

// A period for each year that has values, and for this one
export function activityYears(kinds: ActivityKind[], today: string): ActivityPeriod[] {
    const years = kinds.flatMap(({ values }) => Object.keys(values).filter(activityIsDay)).map((date) => Number(date.slice(0, 4)));
    const now = Number(today.slice(0, 4));
    const first = years.reduce((least, year) => Math.min(least, year), now);
    return Array.from({ length: now - first + 1 }, (_, index) => {
        const year = String(first + index);
        return { value: year, label: year, start: `${year}-01-01`, end: `${year}-12-31` };
    });
}

// The period to begin with: the one that goes on, else the last that has begun, else the first
export function activityPeriodNow(periods: ActivityPeriod[], today: string): ActivityPeriod | undefined {
    const sorted = [...periods].sort((a, b) => a.start.localeCompare(b.start));
    const begun = sorted.filter((period) => period.start <= today);
    return begun.findLast((period) => period.end >= today) ?? begun.at(-1) ?? sorted[0];
}
