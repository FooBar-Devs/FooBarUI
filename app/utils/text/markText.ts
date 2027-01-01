// Marks every place of a text inside an element (ignoring case) and returns the marks in order. Only text nodes change, so
// tags and characters like < stay as they are. The pieces of a text stay in one span: in a flex container each would
// otherwise become an item of its own, in a row that does not wrap.
export function markText(root: HTMLElement, query: string, markClass = ''): HTMLElement[] {
    if (!query) return [];
    const pattern = new RegExp(query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi');
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const nodes: Text[] = [];
    while (walker.nextNode()) nodes.push(walker.currentNode as Text);

    const marks: HTMLElement[] = [];
    for (const node of nodes) {
        const text = node.data;
        const found = [...text.matchAll(pattern)];
        if (!found.length) continue;
        const span = document.createElement('span');
        let end = 0;
        for (const match of found) {
            const mark = document.createElement('mark');
            mark.className = markClass;
            mark.textContent = match[0];
            span.append(text.slice(end, match.index), mark);
            end = match.index + match[0].length;
            marks.push(mark);
        }
        span.append(text.slice(end));
        node.replaceWith(span);
    }
    return marks;
}
