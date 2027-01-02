import { toRaw, unref } from 'vue';

// What changed between two states of a draft, so a step of useDraftHistory keeps only that and puts only that back.
// Plain objects, lists, dates, maps and sets are compared by content; anything else (a file, a class) by reference

// A step of a path: a key, an index, or an item of a list by its id (it is found also after the list was reordered)
export type DraftSegment = string | number | { by: string; id: string | number };

export type DraftOp =
    | { path: DraftSegment[]; before?: unknown; after?: unknown }                           // a value; undefined: there is none
    | { path: DraftSegment[]; at: number; removed: unknown[]; added: unknown[] }            // a part of a list
    | { path: DraftSegment[]; by: string; from: (string | number)[]; to: (string | number)[]; removed: unknown[]; added: unknown[] }; // items with an id: the order, and those only in one

export type DraftPatch = DraftOp[];

type Fields = Record<string, unknown>;

const ID_FIELDS = ['id', 'uid', 'key'];

const rawOf = (value: unknown): unknown => toRaw(unref(toRaw(value)));
const isFields = (value: unknown): value is Fields => {
    if (typeof value !== 'object' || value === null) return false;
    const prototype = Object.getPrototypeOf(value);
    return prototype === Object.prototype || prototype === null;
};

// A copy that shares nothing with the draft
export function cloneDraft<T>(value: T): T {
    const raw = rawOf(value);
    if (Array.isArray(raw)) return raw.map(cloneDraft) as T;
    if (raw instanceof Date) return new Date(raw) as T;
    if (raw instanceof Map) return new Map([...raw].map(([key, entry]) => [key, cloneDraft(entry)])) as T;
    if (raw instanceof Set) return new Set([...raw].map(cloneDraft)) as T;
    if (isFields(raw)) return Object.fromEntries(Object.entries(raw).map(([key, entry]) => [key, cloneDraft(entry)])) as T;
    return raw as T;
}

// Whether two states are the same; a field that is undefined is as good as missing
export function isSameDraft(first: unknown, second: unknown): boolean {
    const [a, b] = [rawOf(first), rawOf(second)];
    if (Object.is(a, b)) return true;
    if (Array.isArray(a)) return Array.isArray(b) && a.length === b.length && a.every((entry, index) => isSameDraft(entry, b[index]));
    if (a instanceof Date) return b instanceof Date && Object.is(a.getTime(), b.getTime());
    if (a instanceof Map) return b instanceof Map && isSameDraft([...a], [...b]);
    if (a instanceof Set) return b instanceof Set && isSameDraft([...a], [...b]);
    if (!isFields(a) || !isFields(b)) return false;
    return Object.keys(a).every((key) => isSameDraft(a[key], b[key])) && Object.keys(b).every((key) => key in a || b[key] === undefined);
}

// The field that tells the items of both lists apart, if there is one
function idFieldOf(lists: unknown[][]): string | undefined {
    if (!lists.some((list) => list.length)) return undefined;
    return ID_FIELDS.find((field) => lists.every((list) => {
        const ids = list.map((item) => { const raw = rawOf(item); return isFields(raw) ? raw[field] : undefined; });
        return ids.every((id) => typeof id === 'string' || typeof id === 'number') && new Set(ids).size === ids.length;
    }));
}

// What leads from one state to the other
export function diffDraft(from: unknown, to: unknown, path: DraftSegment[] = [], patch: DraftPatch = []): DraftPatch {
    const [a, b] = [rawOf(from), rawOf(to)];
    if (Object.is(a, b)) return patch;

    if (Array.isArray(a) && Array.isArray(b)) {
        const by = idFieldOf([a, b]);
        if (by) {
            const idOf = (item: unknown) => (rawOf(item) as Fields)[by] as string | number;
            const [fromIds, toIds] = [a.map(idOf), b.map(idOf)];
            const [before, after] = [new Map(a.map((item) => [idOf(item), item])), new Set(toIds)];
            if (fromIds.length !== toIds.length || fromIds.some((id, index) => id !== toIds[index])) {
                patch.push({
                    path, by, from: fromIds, to: toIds,
                    removed: a.filter((item) => !after.has(idOf(item))).map(cloneDraft),
                    added: b.filter((item) => !before.has(idOf(item))).map(cloneDraft),
                });
            }
            for (const item of b) if (before.has(idOf(item))) diffDraft(before.get(idOf(item)), item, [...path, { by, id: idOf(item) }], patch);
            return patch;
        }
        if (a.length === b.length) {
            a.forEach((entry, index) => diffDraft(entry, b[index], [...path, index], patch));
            return patch;
        }
        // what is the same at the start and at the end stays
        let start = 0;
        while (start < Math.min(a.length, b.length) && isSameDraft(a[start], b[start])) start++;
        let end = 0;
        while (end < Math.min(a.length, b.length) - start && isSameDraft(a[a.length - 1 - end], b[b.length - 1 - end])) end++;
        patch.push({ path, at: start, removed: a.slice(start, a.length - end).map(cloneDraft), added: b.slice(start, b.length - end).map(cloneDraft) });
        return patch;
    }

    if (isFields(a) && isFields(b)) {
        for (const key of new Set([...Object.keys(a), ...Object.keys(b)])) diffDraft(a[key], b[key], [...path, key], patch);
        return patch;
    }

    if (!isSameDraft(a, b)) patch.push({ path, before: cloneDraft(a), after: cloneDraft(b) });
    return patch;
}

// Where a segment stands in its parent (-1: an item that is not there)
const keyOf = (parent: unknown, segment: DraftSegment): string | number => typeof segment !== 'object' ? segment
    : Array.isArray(parent) ? parent.findIndex((item) => item?.[segment.by] === segment.id) : -1;

// The value at a path, undefined when it is gone
const valueAt = (root: unknown, path: DraftSegment[]): unknown =>
    path.reduce<unknown>((parent, segment) => (parent as Fields | undefined)?.[keyOf(parent, segment)], root);

// Applies a patch in place, forward or back; returns the root, which is another one only when the whole draft was replaced.
// A change whose place is gone (ignored changes may remove it) is left out
export function applyDraftPatch<T>(root: T, patch: DraftPatch, back = false): T {
    for (const op of back ? [...patch].reverse() : patch) {
        if ('removed' in op) {
            const list = valueAt(root, op.path);
            if (!Array.isArray(list)) continue;
            const [out, into] = back ? [op.added, op.removed] : [op.removed, op.added];
            if ('at' in op) {
                list.splice(op.at, out.length, ...into.map(cloneDraft));
                continue;
            }
            const gone = new Set((out as Fields[]).map((item) => item[op.by]));
            const items = new Map<unknown, unknown>((into as Fields[]).map((item) => [item[op.by], cloneDraft(item)]));
            for (const item of list) if (!gone.has(item?.[op.by])) items.set(item?.[op.by], item);
            const order = back ? op.from : op.to;
            const ordered = order.filter((id) => items.has(id)).map((id) => items.get(id));
            // those the patch does not know of stay, at the end
            const known = new Set<unknown>(order);
            list.splice(0, list.length, ...ordered, ...[...items].filter(([id]) => !known.has(id)).map(([, item]) => item));
            continue;
        }
        const value = cloneDraft(back ? op.before : op.after);
        if (!op.path.length) {
            root = value as T;
            continue;
        }
        const parent = valueAt(root, op.path.slice(0, -1)) as Fields | undefined;
        const key = keyOf(parent, op.path.at(-1)!);
        if (typeof parent !== 'object' || parent === null || key === -1) continue;
        if (value === undefined && !Array.isArray(parent)) delete parent[key];
        else parent[key] = value;
    }
    return root;
}

// Where a patch changed the draft, as paths in it now (questions.3.title); an item that is gone stands for its list
export function draftPatchPaths(root: unknown, patch: DraftPatch, back = false): string[] {
    const paths = new Set<string>();
    const add = (path: DraftSegment[]) => {
        const keys: (string | number)[] = [];
        let parent = root;
        for (const segment of path) {
            const key = keyOf(parent, segment);
            if (key === -1) break;
            keys.push(key);
            parent = (parent as Fields | undefined)?.[key];
        }
        paths.add(keys.join('.'));
    };
    for (const op of patch) {
        if (!('removed' in op)) { add(op.path); continue; }
        const into = back ? op.removed : op.added;
        if (!into.length) add(op.path);
        else if ('at' in op) into.forEach((_, index) => add([...op.path, op.at + index]));
        else (into as Fields[]).forEach((item) => add([...op.path, { by: op.by, id: item[op.by] as string | number }]));
    }
    return [...paths];
}

// #region TEXT: dates, maps and sets survive it, unlike plain JSON

    const TYPE = '$draft';

    export const packDraft = (value: unknown): string => JSON.stringify(value, function (this: Fields, key: string, entry: unknown) {
        const own = rawOf(this[key]); // a date is text already in entry
        if (own instanceof Date) return { [TYPE]: 'date', value: own.getTime() };
        if (own instanceof Map) return { [TYPE]: 'map', value: [...own] };
        if (own instanceof Set) return { [TYPE]: 'set', value: [...own] };
        return entry;
    });

    export const unpackDraft = (text: string): unknown => JSON.parse(text, (_, entry) => {
        if (entry?.[TYPE] === 'date') return new Date(entry.value ?? NaN);
        if (entry?.[TYPE] === 'map') return new Map(entry.value);
        if (entry?.[TYPE] === 'set') return new Set(entry.value);
        return entry;
    });

// #endregion
