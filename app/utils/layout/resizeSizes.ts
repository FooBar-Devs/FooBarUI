// Sizes of parts laid out side by side or stacked, as shares that sum to 1 (a resize handle between two parts moves
// their shared border). Pure functions, so they can be tested without the UI. Names start with "sizes" to stay unique.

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

// Sizes as stored (localStorage) when they fit count parts, else the fallback; always summing to 1
export function sizesSanitize(value: unknown, fallback: number[]): number[] {
    const valid = Array.isArray(value) && value.length === fallback.length && value.every((size) => typeof size === 'number' && Number.isFinite(size) && size > 0);
    const sizes = valid ? value as number[] : fallback;
    const total = sizes.reduce((sum, size) => sum + size, 0);
    return sizes.map((size) => size / total);
}
