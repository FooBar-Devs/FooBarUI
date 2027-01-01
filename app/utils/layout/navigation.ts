// One entry of AppNavigation: a link (route) or an action (no route: the menu emits action with its id)
export type NavigationLink = {
    id?: string;            // names an action
    name: string;           // the text that slides out on hover
    icon: string;           // tabler:*
    route?: string;         // where a link leads; it is marked on that page and the ones under it
    exact?: boolean;        // marked only on exactly that page
    selected?: boolean;     // marked regardless of the page (an open panel)
    spinIcon?: boolean;     // the icon turns a little on hover (settings)
    disabled?: boolean;
    tip?: string;           // tooltip, e.g. why it is disabled
};
