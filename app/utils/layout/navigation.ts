import type { InjectionKey } from 'vue';

// AppNavigation: its entries, and what its parts share

export type NavigationColor = 'primary' | 'secondary' | 'confirm' | 'warning' | 'error';

// where an entry stands: the narrow bar (only icons), the wide one and the drawer, or the bar at the bottom of a phone
export type NavigationMode = 'bar' | 'wide' | 'tab';

// the mark of the open page: a filled button, a line at the edge or a pale background
export type NavigationMarker = 'fill' | 'line' | 'soft';

// what a narrow screen shows: nothing else, a drawer over the page or a bar at the bottom
export type NavigationMobile = 'none' | 'drawer' | 'bottom';

// One entry: a link (route) or an action (no route: the menu emits action with its id)
export type NavigationLink = {
    id?: string;                // names an action
    name: string;
    icon: string;               // tabler:*
    route?: string;             // where a link leads, also with ?query and #hash; https://… leads out of the app
    newTab?: boolean;           // opens in a new tab
    exact?: boolean;            // marked only on exactly that page, not on those under it
    selected?: boolean;         // marked regardless of the page (an open panel)
    main?: boolean;             // stands in the bar at the bottom of a phone (default: the first ones)
    spinIcon?: boolean;         // the icon turns a little on hover (settings)
    color?: NavigationColor;    // of the icon and the name, e.g. error for signing out
    count?: number;             // a number on the icon; at 0 there is none
    dot?: boolean;              // a dot on the icon: something new
    countColor?: NavigationColor;
    disabled?: boolean;
    tip?: string;               // tooltip, e.g. why it is disabled
    children?: NavigationLink[]; // entries under it (one level)
};

// Entries between two lines, also with a title
export type NavigationGroup = {
    title?: string;             // shown when the names are
    links: NavigationLink[];
    collapsible?: boolean;      // the title opens and closes the group
    closed?: boolean;           // closed at first
};

// what an entry shows now
export type NavigationState = { active: boolean; current: boolean; loading: boolean; disabled: boolean; tip: string };

// What the parts of one AppNavigation share
export type NavigationContext = {
    slim: Ref<boolean>;
    right: Ref<boolean>;
    marker: Ref<NavigationMarker>;
    lastMark: { scope: Element | null; rect: DOMRect; time: number } | null; // where the mark was before it moves
    flyout: Ref<{ link: NavigationLink; anchor: HTMLElement; pinned: boolean } | null>;
    stateOf: (link: NavigationLink, mode: NavigationMode) => NavigationState;
    isOpen: (key: string) => boolean;
    toggleOpen: (key: string) => void;
    choose: (link: NavigationLink, event: Event) => void;
    openFlyout: (link: NavigationLink, anchor: HTMLElement, pinned: boolean) => void;
    leaveFlyout: () => void;    // closes it soon, unless the pointer comes back
    keepFlyout: () => void;
    openDrawer: (link?: NavigationLink) => void;
};
export const NAVIGATION_CONTEXT: InjectionKey<NavigationContext> = Symbol('navigation');

export const NAVIGATION_TEXTS: Record<NavigationColor, string> = {
    primary:   'text-UI-primary-light dark:text-UI-primary-dark',
    secondary: 'text-UI-secondary-light dark:text-UI-secondary-dark',
    confirm:   'text-UI-confirm-light dark:text-UI-confirm-dark',
    warning:   'text-UI-warning-light dark:text-UI-warning-dark',
    error:     'text-UI-error-light dark:text-UI-error-dark',
};

// What tells an entry from the others
export const navigationKey = (link: NavigationLink): string => link.id ?? link.route ?? link.name;

// Whether a route leads out of the app
export const isNavigationOutside = (route = ''): boolean => /^([a-z][a-z\d+.-]*:|\/\/)/i.test(route);

// Groups in one shape, without the empty ones
export function navigationGroups(groups: (NavigationLink[] | NavigationGroup)[]): NavigationGroup[] {
    return groups.map((group) => Array.isArray(group) ? { links: group } : group).filter((group) => group.links.length);
}

// Entries and those under them in one list
export function navigationFlat(links: NavigationLink[]): NavigationLink[] {
    return links.flatMap((link) => [link, ...(link.children ?? [])]);
}

type NavigationPlace = { path: string; query: Record<string, unknown>; hash: string };

// How well a link fits the open page (-1: not at all): the longest path wins, then the one with more of ?query and #hash
export function navigationFit(target: NavigationPlace, page: NavigationPlace, exact = false): number {
    const trim = (path: string) => path.replace(/\/+$/, '') || '/';
    const [path, open] = [trim(target.path), trim(page.path)];
    const queries = Object.entries(target.query);
    if (path === open) {
        if (target.hash && target.hash !== page.hash) return -1;
        if (queries.some(([name, value]) => String(page.query[name]) !== String(value))) return -1;
        return path.length * 100 + 50 + queries.length * 2 + (target.hash ? 1 : 0);
    }
    if (exact || path === '/' || queries.length || target.hash) return -1;
    return open.startsWith(`${path}/`) ? path.length * 100 : -1;
}

// The arrow keys, Home and End move the focus between the entries of an element; true when the key was used
export function moveNavigationFocus(event: KeyboardEvent, root: HTMLElement, horizontal = false): boolean {
    const keys = horizontal ? ['ArrowLeft', 'ArrowRight'] : ['ArrowUp', 'ArrowDown'];
    const way = keys.indexOf(event.key);
    if ((way < 0 && event.key !== 'Home' && event.key !== 'End') || event.ctrlKey || event.altKey || event.metaKey) return false;
    const entries = [...root.querySelectorAll<HTMLElement>('[data-navigation-item]')].filter((entry) => entry.getClientRects().length && !entry.closest('[inert]'));
    const at = entries.indexOf((event.target as HTMLElement).closest<HTMLElement>('[data-navigation-item]')!);
    if (at < 0) return false; // the focus is on something else, e.g. a field in a slot
    const to = event.key === 'Home' ? 0 : event.key === 'End' ? entries.length - 1 : (at + (way ? 1 : -1) + entries.length) % entries.length;
    event.preventDefault();
    entries[to]?.focus();
    return true;
}
