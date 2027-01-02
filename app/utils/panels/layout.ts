// ContainersPanels layout: a tree of splits (row / column, with relative sizes) whose leaves are groups of tabs.
// Pure functions: each takes a layout and returns a new one (the input is never changed), so they can be tested
// without the UI. Exports are global (auto-imported); names start with "panels" to stay unique.
//
//     split(row, [group(files, outline), split(column, [group(editor), group(terminal)])])

import type { InjectionKey, Ref } from 'vue';

// #region TYPES
    // a panel the app provides: its content is the slot with the same name as the id
    export type PanelDefinition = {
        id: string;
        title: string;
        icon?: string;       // Tabler icon in the tab
        iconClass?: string;  // classes of the tab's icon (e.g. its own colour)
        tip?: string;        // tooltip of the tab
        closable?: boolean;  // a close button on the tab (emits close; open it again with open(id))
    };

    // a leaf: tabs (panel ids) and the shown one
    export type PanelsGroupNode = {
        type: 'group';
        id: string;
        tabs: string[];
        active?: string;
        collapsed?: boolean; // folded to its header (only inside a column split)
    };

    // a split: children side by side (row) or stacked (column); sizes are relative (they sum to 1)
    export type PanelsSplitNode = {
        type: 'split';
        id: string;
        direction: 'row' | 'column';
        children: PanelsNode[];
        sizes: number[];
    };

    export type PanelsNode = PanelsGroupNode | PanelsSplitNode;

    // where a dragged tab lands on a group: into it (center) or beside it (a new group on that edge)
    export type PanelsDrop = 'center' | 'left' | 'right' | 'top' | 'bottom';
// #endregion


// #region BUILDING
    let idCounter = 0;

    // a new node id, unique in this session
    export const panelsNewId = (prefix: string) => `${prefix}-${Date.now().toString(36)}-${(idCounter++).toString(36)}`;

    // a group of panels; the first one is shown unless active is given
    export const panelsGroup = (tabs: string[], active?: string): PanelsGroupNode =>
        ({ type: 'group', id: panelsNewId('group'), tabs: [...tabs], active: active ?? tabs[0] });

    // a split of children; equal sizes unless given
    export const panelsSplit = (direction: 'row' | 'column', children: PanelsNode[], sizes?: number[]): PanelsSplitNode =>
        ({ type: 'split', id: panelsNewId('split'), direction, children, sizes: sizes ?? children.map(() => 1 / children.length) });
// #endregion


// #region COPIES (a panel can be open more than once: its copies have the ids "<id>~2", "<id>~3"…)
    const COPY = /~\d+$/;

    // the panel a copy shows (a panel's own id stays as it is)
    export const panelsBaseId = (panelId: string) => panelId.replace(COPY, '');

    // the copies in a layout of panels that exist
    export const panelsCopies = (node: PanelsNode | null, panelIds: string[]) => panelsGroups(node)
        .flatMap((group) => group.tabs).filter((tab) => COPY.test(tab) && panelIds.includes(panelsBaseId(tab)));

    // the id of the next copy of a panel
    export function panelsNextCopy(node: PanelsNode | null, panelId: string): string {
        const tabs = panelsGroups(node).flatMap((group) => group.tabs);
        let number = 2;
        while (tabs.includes(`${panelsBaseId(panelId)}~${number}`)) number++;
        return `${panelsBaseId(panelId)}~${number}`;
    }
// #endregion


// #region READING
    // every group, in reading order (left to right, top to bottom)
    export function panelsGroups(node: PanelsNode | null): PanelsGroupNode[] {
        if (!node) return [];
        return node.type === 'group' ? [node] : node.children.flatMap(panelsGroups);
    }

    // a group by id
    export const panelsFindGroup = (node: PanelsNode | null, groupId: string) => panelsGroups(node).find((group) => group.id === groupId);

    // the group that holds a panel
    export const panelsGroupOf = (node: PanelsNode | null, panelId: string) => panelsGroups(node).find((group) => group.tabs.includes(panelId));

    // the split that directly contains a node, and the node's index in it (null for the root)
    export function panelsParentOf(node: PanelsNode | null, nodeId: string): { parent: PanelsSplitNode; index: number } | null {
        if (!node || node.type === 'group') return null;
        const index = node.children.findIndex((child) => child.id === nodeId);
        if (index !== -1) return { parent: node, index };
        for (const child of node.children) {
            const found = panelsParentOf(child, nodeId);
            if (found) return found;
        }
        return null;
    }

    // a split by id
    export function panelsFindSplit(node: PanelsNode | null, splitId: string): PanelsSplitNode | undefined {
        if (!node || node.type === 'group') return undefined;
        if (node.id === splitId) return node;
        for (const child of node.children) {
            const found = panelsFindSplit(child, splitId);
            if (found) return found;
        }
        return undefined;
    }

    // a layout that a stored / outside value can be trusted as (shape only)
    export function panelsIsLayout(value: unknown): value is PanelsNode {
        if (!value || typeof value !== 'object') return false;
        const node = value as Record<string, unknown>;
        if (typeof node.id !== 'string') return false;
        if (node.type === 'group') return Array.isArray(node.tabs) && node.tabs.every((tab) => typeof tab === 'string');
        if (node.type === 'split')
            return (node.direction === 'row' || node.direction === 'column') && Array.isArray(node.children) && Array.isArray(node.sizes)
                && node.children.length === node.sizes.length && node.sizes.every((size) => Number.isFinite(size) && (size as number) >= 0)
                && node.children.every(panelsIsLayout);
        return false;
    }
// #endregion


// #region CLEANING
    // tidies a layout: drops empty groups, a split with one child becomes that child, a split inside a split of the
    // same direction is merged into it, sizes sum to 1, each panel is in one group only, active is one of the tabs
    export function panelsNormalize(node: PanelsNode | null): PanelsNode | null {
        const seen = new Set<string>();

        const visit = (current: PanelsNode): PanelsNode | null => {
            if (current.type === 'group') {
                const tabs = current.tabs.filter((tab) => !seen.has(tab) && seen.add(tab));
                if (!tabs.length) return null;
                return { ...current, tabs, active: current.active && tabs.includes(current.active) ? current.active : tabs[0] };
            }

            const children: PanelsNode[] = [];
            const sizes: number[] = [];
            current.children.forEach((child, i) => {
                const kept = visit(child);
                if (!kept) return;
                const size = Math.max(0, current.sizes[i] ?? 0) || 1 / current.children.length;
                // same direction inside: its children join this split, sharing the child's size
                if (kept.type === 'split' && kept.direction === current.direction) {
                    kept.children.forEach((grandchild, j) => {
                        children.push(grandchild);
                        sizes.push(size * (kept.sizes[j] ?? 0));
                    });
                } else {
                    children.push(kept);
                    sizes.push(size);
                }
            });

            if (!children.length) return null;
            if (children.length === 1) return children[0]!;
            const total = sizes.reduce((sum, size) => sum + size, 0) || 1;
            return { ...current, children, sizes: sizes.map((size) => size / total) };
        };

        return node ? visit(node) : null;
    }

    // keeps only known panels (unknown ids are removed); returns null when nothing is left
    export function panelsSanitize(node: PanelsNode | null, panelIds: string[]): PanelsNode | null {
        if (!node) return null;
        const known = new Set(panelIds);
        const strip = (current: PanelsNode): PanelsNode => current.type === 'group'
            ? { ...current, tabs: current.tabs.filter((tab) => known.has(tab)) }
            : { ...current, children: current.children.map(strip) };
        return panelsNormalize(strip(node));
    }
// #endregion


// #region CHANGING
    // deep copy, changed in place by the functions below
    const copy = (node: PanelsNode): PanelsNode => JSON.parse(JSON.stringify(node));

    // a group's changed tabs (reordered, a tab moved in or out); a tab that came from another group leaves it
    export function panelsSetTabs(node: PanelsNode | null, groupId: string, tabs: string[]): PanelsNode | null {
        if (!node) return null;
        const next = copy(node);
        const target = panelsFindGroup(next, groupId);
        if (!target) return node;
        const added = tabs.filter((tab) => !target.tabs.includes(tab));
        for (const group of panelsGroups(next)) if (group !== target) group.tabs = group.tabs.filter((tab) => !added.includes(tab));
        target.tabs = [...tabs];
        if (added.length) target.active = added[added.length - 1];
        return panelsNormalize(next);
    }

    // the shown tab of a group
    export function panelsSetActive(node: PanelsNode | null, groupId: string, panelId: string): PanelsNode | null {
        if (!node) return null;
        const next = copy(node);
        const group = panelsFindGroup(next, groupId);
        if (!group || !group.tabs.includes(panelId)) return node;
        group.active = panelId;
        group.collapsed = false;
        return next;
    }

    // removes a panel (closed); empty groups and splits disappear
    export function panelsRemovePanel(node: PanelsNode | null, panelId: string): PanelsNode | null {
        if (!node) return null;
        const next = copy(node);
        for (const group of panelsGroups(next)) group.tabs = group.tabs.filter((tab) => tab !== panelId);
        return panelsNormalize(next);
    }

    // adds a panel to a group (default: the first one) and shows it; in an empty layout it becomes the only group
    export function panelsAddPanel(node: PanelsNode | null, panelId: string, groupId?: string): PanelsNode {
        if (!node) return panelsGroup([panelId]);
        const next = copy(node);
        const existing = panelsGroupOf(next, panelId);
        if (existing) {
            existing.active = panelId;
            existing.collapsed = false;
            return next;
        }
        const group = (groupId && panelsFindGroup(next, groupId)) || panelsGroups(next)[0]!;
        group.tabs.push(panelId);
        group.active = panelId;
        group.collapsed = false;
        return next;
    }

    // moves a panel onto a group: into it (center, at index or the end) or into a new group on one of its edges.
    // Moving the only tab of a group beside itself changes nothing.
    export function panelsMovePanel(node: PanelsNode | null, panelId: string, groupId: string, drop: PanelsDrop, index?: number): PanelsNode | null {
        if (!node) return null;
        const source = panelsGroupOf(node, panelId);
        const targetBefore = panelsFindGroup(node, groupId);
        if (!source || !targetBefore) return node;
        if (source.id === groupId && (drop === 'center' ? index === undefined : source.tabs.length === 1)) return node;

        const next = copy(node);
        const from = panelsGroupOf(next, panelId)!;
        from.tabs = from.tabs.filter((tab) => tab !== panelId);
        const target = panelsFindGroup(next, groupId)!;

        if (drop === 'center') {
            target.tabs.splice(Math.min(index ?? target.tabs.length, target.tabs.length), 0, panelId);
            target.active = panelId;
            target.collapsed = false;
            return panelsNormalize(next);
        }

        // a new group on the target's edge: into the parent split when it runs the same way, else a new split
        const created = panelsGroup([panelId]);
        const direction = drop === 'left' || drop === 'right' ? 'row' : 'column';
        const before = drop === 'left' || drop === 'top';
        const parentInfo = panelsParentOf(next, target.id);

        if (parentInfo && parentInfo.parent.direction === direction) {
            const { parent, index: at } = parentInfo;
            const half = (parent.sizes[at] ?? 0) / 2;
            parent.sizes[at] = half;
            parent.children.splice(before ? at : at + 1, 0, created);
            parent.sizes.splice(before ? at : at + 1, 0, half);
        } else {
            const split = panelsSplit(direction, before ? [created, target] : [target, created]);
            if (direction === 'row') target.collapsed = false;
            if (parentInfo) parentInfo.parent.children[parentInfo.index] = split;
            else return panelsNormalize(split);
        }
        return panelsNormalize(next);
    }

    // new sizes of a split's children
    export function panelsSetSizes(node: PanelsNode | null, splitId: string, sizes: number[]): PanelsNode | null {
        if (!node) return null;
        const next = copy(node);
        const split = panelsFindSplit(next, splitId);
        if (!split || split.sizes.length !== sizes.length) return node;
        const total = sizes.reduce((sum, size) => sum + size, 0) || 1;
        split.sizes = sizes.map((size) => size / total);
        return next;
    }

    // folds a group to its header, or unfolds it
    export function panelsToggleCollapsed(node: PanelsNode | null, groupId: string): PanelsNode | null {
        if (!node) return null;
        const next = copy(node);
        const group = panelsFindGroup(next, groupId);
        if (!group) return node;
        group.collapsed = !group.collapsed;
        return next;
    }
// #endregion


// #region COMPARING
    const SIZE_STEP = 0.002; // a smaller difference of sizes can not be seen

    // whether two layouts look the same; the ids of their nodes do not matter, nor the shown tabs with ignoreActive
    export function panelsIsSame(first: PanelsNode | null, second: PanelsNode | null, ignoreActive = false): boolean {
        const same = (a: PanelsNode, b: PanelsNode): boolean => {
            if (a.type === 'group') return b.type === 'group' && a.tabs.length === b.tabs.length && a.tabs.every((tab, i) => tab === b.tabs[i])
                && !a.collapsed === !b.collapsed && (ignoreActive || a.active === b.active);
            return b.type === 'split' && a.direction === b.direction && a.children.length === b.children.length
                && a.sizes.every((size, i) => Math.abs(size - b.sizes[i]!) < SIZE_STEP) && a.children.every((child, i) => same(child, b.children[i]!));
        };
        const [a, b] = [panelsNormalize(first), panelsNormalize(second)];
        return a && b ? same(a, b) : a === b;
    }

    // the same layout with other shown tabs: those of a reference where it can be, else the first ones
    export function panelsWithActiveOf(node: PanelsNode | null, reference: PanelsNode | null): PanelsNode | null {
        if (!node) return null;
        const next = copy(node);
        const shown = new Set(panelsGroups(reference).map((group) => group.active));
        for (const group of panelsGroups(next)) group.active = group.tabs.find((tab) => shown.has(tab)) ?? group.tabs[0];
        return next;
    }

    // adds a panel where it stands in a reference layout: among the same tabs, or beside the same neighbour. The shown tabs
    // stay
    export function panelsPlaceLike(node: PanelsNode | null, reference: PanelsNode | null, panelId: string): PanelsNode {
        if (!node) return panelsGroup([panelId]);
        if (panelsGroupOf(node, panelId)) return node;
        const home = panelsGroupOf(reference, panelId);
        const at = home?.tabs.indexOf(panelId) ?? -1;
        const neighbour = home && [...home.tabs.slice(0, at).reverse(), ...home.tabs.slice(at + 1)].find((tab) => panelsGroupOf(node, tab));
        if (neighbour) {
            const next = copy(node);
            const group = panelsGroupOf(next, neighbour)!;
            group.tabs.splice(group.tabs.indexOf(neighbour) + (home.tabs.indexOf(neighbour) < at ? 1 : 0), 0, panelId);
            return next;
        }

        // beside the nearest part of the reference that is open, the one before it first
        const addTo = (group: PanelsGroupNode, drop: PanelsDrop): PanelsNode => {
            const next = panelsAddPanel(node, panelId, group.id);
            const target = panelsFindGroup(next, group.id)!;
            Object.assign(target, { active: group.active, collapsed: group.collapsed });
            const moved = drop === 'center' ? next : panelsMovePanel(next, panelId, group.id, drop)!;
            const kept = panelsFindGroup(moved, group.id);
            if (kept) kept.active = group.active;
            return moved;
        };
        let childId = home?.id ?? '';
        for (let place = panelsParentOf(reference, childId); place; place = panelsParentOf(reference, childId)) {
            const { parent, index } = place;
            const isRow = parent.direction === 'row';
            const around = [
                ...parent.children.slice(0, index).reverse().map((child) => ({ child, drop: isRow ? 'right' as const : 'bottom' as const })),
                ...parent.children.slice(index + 1).map((child) => ({ child, drop: isRow ? 'left' as const : 'top' as const })),
            ];
            for (const { child, drop } of around) {
                const tab = panelsGroups(child).flatMap((group) => group.tabs).find((id) => panelsGroupOf(node, id));
                if (tab) return addTo(panelsGroupOf(node, tab)!, drop);
            }
            childId = parent.id;
        }
        return addTo(panelsGroups(node)[0]!, 'center');
    }
// #endregion


// #region CONTEXT (ContainersPanels ⇒ its groups and splits)
    export type PanelsContext = {
        name: string;                                   // id prefix; also the drag group of the tab bars
        slim: Ref<boolean>;
        minSize: Ref<number>;                           // smallest group size in px while resizing (negative: the header's height)
        definitions: Ref<Map<string, PanelDefinition>>;
        layout: Ref<PanelsNode | null>;                 // the whole layout (menus list the other groups)
        maximized: Ref<string | null>;                  // id of the maximized group
        dragging: Ref<boolean>;                         // a tab of these panels is being dragged
        registerBody: (groupId: string, el: HTMLElement, overlay?: boolean, removed?: boolean) => void; // overlay: the maximized copy
        setTabs: (groupId: string, tabs: string[]) => void;
        setActive: (groupId: string, panelId: string) => void;
        move: (panelId: string, groupId: string, drop: PanelsDrop, index?: number) => void; // a closed one opens there
        close: (panelId: string) => void;
        open: (panelId: string, groupId?: string) => void; // opens a panel, or shows it where it is
        editable: Ref<boolean>;                         // panels can be added, duplicated and closed
        panels: Ref<PanelDefinition[]>;                 // every panel that can be added
        add: (panelId: string, groupId?: string) => void; // opens a closed panel, or another copy of an open one
        isOpen: (panelId: string) => boolean;
        reset: () => void;                              // back to the default layout
        resize: (splitId: string, sizes: number[], commit: boolean) => void;
        toggleCollapsed: (groupId: string) => void;
        toggleMaximized: (groupId: string) => void;
    };

    export const PANELS_CONTEXT: InjectionKey<PanelsContext> = Symbol('panels');
// #endregion