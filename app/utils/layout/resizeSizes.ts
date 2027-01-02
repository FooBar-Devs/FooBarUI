// Sizes of parts laid out side by side or stacked, as shares that sum to 1 (a resize handle between two parts moves
// their shared border). Pure functions, so they can be tested without the UI. Names start with "sizes" to stay unique.

// Shares closer than this are the same (rounding of sums)
export const SIZES_EPSILON = 1e-6;

// Moves the border between part index and index + 1 by delta (a share of the whole). The part that grows takes from its
// neighbour on the other side first, then from the parts beyond it, each down to its least size (min: one for all, or
// one per part); a part already below its least size is not made smaller
export function sizesResize(sizes: number[], index: number, delta: number, min: number | number[] = 0.1): number[] {
    if (sizes[index] === undefined || sizes[index + 1] === undefined || !delta) return [...sizes];
    const next = [...sizes];
    const floorOf = (i: number) => Math.min(Array.isArray(min) ? (min[i] ?? 0) : min, sizes[i]!);
    const growing = delta > 0 ? index : index + 1;
    const givers = delta > 0
        ? sizes.map((_, i) => i).slice(index + 1)
        : sizes.map((_, i) => i).slice(0, index + 1).reverse();
    let left = Math.abs(delta);
    for (const i of givers) {
        const give = Math.min(left, Math.max(0, next[i]! - floorOf(i)));
        next[i]! -= give;
        next[growing]! += give;
        left -= give;
        if (left <= 0) break;
    }
    return next;
}

// Moves the border like sizesResize, but for dragging with parts that can collapse (size 0). delta counts from the sizes at
// the start of the drag. A collapsible part next to the border stops at its least size, and collapses once the border is
// past half of it; a collapsed one opens the same way. Only then are the parts beyond it made smaller
export function sizesDrag(start: number[], index: number, delta: number, min: number[], collapsible: boolean[]): number[] {
    if (start[index] === undefined || start[index + 1] === undefined || !delta) return [...start];
    const way = delta > 0 ? 1 : -1;
    const growing = delta > 0 ? index : index + 1;
    const shrinking = delta > 0 ? index + 1 : index;
    const floors = [...min];
    let distance = Math.abs(delta);

    // a collapsed part opens to at least its least size, or not at all
    if (!start[growing]) {
        if (distance < min[growing]! / 2) return [...start];
        distance = Math.max(distance, min[growing]!);
    }

    if (collapsible[shrinking] && start[shrinking]! > 0) {
        const left = start[shrinking]! - distance;
        if (left < min[shrinking]! / 2) {
            floors[shrinking] = 0;
            distance = Math.max(distance, start[shrinking]!);
        } else if (left < min[shrinking]!) {
            distance = Math.max(0, start[shrinking]! - min[shrinking]!);
        }
    }

    const next = sizesResize(start, index, way * distance, floors);
    return !start[growing] && next[growing]! < min[growing]! - SIZES_EPSILON ? [...start] : next;
}

// The border's position after part index, as a share of the whole
export function sizesPosition(sizes: number[], index: number): number {
    return sizes.slice(0, index + 1).reduce((sum, size) => sum + size, 0);
}

// Sizes as stored (localStorage) when they fit count parts, else the fallback; always summing to 1. Only a collapsible part
// can be 0
export function sizesSanitize(value: unknown, fallback: number[], collapsible: boolean[] = []): number[] {
    const valid = Array.isArray(value) && value.length === fallback.length && value.some((size) => size > 0)
        && value.every((size, i) => typeof size === 'number' && Number.isFinite(size) && (size > 0 || (size === 0 && !!collapsible[i])));
    const sizes = valid ? value as number[] : fallback;
    const total = sizes.reduce((sum, size) => sum + size, 0);
    return sizes.map((size) => size / total);
}
