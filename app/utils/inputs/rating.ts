// InputsRating: a value on a scale up to a decimal max (5, 6.25, 1.5), shown as stars or growing bars. One icon per started
// unit of max (6.25 ⇒ 7 icons, the last one a quarter wide); values move in steps (0.5: halves). Pure functions, so they
// can be tested without the UI. Names start with "rating" to stay unique.

// the colour stops of the scale colouring, from the start of the scale to its end (theme tokens)
const RATING_SCALE = ['confirm', 'warning', 'error'] as const;

// How much of each icon exists: 1 for whole ones, the fraction of the last one (6.25 ⇒ [1, 1, 1, 1, 1, 1, 0.25])
export function ratingSlots(max: number): number[] {
    if (!(max > 0)) return [];
    const count = Math.ceil(max - 1e-9);
    return Array.from({ length: count }, (_, index) => Math.min(1, max - index));
}

// The value a raw one becomes: up to the next step (a point on half an icon takes that half), at most max, none below 0
export function ratingSnap(raw: number, max: number, step: number): number | null {
    if (!(raw > 0)) return null;
    const snapped = Math.ceil(raw / step - 1e-9) * step;
    return Math.min(Math.round(snapped * 1000) / 1000, max);
}

// How much of icon index (from 0) the value fills: 0 to 1
export function ratingFill(value: number | null, index: number): number {
    return value === null ? 0 : Math.min(Math.max(value - index, 0), 1);
}

// The value one step up or down (the arrow keys); below the first step it is none (or stays at the first without clearable)
export function ratingNext(value: number | null, direction: 1 | -1, max: number, step: number, clearable = true): number | null {
    const first = Math.min(step, max);
    if (value === null) return direction > 0 ? first : null;
    const lower = Math.round((value - step) * 1000) / 1000;
    if (direction < 0) return lower >= first - 1e-9 ? lower : clearable ? null : first;
    return ratingSnap(value + step, max, step);
}

// The CSS colour of a point of the scale (0: start, green; 0.5: orange; 1: end, red), in light or dark mode
export function ratingScaleColor(position: number, dark: boolean): string {
    const mode = dark ? 'dark' : 'light';
    const color = (name: string) => `var(--color-UI-${name}-${mode})`;
    const at = Math.min(Math.max(position, 0), 1) * (RATING_SCALE.length - 1);
    const index = Math.min(Math.floor(at), RATING_SCALE.length - 2);
    const share = Math.round((at - index) * 100);
    if (share === 0) return color(RATING_SCALE[index]!);
    if (share === 100) return color(RATING_SCALE[index + 1]!);
    return `color-mix(in oklab, ${color(RATING_SCALE[index]!)} ${100 - share}%, ${color(RATING_SCALE[index + 1]!)})`;
}
