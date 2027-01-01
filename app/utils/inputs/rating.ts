// InputsRating: a value on a scale up to a decimal max (5, 6.25, 1.5), shown as icons, bars, a line, numbers or faces. One
// item per started unit of max (6.25 ⇒ 7 items, the last one a quarter wide); values move in steps (0.5: halves). Pure
// functions, so they can be tested without the UI. Names start with "rating" to stay unique.

export type RatingVariant = 'stars' | 'bars' | 'line' | 'numbers' | 'faces';
export type RatingColor = 'primary' | 'secondary' | 'confirm' | 'warning' | 'error';
export type RatingSize = 'display' | 'slim' | 'normal';

// the colour stops of the scale colouring, from the start of the scale to its end (theme tokens)
const RATING_SCALE = ['confirm', 'warning', 'error'] as const;

// faces from the worst to the best
export const RATING_FACES = [
    { icon: 'tabler:mood-wrrr',  filled: 'tabler:mood-wrrr-filled' },
    { icon: 'tabler:mood-sad',   filled: 'tabler:mood-sad-filled' },
    { icon: 'tabler:mood-empty', filled: 'tabler:mood-empty-filled' },
    { icon: 'tabler:mood-smile', filled: 'tabler:mood-smile-filled' },
    { icon: 'tabler:mood-happy', filled: 'tabler:mood-happy-filled' },
] as const;

// Numbers and faces are chosen whole, the others also in parts
export function ratingIsWhole(variant: RatingVariant): boolean {
    return variant === 'numbers' || variant === 'faces';
}

// How much of each item exists: 1 for whole ones, the fraction of the last one (6.25 ⇒ [1, 1, 1, 1, 1, 1, 0.25])
export function ratingSlots(max: number): number[] {
    if (!(max > 0)) return [];
    const count = Math.ceil(max - 1e-9);
    return Array.from({ length: count }, (_, index) => Math.min(1, max - index));
}

// The value a raw one becomes: up to the next step (a point on half an item takes that half), at most max, none below 0
export function ratingSnap(raw: number, max: number, step: number): number | null {
    if (!(raw > 0)) return null;
    const snapped = Math.ceil(raw / step - 1e-9) * step;
    return Math.min(Math.round(snapped * 1000) / 1000, max);
}

// How much of item index (from 0) the value fills: 0 to 1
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

// The point of the scale under x, y, before it is snapped to a step. A gap between two items belongs to the one before it;
// before the first and after the last it is the nearest end. Items may wrap onto rows: the row nearest to y counts
export function ratingPoint(boxes: DOMRect[], slots: number[], x: number, y: number): number | null {
    if (!boxes.length) return null;
    const middle = (box: DOMRect) => box.top + box.height / 2;
    const nearest = boxes.reduce((best, box) => Math.abs(middle(box) - y) < Math.abs(middle(best) - y) ? box : best);
    const row = boxes.map((box, index) => ({ box, index })).filter(({ box }) => y >= box.top && y <= box.bottom || Math.abs(middle(box) - middle(nearest)) < nearest.height / 2);
    const { box, index } = row.findLast((item) => x >= item.box.left) ?? row[0]!;
    const share = box.width ? Math.min(Math.max((x - box.left) / box.width, 0.001), 1) : 1;
    return index + share * (slots[index] ?? 1);
}

// The name of a value ('' without labels). One label per item names whole items (4.5 stars is the fifth); any other number of
// labels is spread over all the values, from the first step to max, so the first and the last one are always used
export function ratingLabel(value: number, max: number, step: number, labels: string[]): string {
    const names = labels.length;
    if (!names || !(value > 0)) return '';
    if (names === ratingSlots(max).length) return labels[Math.min(Math.ceil(value - 1e-9), names) - 1]!;

    const steps = Math.ceil(max / step - 1e-9);
    const at = Math.min(Math.ceil(value / step - 1e-9), steps); // which step it is, from 1
    // fewer names than steps: equal groups of steps; more: evenly picked names
    const index = names <= steps ? Math.ceil(at / steps * names - 1e-9) - 1
        : steps > 1 ? Math.round((at - 1) / (steps - 1) * (names - 1)) : names - 1;
    return labels[index]!;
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
