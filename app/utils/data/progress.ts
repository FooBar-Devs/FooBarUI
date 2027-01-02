// Colours and steps of the progress displays (DataProgressBar, DataProgressCircle)
export type ProgressColor = 'primary' | 'secondary' | 'confirm' | 'warning' | 'error';

// the colour of one of several: a theme colour, or auto (also when left out): its place on the green to red scale
export type ProgressItemColor = ProgressColor | 'auto';

// a part of the scale: up to this value, in this colour; the label is its name, e.g. a grade
export type ProgressSegment = { to: number; color?: ProgressItemColor; label?: string };

// one of several values that share a bar
export type ProgressPart = { value: number; color?: ProgressItemColor; label?: string };

// one of several rings inside each other, each with its own max (default: that of the circle)
export type ProgressRing = { value: number; color?: ProgressItemColor; max?: number; label?: string };

// a line on the bar, e.g. what is needed to pass
export type ProgressTarget = { value: number; label?: string };

// how a value is written: 64 %, 7.5 or 7.5 / 10, or your own text
export type ProgressFormat = 'percent' | 'value' | 'fraction' | ((value: number, max: number) => string);

export const PROGRESS_MS = 1000;        // how long the value takes to fill up when it appears
export const PROGRESS_STEP_MS = 300;    // how long a later change takes (short: it keeps up with frequent ones)

export const PROGRESS_BG: Record<ProgressColor, string> = {
    primary:   'bg-UI-primary-light dark:bg-UI-primary-dark',
    secondary: 'bg-UI-secondary-light dark:bg-UI-secondary-dark',
    confirm:   'bg-UI-confirm-light dark:bg-UI-confirm-dark',
    warning:   'bg-UI-warning-light dark:bg-UI-warning-dark',
    error:     'bg-UI-error-light dark:bg-UI-error-dark',
};
export const PROGRESS_STROKE: Record<ProgressColor, string> = {
    primary:   'stroke-UI-primary-light dark:stroke-UI-primary-dark',
    secondary: 'stroke-UI-secondary-light dark:stroke-UI-secondary-dark',
    confirm:   'stroke-UI-confirm-light dark:stroke-UI-confirm-dark',
    warning:   'stroke-UI-warning-light dark:stroke-UI-warning-dark',
    error:     'stroke-UI-error-light dark:stroke-UI-error-dark',
};
export const PROGRESS_TEXT: Record<ProgressColor, string> = {
    primary:   'text-UI-primary-light dark:text-UI-primary-dark',
    secondary: 'text-UI-secondary-light dark:text-UI-secondary-dark',
    confirm:   'text-UI-confirm-light dark:text-UI-confirm-dark',
    warning:   'text-UI-warning-light dark:text-UI-warning-dark',
    error:     'text-UI-error-light dark:text-UI-error-dark',
};

// How full it is, 0 to 1 (a value above max stays full)
export function progressShare(value: number, max: number): number {
    return max > 0 ? Math.min(Math.max(value / max, 0), 1) : 0;
}

// A segment, part or ring with its colour worked out: an automatic one is "primary" with the theme variables of primary
// replaced on its element (paint), so the same classes work for both
export type ProgressPainted<T> = Omit<T, 'color'> & { color: ProgressColor; paint?: Record<string, string>; auto?: number };

// Gives the automatic colours: spread evenly from green (the first) to red (the last), or the other way round
export function progressPaint<T extends { color?: ProgressItemColor }>(items: T[], reverse: boolean): ProgressPainted<T>[] {
    return items.map((item, index) => {
        if (item.color && item.color !== 'auto') return { ...item, color: item.color };
        const place = items.length > 1 ? index / (items.length - 1) : 0;
        const auto = reverse ? 1 - place : place;
        const paint = { '--color-UI-primary-light': ratingScaleColor(auto, false), '--color-UI-primary-dark': ratingScaleColor(auto, true) };
        return { ...item, color: 'primary', paint, auto };
    });
}

// The CSS colour of a painted one, in light or dark mode
export function progressCssColor({ color, auto }: { color: ProgressColor; auto?: number }, dark: boolean): string {
    return auto === undefined ? `var(--color-UI-${color}-${dark ? 'dark' : 'light'})` : ratingScaleColor(auto, dark);
}

// The colour at a place (0 to 1) between others: each is pure at its own place, in between they blend
export function progressBlend(stops: { at: number; color: string }[], at: number): string {
    const next = stops.findIndex((stop) => stop.at >= at);
    if (next === 0) return stops[0]!.color;
    if (next < 0) return stops.at(-1)?.color ?? 'transparent';
    const before = stops[next - 1]!;
    const after = stops[next]!;
    return `color-mix(in oklab, ${before.color} ${Math.round((after.at - at) / (after.at - before.at) * 100)}%, ${after.color})`;
}

// The part of the scale a value is in (a part ends before its "to"); past the last one it is the last
export function progressSegmentOf<T extends { to: number }>(value: number, segments: T[]): T | undefined {
    return segments.find((segment) => value < segment.to) ?? segments.at(-1);
}

// The parts of the scale as shares of the whole: where each starts and how long it is
export function progressParts<T extends { to: number }>(segments: T[], max: number): (T & { start: number; size: number })[] {
    let start = 0;
    return segments.map((segment) => {
        const end = Math.max(start, progressShare(segment.to, max));
        const part = { ...segment, start, size: end - start };
        start = end;
        return part;
    });
}

// A value as text in the given language; the suffix is a unit (not for percent)
export function progressText(value: number, max: number, format: ProgressFormat, options: { locale: string; decimals?: number; suffix?: string }): string {
    const { locale, decimals = 0, suffix = '' } = options;
    if (typeof format === 'function') return format(Number(value.toFixed(decimals)), max);
    const digits = { minimumFractionDigits: decimals, maximumFractionDigits: decimals };
    if (format === 'percent') return (max > 0 ? value / max : 0).toLocaleString(locale, { style: 'percent', ...digits });
    const text = value.toLocaleString(locale, digits) + (format === 'fraction' ? ` / ${max.toLocaleString(locale)}` : '');
    return suffix ? `${text} ${suffix}` : text;
}
