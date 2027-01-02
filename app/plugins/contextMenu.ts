import type { Directive } from 'vue';

// v-context-menu="items" or v-context-menu="() => items": right click, a long press, or the Menu key / Shift+F10 on the
// focused element opens the app context menu (useContextMenu) with these items. An empty list keeps the browser's menu,
// and so do a text field inside the element and Shift + right click.
//
// v-area-menu="items" or v-area-menu="(place) => items": the same for everything in an area that has no menu of its own
// (utils/contextMenuArea.ts). The menus of its rows end with the area's items, unless rows: false. The area can be focused.
//
// Both also take an object: { items, label } (label = the accessible name of the menu).
type MenuBinding = ContextMenuSource | { items: ContextMenuSource; label?: string } | null | undefined;
type AreaBinding = AreaMenuSource | { items: AreaMenuSource; label?: string; rows?: boolean } | null | undefined;

declare module 'vue' {
    interface GlobalDirectives {
        vContextMenu: Directive<HTMLElement, MenuBinding>;
        vAreaMenu: Directive<HTMLElement, AreaBinding>;
    }
}

const menus = new WeakMap<Element, MenuBinding>();
const areas = new WeakMap<Element, AreaBinding>();

// The object form of a binding
const readMenu = (binding: MenuBinding) => typeof binding === 'function' || Array.isArray(binding) ? { items: binding } : binding;
const readArea = (binding: AreaBinding) => typeof binding === 'function' || Array.isArray(binding) ? { items: binding } : binding;

// The items of the area around a row, to go under the row's own
const areaItemsAround = (row: HTMLElement, event: MouseEvent): ContextMenuItem[] => {
    for (let el = row.parentElement; el && !el.hasAttribute('data-no-area-menu'); el = el.parentElement) {
        const area = readArea(areas.get(el));
        if (!area) continue;
        const items: ContextMenuItem[] = area.rows === false ? [] : areaMenuItems(event, el, area.items);
        return items.length ? [{ type: 'separator' }, ...items] : [];
    }
    return [];
};

// Whether a text field inside the element was clicked
const isOnFieldIn = (el: HTMLElement, target: EventTarget | null): boolean => {
    const field = textFieldOf(target);
    return !!field && field !== el && el.contains(field);
};

// Opens the menu of an element with v-context-menu
const onMenu = (event: MouseEvent) => {
    const el = event.currentTarget as HTMLElement;
    const menu = readMenu(menus.get(el));
    if (!menu || event.defaultPrevented || wantsBrowserMenu(event) || isOnFieldIn(el, event.target)) return;
    const items = visibleContextMenuItems(typeof menu.items === 'function' ? menu.items() : menu.items);
    if (items.length) openContextMenu(event, [...items, ...areaItemsAround(el, event)], { label: menu.label });
};

// Opens the menu of an element with v-area-menu
const onArea = (event: MouseEvent) => {
    const area = readArea(areas.get(event.currentTarget as HTMLElement));
    if (area) openAreaMenu(event, area.items, { label: area.label });
};

// The element whose menu a long press on the target opens
const menuOf = (target: Element): HTMLElement | null => {
    for (let el = target.closest<HTMLElement>(':not(svg, svg *)'); el; el = el.parentElement) {
        if (readMenu(menus.get(el))) return isOnFieldIn(el, target) ? null : el;
        if (readArea(areas.get(el))) return keepsBrowserMenu(el, target) ? null : el;
    }
    return null;
};

const contextMenuDirective: Directive<HTMLElement, MenuBinding> = {
    mounted: (el, binding) => {
        menus.set(el, binding.value);
        el.addEventListener('contextmenu', onMenu);
    },
    updated: (el, binding) => { menus.set(el, binding.value); },
    beforeUnmount: (el) => {
        menus.delete(el);
        el.removeEventListener('contextmenu', onMenu);
    },
};

// Keeps the binding, and lets the area be focused (for the Menu key) while it has a menu; a tabindex of its own stays
const setArea = (el: HTMLElement, binding: AreaBinding) => {
    areas.set(el, binding);
    const isMarked = el.hasAttribute('data-area-menu');
    if (binding && !isMarked) {
        const isFocusable = el.hasAttribute('tabindex') || el.tabIndex >= 0;
        el.setAttribute('data-area-menu', isFocusable ? '' : 'focusable');
        if (!isFocusable) el.tabIndex = 0;
    } else if (!binding && isMarked) {
        if (el.getAttribute('data-area-menu') === 'focusable') el.removeAttribute('tabindex');
        el.removeAttribute('data-area-menu');
    }
};

const areaMenuDirective: Directive<HTMLElement, AreaBinding> = {
    mounted: (el, binding) => {
        setArea(el, binding.value);
        el.addEventListener('contextmenu', onArea);
    },
    updated: (el, binding) => setArea(el, binding.value),
    beforeUnmount: (el) => {
        areas.delete(el);
        el.removeEventListener('contextmenu', onArea);
    },
};

export default defineNuxtPlugin((nuxtApp) => {
    nuxtApp.vueApp.directive('context-menu', contextMenuDirective);
    nuxtApp.vueApp.directive('area-menu', areaMenuDirective);
    if (import.meta.client) nuxtApp.vueApp.onUnmount(watchLongPress(menuOf));
});
