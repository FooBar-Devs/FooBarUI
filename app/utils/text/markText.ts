// @version 1.0.0 (markText, see utils/componentVersions.ts)
// Marks a searched text in the page. The browser paints the matches itself (CSS highlights, the ui-mark ones of root.css),
// so the elements stay as they are, and it also works on what Vue renders.

export type MarkTextOptions = FindTextOptions & {
    wrap?: boolean;             // only for content Vue does not change (v-html): an older browser gets <mark> elements
};

export type TextMarks = FoundText & {
    count: number;
    show: (index: number, options?: { scroll?: boolean }) => void;  // makes a match the current one and scrolls to it
    clear: () => void;                                              // takes the marks away
};

const MARK = 'ui-mark';
const CURRENT_MARK = 'ui-mark-current';
const SCROLL_MARGIN = 72;       // px kept free around a match that is scrolled to (the search bar stands at the edge)

// Whether the browser can paint matches without changing the page (Chrome 105, Safari 17.2, Firefox 140)
export const canHighlight = (): boolean => typeof Highlight !== 'undefined' && !!CSS.highlights;

// The matches of one name, shared by everything that marks on the page
const highlightOf = (name: string, priority: number): Highlight => {
    let highlight = CSS.highlights.get(name);
    if (!highlight) {
        highlight = new Highlight();
        highlight.priority = priority;
        CSS.highlights.set(name, highlight);
    }
    return highlight;
};

// Puts a range's text into <mark> elements, one for each text node it goes through
const wrapRange = (range: Range): HTMLElement[] => {
    const walker = document.createTreeWalker(range.commonAncestorContainer, NodeFilter.SHOW_TEXT);
    const pieces: Text[] = [];
    if (range.commonAncestorContainer instanceof Text) pieces.push(range.commonAncestorContainer);
    while (walker.nextNode()) if (range.intersectsNode(walker.currentNode)) pieces.push(walker.currentNode as Text);

    const { startContainer, startOffset, endContainer, endOffset } = range;
    return pieces.flatMap((node) => {
        const from = node === startContainer ? startOffset : 0;
        const to = node === endContainer ? endOffset : node.length;
        if (from >= to) return [];
        const piece = from ? node.splitText(from) : node;
        if (to - from < piece.length) piece.splitText(to - from);
        const mark = document.createElement('mark');
        mark.className = MARK;
        piece.replaceWith(mark);
        mark.append(piece);
        return [mark];
    });
};

// Marks every place of a text inside an element. Case and accents are ignored unless the options say otherwise. Call
// clear() before the next search, and when the element goes away
export function markText(root: HTMLElement, query: string | RegExp, options: MarkTextOptions = {}): TextMarks {
    const found = findText(root, query, options);
    const painted = canHighlight();
    let wrapped: HTMLElement[][] = [];
    let current: Range | null = null;

    if (painted) {
        const highlight = highlightOf(MARK, 1);
        found.ranges.forEach((range) => highlight.add(range));
    }
    else if (options.wrap) {
        // from the last one, so that the places of the earlier ones stay right
        wrapped = [...found.ranges].reverse().map(wrapRange).reverse();
        found.ranges = wrapped.map((marks) => {
            const range = document.createRange();
            range.setStartBefore(marks[0]!);
            range.setEndAfter(marks.at(-1)!);
            return range;
        });
    }

    const show = (index: number, { scroll = true }: { scroll?: boolean } = {}): void => {
        const range = found.ranges[index];
        if (painted) {
            const highlight = highlightOf(CURRENT_MARK, 2);
            if (current) highlight.delete(current);
            if (range) highlight.add(range);
        }
        wrapped.forEach((marks, at) => marks.forEach((mark) => mark.classList.toggle(CURRENT_MARK, at === index)));
        current = range ?? null;
        if (range && scroll) scrollToRange(range);
    };

    const clear = (): void => {
        if (painted) {
            const highlight = highlightOf(MARK, 1);
            found.ranges.forEach((range) => highlight.delete(range));
            if (current) highlightOf(CURRENT_MARK, 2).delete(current);
        }
        for (const mark of wrapped.flat()) {
            const parent = mark.parentNode;
            mark.replaceWith(...mark.childNodes);
            parent?.normalize();
        }
        wrapped = [];
        current = null;
    };

    return { ...found, count: found.ranges.length, show, clear };
}

// Whether an element scrolls its content, up and down or sideways
const isScroller = (element: Element): boolean => {
    if (element.scrollHeight <= element.clientHeight && element.scrollWidth <= element.clientWidth) return false;
    if (element === document.scrollingElement) return true;
    const { overflowX, overflowY } = getComputedStyle(element);
    return /auto|scroll/.test(`${overflowX} ${overflowY}`);
};

// The elements that scroll around a place in the page, the nearest first
export function scrollersOf(node: Node): HTMLElement[] {
    const scrollers: HTMLElement[] = [];
    let element = node instanceof HTMLElement ? node : node.parentElement;
    for (; element; element = element.parentElement) if (isScroller(element)) scrollers.push(element);
    return scrollers;
}

// Where the visible part of a scroller begins in the window (the page's own one moves with its content)
export function scrollerBox(scroller: Element): { top: number; left: number } {
    if (scroller === document.scrollingElement) return { top: 0, left: 0 };
    const { top, left } = scroller.getBoundingClientRect();
    return { top: top + scroller.clientTop, left: left + scroller.clientLeft };
}

// Scrolls everything around a match until it is seen; what is already seen stays where it is
export function scrollToRange(range: Range): void {
    const rect = range.getBoundingClientRect();
    const middle = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    const behavior = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth';

    for (const scroller of scrollersOf(range.startContainer)) {
        const box = scrollerBox(scroller);
        // how far to go on one axis, as far as the element can scroll
        const distance = (at: number, half: number, start: number, length: number, scrolled: number, whole: number): number => {
            const margin = Math.min(SCROLL_MARGIN, length / 4);
            if (at - half >= start + margin && at + half <= start + length - margin) return 0;
            return Math.max(-scrolled, Math.min(whole - length - scrolled, at - start - length / 2));
        };
        const top = distance(middle.y, rect.height / 2, box.top, scroller.clientHeight, scroller.scrollTop, scroller.scrollHeight);
        const left = distance(middle.x, rect.width / 2, box.left, scroller.clientWidth, scroller.scrollLeft, scroller.scrollWidth);
        // also when it is already seen: a smooth scroll to the match before may still be going, and would take it away
        scroller.scrollTo({
            top: scroller.scrollTop + top,
            left: scroller.scrollLeft + left,
            behavior: top || left ? behavior : 'instant',
        });
        // the outer ones move it from where it will be then
        middle.y -= top;
        middle.x -= left;
    }
}
