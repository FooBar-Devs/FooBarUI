// Markdown shown as HTML (InputsMarkdown): parsed, sanitized, code highlighted and given its copy button once per text
// and kept (the same text elsewhere, or again after a reload, costs nothing), then written into the page by changing only
// the top-level parts that differ, so typing in an editor with a preview does not reload its pictures and videos
import { marked } from 'marked';
import { gfmHeadingId } from 'marked-gfm-heading-id';

// how many rendered texts are kept (the least recently used goes first)
const RENDER_CACHE_SIZE = 200;
// above this many characters the preview waits for a pause in typing before it renders again
export const MARKDOWN_LARGE = 20_000;

const rendered = new Map<string, string>();
let configured = false;

// Sets up the Markdown parser once (extensions added on every use would pile up)
function configureMarked(): void {
    if (configured) return;
    configured = true;
    marked.use(gfmHeadingId());
    marked.setOptions({ gfm: true, silent: true });
}

// The finished HTML of a Markdown text: sanitized, code highlighted, each code block with a copy button of this label
export function renderMarkdown(content: string, copyLabel: string): string {
    const key = `${copyLabel}\u0000${content}`;
    const kept = rendered.get(key);
    if (kept !== undefined) {
        // used again: it becomes the most recent
        rendered.delete(key);
        rendered.set(key, kept);
        return kept;
    }
    configureMarked();
    const root = document.createElement('div');
    // always sanitized: Markdown may contain HTML, and it is shown to other users (exams, courses, scripts)
    root.innerHTML = sanitizeRichHtml(marked(content) as string);
    highlight(root);
    addCopyButtons(root, copyLabel);
    const html = root.innerHTML;
    rendered.set(key, html);
    if (rendered.size > RENDER_CACHE_SIZE) rendered.delete(rendered.keys().next().value!);
    return html;
}

// Puts a copy button before the code of each code block (its click is handled by the Markdown view)
function addCopyButtons(root: HTMLElement, label: string): void {
    root.querySelectorAll('pre > code').forEach((code) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.dataset.copyCode = '';
        button.className = 'absolute top-1 right-1 px-1.5 py-0.5 rounded-md text-xs cursor-pointer opacity-60 transition-150 hover:opacity-100 '
            + 'hover:bg-UI-bg-dark/10 dark:hover:bg-UI-bg-light/10 focus-visible:opacity-100 outline-none '
            + 'focus-visible:ring-2 focus-visible:ring-UI-primary-light dark:focus-visible:ring-UI-primary-dark';
        button.textContent = label;
        code.parentElement!.classList.add('relative');
        code.before(button);
    });
}

// Writes the HTML into the element, replacing only the top-level parts that changed (the same start and end stay)
export function patchMarkdownHtml(target: HTMLElement, html: string): void {
    const template = document.createElement('template');
    template.innerHTML = html;
    const next = Array.from(template.content.childNodes);
    const current = Array.from(target.childNodes);
    let start = 0;
    while (start < next.length && start < current.length && current[start]!.isEqualNode(next[start]!)) start++;
    let endCurrent = current.length;
    let endNext = next.length;
    while (endCurrent > start && endNext > start && current[endCurrent - 1]!.isEqualNode(next[endNext - 1]!)) {
        endCurrent--;
        endNext--;
    }
    if (start === endCurrent && start === endNext) return;
    const after = current[endCurrent] ?? null;
    current.slice(start, endCurrent).forEach((node) => node.remove());
    target.insertBefore(fragmentOf(next.slice(start, endNext)), after);
}

// The nodes in one fragment, to insert them at once
function fragmentOf(nodes: Node[]): DocumentFragment {
    const fragment = document.createDocumentFragment();
    fragment.append(...nodes);
    return fragment;
}

// Forgets every rendered text (tests)
export function clearMarkdownCache(): void {
    rendered.clear();
}
