// @version 1.1.0 (openAreaMenu, see utils/componentVersions.ts)
// The context menu of an area (a list, a card, a board): a right click anywhere in it that has no menu of its own.
// Exports are global (auto-imported); the directive is in plugins/contextMenu.ts.
//
//     <ul v-area-menu="() => [{ label: 'New item', icon: 'tabler:plus', action: create }]">
//         <li v-for="item in items" v-context-menu="() => menuOf(item)">…</li>      // its menu ends with the area's items
//     </ul>
//     <ul @contextmenu="openAreaMenu($event, (place) => [{ label: 'Insert here', action: () => insert(place.insertAt) }])">
//
// The browser's own menu stays on text fields, selected text, links, images and videos, in a part marked with
// data-no-area-menu, and with Shift + right click.

// #region TYPES

    // Where in the area the menu was opened
    export type AreaMenuPlace = {
        x: number;                 // px from the area's top left corner, with what is scrolled away
        y: number;
        row: HTMLElement | null;   // the row under the pointer, or the nearest one
        index: number;             // its place among the rows (-1 without one)
        insertAt: number;          // the index a new row would get here
    };

    export type AreaMenuSource = ContextMenuItem[] | ((place: AreaMenuPlace) => ContextMenuItem[]);

// #endregion

// #region BROWSER MENU

    // input types without a text to copy or paste
    const TEXTLESS_INPUTS = ['button', 'checkbox', 'color', 'file', 'image', 'radio', 'range', 'reset', 'submit'];

    // The text field or text editor an element is in, if any
    export const textFieldOf = (target: EventTarget | null): HTMLElement | null => {
        if (!(target instanceof Element)) return null;
        const field = target.closest<HTMLInputElement | HTMLTextAreaElement>('input, textarea');
        if (field) return field instanceof HTMLInputElement && TEXTLESS_INPUTS.includes(field.type) ? null : field;
        // isContentEditable knows every way to write contenteditable, and the parts that are turned off again
        let host: HTMLElement | null = null;
        for (let el = target.closest<HTMLElement>(':not(svg, svg *)'); el?.isContentEditable; el = el.parentElement) host = el;
        return host;
    };

    // Whether an element is in a part of the area (not the area itself) that matches a selector
    const isInPart = (area: Element, target: Element, selector: string): boolean => {
        const part = target.closest(selector);
        return !!part && part !== area && area.contains(part);
    };

    // Whether the browser's menu is more useful at this spot of the area than the area's own
    export const keepsBrowserMenu = (area: Element, target: EventTarget | null): boolean =>
        target instanceof Element && (!!textFieldOf(target) || isContextMenuOnSelection()
            || isInPart(area, target, 'a[href], img, video, [data-no-area-menu]'));

// #endregion

// #region PLACE

    // The rows of an area: the elements marked with data-area-row, otherwise its children
    const areaRows = (area: HTMLElement): HTMLElement[] => {
        const marked = [...area.querySelectorAll<HTMLElement>('[data-area-row]')]
            .filter((row) => !area.hasAttribute('data-area-menu') || row.parentElement?.closest('[data-area-menu]') === area);
        return marked.length ? marked : [...area.children].filter((child): child is HTMLElement => child instanceof HTMLElement);
    };

    // Where the menu opens in the window. From the keyboard: under the focused element, or in the area's visible corner
    const menuPoint = (event: MouseEvent, area: HTMLElement): { x: number; y: number } => {
        if (!isContextMenuFromKeyboard()) return { x: event.clientX, y: event.clientY };
        const target = event.target instanceof Element ? event.target : area;
        const rect = target.getBoundingClientRect();
        return target === area
            ? { x: Math.max(rect.left, 0) + 8, y: Math.max(rect.top, 0) + 8 }
            : { x: rect.left, y: rect.bottom };
    };

    // What the items get to know about the spot
    const areaMenuPlace = (event: MouseEvent, area: HTMLElement): AreaMenuPlace => {
        const point = menuPoint(event, area);
        const box = area.getBoundingClientRect();
        const rows = areaRows(area).map((el) => ({ el, rect: el.getBoundingClientRect() }));
        const place = {
            x: point.x - box.left - area.clientLeft + area.scrollLeft,
            y: point.y - box.top - area.clientTop + area.scrollTop,
        };
        // the area itself is focused: no row is meant, a new one goes to the end
        const fromKeyboard = isContextMenuFromKeyboard();
        const isShown = (rect: DOMRect) => rect.width > 0 && rect.height > 0;
        if (!rows.some(({ rect }) => isShown(rect)) || (fromKeyboard && event.target === area)) return { ...place, row: null, index: -1, insertAt: rows.length };

        // the row the event came from, otherwise the nearest one that is shown
        const distance = (rect: DOMRect) => !isShown(rect) ? Infinity : Math.hypot(
            Math.max(rect.left - point.x, 0, point.x - rect.right),
            Math.max(rect.top - point.y, 0, point.y - rect.bottom),
        );
        let index = rows.findIndex(({ el }) => event.target instanceof Node && el.contains(event.target));
        if (index < 0) index = rows.reduce((best, { rect }, i) => distance(rect) < distance(rows[best]!.rect) ? i : best, 0);
        const { el, rect } = rows[index]!;

        // behind the row's middle means after it: across where rows stand side by side, otherwise down
        const isBeside = [rows[index - 1], rows[index + 1]].some((other) =>
            !!other && isShown(other.rect) && other.rect.top < rect.bottom && other.rect.bottom > rect.top);
        const isBelow = point.y > rect.bottom;
        const isAfter = fromKeyboard || isBelow || (isBeside
            ? point.y >= rect.top && point.x > rect.left + rect.width / 2
            : point.y > rect.top + rect.height / 2);
        return { ...place, row: el, index, insertAt: index + (isAfter ? 1 : 0) };
    };

    // The items of an area for the spot of an event
    export const areaMenuItems = (event: MouseEvent, area: HTMLElement, source: AreaMenuSource): ContextMenuItem[] =>
        visibleContextMenuItems(typeof source === 'function' ? source(areaMenuPlace(event, area)) : source);

// #endregion

// #region API

    // Opens the menu of an area from its contextmenu event, unless the browser's menu belongs there. Returns whether it opened
    export const openAreaMenu = (event: MouseEvent, source: AreaMenuSource, options: ContextMenuOptions = {}): boolean => {
        const area = event.currentTarget instanceof HTMLElement ? event.currentTarget : event.target;
        if (!(area instanceof HTMLElement) || event.defaultPrevented) return false;
        if (wantsBrowserMenu(event) || keepsBrowserMenu(area, event.target)) return false;
        const items = areaMenuItems(event, area, source);
        if (!items.length) return false;
        openContextMenu(event, items, { ...options, at: isContextMenuFromKeyboard() ? menuPoint(event, area) : undefined });
        return true;
    };

// #endregion
