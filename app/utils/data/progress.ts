// Colours and steps of the progress displays (DataProgressBar, DataProgressCircle)
export type ProgressColor = 'primary' | 'secondary' | 'confirm' | 'warning' | 'error';

// a part of the scale: up to this value, in this colour
export type ProgressSegment = { to: number; color: ProgressColor };

export const PROGRESS_MS = 1000;    // how long the value takes to fill up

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

// The colour of a value: of the part of the scale it is in (a part ends before its "to"), past the last one the last
export function progressColorOf(value: number, segments: ProgressSegment[], fallback: ProgressColor): ProgressColor {
    return segments.find((segment) => value < segment.to)?.color ?? segments.at(-1)?.color ?? fallback;
}

// The parts of the scale as shares of the whole: where each starts and how long it is
export function progressParts(segments: ProgressSegment[], max: number): { start: number; size: number; color: ProgressColor }[] {
    let start = 0;
    return segments.map(({ to, color }) => {
        const end = Math.max(start, progressShare(to, max));
        const part = { start, size: end - start, color };
        start = end;
        return part;
    });
}
