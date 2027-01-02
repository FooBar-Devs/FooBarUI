// Finding a text in the page as the user sees it: ignoring case and accents, across tags (half of a word bold), without
// what is hidden. Gives DOM ranges and changes nothing; markText and useTextSearch show them.

// #region TYPES & LIMITS

    export type FindTextOptions = {
        matchCase?: boolean;        // capitals have to match
        accents?: boolean;          // letters with accents are others: "skola" does not find "škola"
        wholeWord?: boolean;        // not inside a longer word
        words?: boolean;            // every word of the query on its own, wherever it is
        regex?: boolean;            // the query is a regular expression
        limit?: number;             // the most matches (default: FIND_LIMIT)
    };

    export type FoundText = {
        ranges: Range[];            // in the order of the page
        limited: boolean;           // there are more, past the limit
        invalid: boolean;           // the regular expression can't be read
    };

    export const FIND_LIMIT = 1000;

    // what has no text to read, is not seen, or asks to be left out
    const SKIPPED = 'script, style, noscript, template, textarea, select, svg, canvas, iframe, [hidden], [inert], .sr-only, [data-no-search]';

    // a letter, a digit or _ on either side: inside a word
    const WORD_START = '(?<![\\p{L}\\p{N}\\p{M}_])';
    const WORD_END = '(?![\\p{L}\\p{N}\\p{M}_])';

// #endregion

// #region TEXT OF THE PAGE

    // A run of text without a break in it (a paragraph, a cell), with the text nodes it is made of
    type Passage = { nodes: Text[]; starts: number[]; text: string };

    // A passage as it is compared, with the place of each of its characters in the passage
    type Folded = { text: string; starts: number[]; ends: number[] };

    // The texts inside an element, in passages: a word does not go on from one paragraph into the next
    const passagesOf = (root: HTMLElement): Passage[] => {
        const passages: Passage[] = [];
        let passage: Passage = { nodes: [], starts: [], text: '' };

        const endPassage = (): void => {
            if (passage.text.trim()) passages.push(passage);
            passage = { nodes: [], starts: [], text: '' };
        };

        const read = (element: Element, visible: boolean, pre: boolean): void => {
            for (let child = element.firstChild; child; child = child.nextSibling) {
                if (child instanceof Text) {
                    if (!visible || !child.data || isInClosedDetails(child)) continue;
                    passage.nodes.push(child);
                    passage.starts.push(passage.text.length);
                    // outside pre a line break in the source is only a space
                    passage.text += pre ? child.data : child.data.replace(/[\n\r\t]/g, ' ');
                    continue;
                }
                if (!(child instanceof Element)) continue;
                if (child.tagName === 'BR') {
                    endPassage();
                    continue;
                }
                if (child.matches(SKIPPED) || isInClosedDetails(child)) continue;
                const style = getComputedStyle(child);
                if (style.display === 'none') continue;
                const isInline = style.display === 'inline' || style.display === 'contents';
                if (!isInline) endPassage();
                read(child, style.visibility === 'visible', style.whiteSpace.startsWith('pre') || style.whiteSpace === 'break-spaces');
                if (!isInline) endPassage();
            }
        };

        const style = getComputedStyle(root);
        read(root, style.visibility === 'visible', style.whiteSpace.startsWith('pre'));
        endPassage();
        return passages;
    };

    // Whether a node is the closed part of a <details>
    const isInClosedDetails = (node: Node): boolean => {
        const parent = node.parentElement;
        return parent instanceof HTMLDetailsElement && !parent.open && node !== parent.querySelector(':scope > summary');
    };

    // One character as it is compared: without the accent and in lower case, unless they matter ('' for an accent on its own)
    const foldCharacter = (character: string, options: FindTextOptions): string => {
        let folded = character;
        if (!options.accents) folded = folded.normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/g, 'd').replace(/Đ/g, 'D');
        return options.matchCase ? folded : folded.toLowerCase();
    };

    // A text as it is compared; several spaces count as one
    const foldText = (text: string, fold: (character: string) => string): Folded => {
        const starts: number[] = [], ends: number[] = [];
        let folded = '';
        let at = 0;
        for (const character of text) {
            const end = at + character.length;
            const result = character === ' ' && folded.endsWith(' ') ? '' : fold(character);
            // an accent written as its own character belongs to the letter before it
            if (!result && character !== ' ' && ends.length) ends[ends.length - 1] = end;
            for (let unit = 0; unit < result.length; unit++) {
                starts.push(at);
                ends.push(end);
            }
            folded += result;
            at = end;
        }
        return { text: folded, starts, ends };
    };

// #endregion

// #region SEARCH

    // The query as a pattern (null: not a valid expression)
    const patternOf = (query: string | RegExp, options: FindTextOptions, fold: (character: string) => string): RegExp | null => {
        if (query instanceof RegExp) return new RegExp(query.source, `${query.flags.replace(/[gy]/g, '')}g`);

        const wrap = (source: string): string => options.wholeWord ? `${WORD_START}(?:${source})${WORD_END}` : source;
        if (options.regex) {
            // u knows letters of every language, but refuses some expressions that work without it
            for (const flags of ['gmu', 'gm']) {
                try {
                    return new RegExp(flags === 'gmu' ? wrap(query) : query, options.matchCase ? flags : `${flags}i`);
                } catch {
                    // the next one
                }
            }
            return null;
        }

        const escape = (text: string): string => [...text].map(fold).join('')
            .replace(/[.*+?^${}()|[\]\\/]/g, '\\$&').replace(/\s+/g, '\\s+');
        const parts = options.words
            ? query.trim().split(/\s+/).sort((a, b) => b.length - a.length)    // the longer one first: "for" would hide "format"
            : [query];
        return new RegExp(wrap(parts.map(escape).join('|')), 'gu');
    };

    // The text node a place of a passage is in; at a border the one that ends there (for the end of a match) or begins there
    const nodeAt = (passage: Passage, at: number, isEnd: boolean): { node: Text; offset: number } => {
        let low = 0, high = passage.nodes.length - 1;
        while (low < high) {
            const middle = Math.ceil((low + high) / 2);
            const start = passage.starts[middle]!;
            if (isEnd ? start < at : start <= at) low = middle;
            else high = middle - 1;
        }
        return { node: passage.nodes[low]!, offset: at - passage.starts[low]! };
    };

    // Every place of a text inside an element. A RegExp, or a query with regex, is compared with the text as it is written
    export function findText(root: HTMLElement, query: string | RegExp, options: FindTextOptions = {}): FoundText {
        const found: FoundText = { ranges: [], limited: false, invalid: false };
        if (typeof query === 'string' && !query.trim()) return found;

        const isExpression = query instanceof RegExp || !!options.regex;
        const cache = new Map<string, string>();
        const fold = (character: string): string => {
            if (isExpression) return character;
            let result = cache.get(character);
            if (result === undefined) cache.set(character, result = foldCharacter(character, options));
            return result;
        };
        const pattern = patternOf(query, options, fold);
        if (!pattern) return { ...found, invalid: true };

        const limit = options.limit ?? FIND_LIMIT;
        for (const passage of passagesOf(root)) {
            const folded = foldText(passage.text, fold);
            for (const match of folded.text.matchAll(pattern)) {
                if (!match[0].trim()) continue;     // an expression can also match nothing
                if (found.ranges.length >= limit) return { ...found, limited: true };
                const start = nodeAt(passage, folded.starts[match.index]!, false);
                const end = nodeAt(passage, folded.ends[match.index + match[0].length - 1]!, true);
                const range = document.createRange();
                range.setStart(start.node, start.offset);
                range.setEnd(end.node, end.offset);
                found.ranges.push(range);
            }
        }
        return found;
    }

// #endregion
