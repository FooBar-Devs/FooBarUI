// Geometry of DataProgressCircle, in a drawing 100 wide with the middle at 50, 50. Positions along the ring are shares
// of it, 0 to 1; angles are degrees from the top, clockwise
export type ProgressShape = 'circle' | 'semi' | 'open' | 'pie';

const ARCS: Record<ProgressShape, { start: number; sweep: number }> = {
    circle: { start: 0,    sweep: 360 },
    semi:   { start: -90,  sweep: 180 },
    open:   { start: -135, sweep: 270 },
    pie:    { start: 0,    sweep: 360 },
};

// The point at a share of the ring
export function progressPoint(shape: ProgressShape, at: number, radius: number): { x: number; y: number } {
    const { start, sweep } = ARCS[shape];
    const angle = (start + at * sweep) * Math.PI / 180;
    return { x: 50 + radius * Math.sin(angle), y: 50 - radius * Math.cos(angle) };
}

// How long the ring is at a radius
export function progressLength(shape: ProgressShape, radius: number): number {
    return ARCS[shape].sweep * Math.PI / 180 * radius;
}

// An arc between two shares of the ring, as an SVG path
export function progressArc(shape: ProgressShape, from: number, to: number, radius: number): string {
    const point = (at: number) => {
        const { x, y } = progressPoint(shape, at, radius);
        return `${x.toFixed(3)} ${y.toFixed(3)}`;
    };
    // in two halves: one arc can not be a whole circle
    const middle = (from + to) / 2;
    return `M${point(from)}A${radius} ${radius} 0 0 1 ${point(middle)}A${radius} ${radius} 0 0 1 ${point(to)}`;
}

// The arc of a value with round ends that stay within it; one too short for them is a smaller dot
export function progressRoundArc(shape: ProgressShape, share: number, radius: number, width: number): { d: string; width: number } {
    const isWhole = share >= 1 && ARCS[shape].sweep === 360;
    if (isWhole) return { d: progressArc(shape, 0, 1, radius), width };
    const cap = Math.asin(Math.min(width / 2 / radius, 1)) / (ARCS[shape].sweep * Math.PI / 180);
    if (share > cap * 2) return { d: progressArc(shape, cap, share - cap, radius), width };
    const { x, y } = progressPoint(shape, share / 2, radius);
    return { d: `M${x.toFixed(3)} ${y.toFixed(3)}h0.001`, width: width * share / (cap * 2) };
}

// Moves marks along the ring apart, so that none covers another: each has the share of the ring where it wants to be and the
// one it takes up. They keep their order and stay within the ring; without room for all they are spread evenly
export function progressSpread(marks: { at: number; size: number }[]): number[] {
    const taken = marks.reduce((sum, { size }) => sum + size, 0);
    if (taken >= 1) return marks.map((_, index) => (index + 0.5) / marks.length);
    const places: number[] = [];
    let free = 0;
    for (const { at, size } of marks) { // forwards: not over the one before
        const place = Math.max(at, free + size / 2);
        places.push(place);
        free = place + size / 2;
    }
    let end = 1;
    for (let index = marks.length - 1; index >= 0; index--) { // backwards: not past the end or over the next one
        const { size } = marks[index]!;
        places[index] = Math.min(places[index]!, end - size / 2);
        end = places[index]! - size / 2;
    }
    return places;
}
