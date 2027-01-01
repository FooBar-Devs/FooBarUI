// The context menu of an area (a list, a card) on a right click in its empty part: rows with their own menu stop the
// event first, and text fields keep the browser's menu (copy, paste)
export function openAreaMenu(event: MouseEvent, source: ContextMenuSource, options: ContextMenuOptions = {}): void {
    if ((event.target as HTMLElement | null)?.closest('input, textarea, [contenteditable="true"]')) return;
    openContextMenu(event, source, options);
}
