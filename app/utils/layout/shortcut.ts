// Whether a key press is the shortcut, written like 'Alt+Enter' or 'Ctrl+Shift+E' (Ctrl is also the Mac's Cmd)
export function shortcutMatches(event: KeyboardEvent, shortcut: string): boolean {
    const parts = shortcut.toLowerCase().split('+').map((part) => part.trim());
    const key = parts.pop();
    return !!key && (event.key ?? '').toLowerCase() === key
        && (event.ctrlKey || event.metaKey) === parts.includes('ctrl')
        && event.altKey === parts.includes('alt')
        && event.shiftKey === parts.includes('shift');
}
