// Time units and texts of DataCountdown
export type CountdownUnit = 'day' | 'hour' | 'minute' | 'second';
export type CountdownVariant = 'inline' | 'boxes' | 'circle' | 'bar' | 'text';

// a moment: a timestamp (ms), a Date or a date as text (ISO)
export type CountdownMoment = number | string | Date;

// from so many seconds left the time takes this colour; the label is a name for your own use, e.g. in a popup
export type CountdownWarning = { at: number; color: ProgressColor; label?: string };

export type CountdownPart = { unit: CountdownUnit; value: number };

const UNIT_SECONDS: Record<CountdownUnit, number> = { day: 86400, hour: 3600, minute: 60, second: 1 };
const UNITS = Object.keys(UNIT_SECONDS) as CountdownUnit[];

// A moment as a timestamp; null when there is none or it is not a date
export function countdownMoment(moment: CountdownMoment | null | undefined): number | null {
    if (moment === null || moment === undefined || moment === '') return null;
    const time = new Date(moment).getTime();
    return Number.isNaN(time) ? null : time;
}

// Seconds split into units, from the largest to the smallest; the largest takes all that is over it (90 min). Time left is
// rounded up, so it is not 0 min while there is some
export function countdownParts(seconds: number, largest: CountdownUnit, smallest: CountdownUnit, roundUp: boolean): CountdownPart[] {
    const last = UNIT_SECONDS[smallest];
    const first = Math.min(UNITS.indexOf(largest), UNITS.indexOf(smallest));
    let rest = (roundUp ? Math.ceil(seconds / last) : Math.floor(seconds / last)) * last;
    return UNITS.slice(first, UNITS.indexOf(smallest) + 1).map((unit) => {
        const value = Math.floor(rest / UNIT_SECONDS[unit]);
        rest -= value * UNIT_SECONDS[unit];
        return { unit, value };
    });
}

// Without the units in front that are 0 (the last one always stays)
export function countdownTrim(parts: CountdownPart[]): CountdownPart[] {
    const first = parts.findIndex(({ value }) => value > 0);
    return first < 0 ? parts.slice(-1) : parts.slice(first);
}

// A value with its unit in the given language: 5 min, or 5 minutes
export function countdownWord({ unit, value }: CountdownPart, locale: string, long: boolean): string {
    return new Intl.NumberFormat(locale, { style: 'unit', unit, unitDisplay: long ? 'long' : 'short' }).format(value);
}

// Only the name of the unit, in the form that goes with the value: minuta, minute
export function countdownUnitName({ unit, value }: CountdownPart, locale: string): string {
    const parts = new Intl.NumberFormat(locale, { style: 'unit', unit, unitDisplay: 'long' }).formatToParts(value);
    return parts.find(({ type }) => type === 'unit')?.value ?? unit;
}

// In words, the two largest units: 2 d 3 h, 5 min 12 s
export function countdownWords(parts: CountdownPart[], locale: string, long: boolean): string {
    const shown = countdownTrim(parts).slice(0, 2).filter(({ value }, index) => value > 0 || index === 0);
    return shown.map((part) => countdownWord(part, locale, long)).join(' ');
}

// As on a clock: 05:12, 1:05:12, 3 d 01:05:12. Only for times down to the second and from minutes up, others go in words
export function countdownClock(parts: CountdownPart[], locale: string): string {
    if (parts.length < 2 || parts.at(-1)!.unit !== 'second') return countdownWords(parts, locale, false);
    const day = parts[0]!.unit === 'day' && parts[0]!.value > 0 ? `${countdownWord(parts[0]!, locale, false)} ` : '';
    const rest = parts.filter(({ unit, value }) => unit !== 'day' && (unit !== 'hour' || value > 0 || !!day));
    const isPadded = (index: number) => index > 0 || rest.length === 2 || !!day;
    return day + rest.map(({ value }, index) => isPadded(index) ? String(value).padStart(2, '0') : value).join(':');
}
