// Replacing one content with another (MotionSwap, MotionSwapText, MotionSteps)

export type SwapKey = string | number;

// how the contents change places; none: only the size moves
export type SwapEffect = 'fade' | 'slide' | 'zoom' | 'flip' | 'none';

// where the new one comes from; auto: from the order of the keys
export type SwapDirection = 'auto' | 'forward' | 'back';

// whether the new content gets the focus: only when the old one had it, always or never
export type SwapFocus = 'auto' | 'always' | 'never';

// one step of MotionSteps; the slot named like its value is its content
export type SwapStep = { value: string; title: string; icon?: string; disabled?: boolean };

// 1 forward, -1 back: by the place in the order, else numbers by their size; forward when neither says it
export function swapDirection(to: SwapKey, from: SwapKey, order: SwapKey[] = []): 1 | -1 {
    const places = [order.indexOf(to), order.indexOf(from)];
    const [next, last] = places.includes(-1) ? [Number(to), Number(from)] : places;
    return next! < last! ? -1 : 1;
}

// Where the new content starts from, and where the old one goes. together: both move at once, side by side
export function swapFrames(effect: SwapEffect, direction: 1 | -1, options: { vertical: boolean; together: boolean }): { enter: Keyframe; leave: Keyframe } {
    const { vertical, together } = options;
    const move = (distance: string) => `translate${vertical ? 'Y' : 'X'}(${distance})`;
    if (effect === 'slide') {
        const opacity = together ? 1 : 0;
        const at = (side: number) => move(together ? `${side * 100}%` : `${side * 2}rem`);
        return { enter: { opacity, transform: at(direction) }, leave: { opacity, transform: at(-direction) } };
    }
    if (effect === 'zoom') return { enter: { opacity: 0, transform: `scale(${1 - direction * 0.08})` }, leave: { opacity: 0, transform: `scale(${1 + direction * 0.08})` } };
    if (effect === 'flip') {
        const at = (side: number) => `perspective(50rem) rotate${vertical ? 'X' : 'Y'}(${side * 90}deg)`;
        return { enter: { opacity: 1, transform: at(direction) }, leave: { opacity: 1, transform: at(-direction) } };
    }
    return together
        ? { enter: { opacity: 0, transform: 'none' }, leave: { opacity: 0, transform: 'none' } }
        : { enter: { opacity: 0, transform: 'translateY(0.25rem)' }, leave: { opacity: 0, transform: 'translateY(-0.25rem)' } };
}
