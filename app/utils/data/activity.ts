// The days of an activity calendar (DataActivityGrid) as weeks from Monday. Days are 'YYYY-MM-DD' texts and the
// arithmetic is in UTC, so neither the time zone nor the clock change moves a day.
export type ActivityDay = {
    date: string;       // 'YYYY-MM-DD'
    value: number;
    level: number;      // 0 (nothing) to the number of steps
    future: boolean;
    outside: boolean;   // fills up the first or the last week
};

const DAY_MS = 86_400_000;
export const ACTIVITY_MAX_DAYS = 731;   // more than two years are not drawn

// A day as a time in UTC, or NaN when the text is not a day
function timeOf(date: string): number {
    const time = /^\d{4}-\d{2}-\d{2}$/.test(date) ? Date.parse(`${date}T00:00:00Z`) : NaN;
    return Number.isFinite(time) && dayOf(time) === date ? time : NaN;
}
const dayOf = (time: number) => new Date(time).toISOString().slice(0, 10);

// A date's day on this device
export function activityDay(date: Date = new Date()): string {
    const two = (value: number) => String(value).padStart(2, '0');
    return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;
}

// A day moved by this many days
export function activityMove(date: string, days: number): string {
    return dayOf(timeOf(date) + days * DAY_MS);
}

// The weeks between two days (both included), the month names above them and the totals. steps: the least value of each
// level, growing ([1, 2, 4, 8]: a day with 5 is on level 3)
export function buildActivity(values: Record<string, number>, start: string, end: string, options: {
    today?: string; steps?: number[]; locale?: string;
} = {}): { weeks: ActivityDay[][]; months: { label: string; column: number }[]; total: number; activeDays: number } {
    const { today = activityDay(), steps = [1, 2, 3, 4], locale = 'hr-HR' } = options;
    const result = { weeks: [] as ActivityDay[][], months: [] as { label: string; column: number }[], total: 0, activeDays: 0 };
    const first = timeOf(start);
    const last = timeOf(end);
    if (!(first <= last) || (last - first) / DAY_MS >= ACTIVITY_MAX_DAYS) return result;

    const monthName = new Intl.DateTimeFormat(locale, { month: 'short', timeZone: 'UTC' });
    const monday = first - (new Date(first).getUTCDay() + 6) % 7 * DAY_MS;
    let month = -1;
    for (let time = monday; time <= last; time += 7 * DAY_MS) {
        const week = Array.from({ length: 7 }, (_, index): ActivityDay => {
            const date = dayOf(time + index * DAY_MS);
            const outside = date < start || date > end;
            const value = outside ? 0 : values[date] ?? 0;
            return { date, value, level: steps.filter((step) => value >= step).length, future: date > today, outside };
        });
        // a month's name stands above its first whole week (the calendar's first one may be cut)
        const named = result.weeks.length ? week[0]! : week.find((day) => !day.outside)!;
        const own = Number(named.date.slice(5, 7));
        if (!named.outside && own !== month) {
            result.months.push({ label: monthName.format(timeOf(named.date)), column: result.weeks.length });
            month = own;
        }
        for (const day of week) {
            result.total += day.value;
            if (day.value > 0) result.activeDays++;
        }
        result.weeks.push(week);
    }
    // two names side by side would overlap: the cut first month gives way
    if (result.months[1] && result.months[1].column < 3) result.months.shift();
    return result;
}
