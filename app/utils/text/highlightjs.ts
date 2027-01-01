import hljs from 'highlight.js/lib/core';

// Import languages you want to use
import javascript from 'highlight.js/lib/languages/javascript';
import c from 'highlight.js/lib/languages/c';
import xml from 'highlight.js/lib/languages/xml';
import json from 'highlight.js/lib/languages/json';
import css from 'highlight.js/lib/languages/css';
import markdown from 'highlight.js/lib/languages/markdown';

// Register languages
hljs.registerLanguage('javascript', javascript);
hljs.registerLanguage('c', c);
hljs.registerLanguage('html', xml);
hljs.registerLanguage('xml', xml);
hljs.registerLanguage('css', css);
hljs.registerLanguage('json', json);
hljs.registerLanguage('markdown', markdown);

// a highlighted part of a piece of code: [from, to) in its text, with the hljs classes around it
export interface HighlightRange {
    from: number;
    to: number;
    className: string;
}

// code block language names -> registered hljs languages
const LANGUAGE_ALIASES: Record<string, string> = {
    js: 'javascript', javascript: 'javascript', html: 'html', xml: 'xml', css: 'css', json: 'json', c: 'c', md: 'markdown', markdown: 'markdown',
};

// Highlights code (in the given language, or a detected one) and returns the coloured ranges of its text, for editors
// that colour text in place (ProseMirror decorations) instead of replacing it with hljs' HTML
export function highlightRanges(code: string, language?: string | null): HighlightRange[] {
    if (!code) return [];
    const known = language ? LANGUAGE_ALIASES[language.toLowerCase()] : undefined;
    if (language && !known) return []; // a language we do not have: leave it plain
    const html = known ? hljs.highlight(code, { language: known, ignoreIllegals: true }).value : hljs.highlightAuto(code).value;

    const template = document.createElement('template');
    template.innerHTML = html;
    const ranges: HighlightRange[] = [];
    let offset = 0;

    // walks the spans, the classes of every enclosing span apply to a text
    const walk = (node: Node, classes: string[]) => {
        for (const child of node.childNodes) {
            if (child.nodeType === Node.TEXT_NODE) {
                const length = child.textContent?.length ?? 0;
                if (classes.length && length) ranges.push({ from: offset, to: offset + length, className: classes.join(' ') });
                offset += length;
            } else if (child instanceof HTMLElement) {
                walk(child, child.className ? [...classes, child.className] : classes);
            }
        }
    };
    walk(template.content, []);
    return ranges;
}

export function highlight(markdown: HTMLElement): void {
    markdown.querySelectorAll('pre code').forEach((el) => {
        const codeElement = el as HTMLElement;
        hljs.highlightElement(codeElement);
    });
}
