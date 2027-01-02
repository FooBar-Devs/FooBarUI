// Opening and closing of content (MotionCollapse, MotionAccordion)

// how the content appears: fades, slides in with the moving edge, or is only uncovered
export type CollapseEffect = 'fade' | 'slide' | 'none';

// when the content is in the page: from the first opening on, always, or only while it is open
export type CollapseRender = 'lazy' | 'always' | 'open';

// one part of MotionAccordion; the slot named like its value is its content
export type AccordionItem = { value: string; title: string; icon?: string; text?: string; disabled?: boolean };

// the parent's gap next to an element, and the margin that takes it away
export type CollapseGap = { side: 'marginTop' | 'marginBottom' | 'marginLeft' | 'marginRight'; size: number };

export const COLLAPSE_EASING = 'cubic-bezier(0.22, 0.75, 0.2, 1)';

// How long a move over this many pixels takes (ms): a short one is quick, a long one is not hurried
export function collapseTime(distance: number): number {
    return Math.round(Math.min(Math.max(180 + distance * 0.4, 200), 500));
}

// The nearest sibling that is laid out (not display: none)
function shownSibling(element: Element, side: 'previousElementSibling' | 'nextElementSibling'): Element | null {
    let sibling = element[side];
    while (sibling && getComputedStyle(sibling).display === 'none') sibling = sibling[side];
    return sibling;
}

// The parent's gap in the direction of the move: before the element when something stands there, else after it; none when the
// parent has no such gap or the element stands alone
export function collapseGap(element: HTMLElement, horizontal: boolean): CollapseGap | null {
    const parent = element.parentElement;
    if (!parent) return null;
    const style = getComputedStyle(parent);
    const isRow = style.display.includes('flex') && style.flexDirection.startsWith('row');
    const size = parseFloat(horizontal ? style.columnGap : style.rowGap);
    if (isRow !== horizontal || !size) return null;
    if (shownSibling(element, 'previousElementSibling')) return { side: horizontal ? 'marginLeft' : 'marginTop', size };
    return shownSibling(element, 'nextElementSibling') ? { side: horizontal ? 'marginRight' : 'marginBottom', size } : null;
}

// Moves the height of an element from what it was before a change to what it is now; then the layout decides again. A move longer
// than the screen is not made: nobody sees all of it, and the page would be too short for the browser to go back to its place
export function animateHeight(element: HTMLElement, from: number): Animation | null {
    const to = element.offsetHeight;
    const distance = Math.abs(to - from);
    if (distance < 1 || distance > window.innerHeight || motionReduced()) return null;
    const frameAt = (size: number): Keyframe => ({ height: `${size}px`, flexShrink: 0, overflow: 'clip', overflowClipMargin: '0.25rem' });
    return element.animate([frameAt(from), frameAt(to)], { duration: collapseTime(distance), easing: COLLAPSE_EASING });
}
