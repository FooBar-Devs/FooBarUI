// InputsChipPicker: the things that can be chosen, and pure functions for searching, adding and reordering them (so they
// can be tested without the UI).

export type ChipId = string | number;
// the colours of TextMark, which draws the chips
export type ChipColor = 'primary' | 'secondary' | 'confirm' | 'warning' | 'error' | 'neutral';

// One thing: an option in the list, and a chip once it is chosen
export type ChipOption = {
    id: ChipId;
    label: string;
    icon?: string;          // instead of the picker's icon
    color?: ChipColor;      // instead of the picker's color
    description?: string;   // under the label in the list
    group?: string;         // heading in the list; options of one group stand together
    to?: string | Record<string, unknown>; // the chip links there
    missing?: boolean;      // it no longer exists: its chip is marked
    disabled?: boolean;     // listed, but can't be added
};

// what separates several things in a pasted text
const CHIP_SEPARATORS = /[,;\n\t]+/;

// The options in which every word of the text is found (in the label, description or group; case and accents don't matter)
export function chipMatches(options: ChipOption[], text: string): ChipOption[] {
    const words = normalizeSearch(text).split(/\s+/).filter(Boolean);
    if (!words.length) return options;
    return options.filter((option) => {
        const searched = normalizeSearch(`${option.label} ${option.description ?? ''} ${option.group ?? ''}`);
        return words.every((word) => searched.includes(word));
    });
}

// Options of one group next to each other, groups in the order they first appear; the ones without a group come first
export function chipGroups(options: ChipOption[]): ChipOption[] {
    const groups = new Map<string, ChipOption[]>([['', []]]);
    for (const option of options) {
        const group = option.group ?? '';
        if (!groups.has(group)) groups.set(group, []);
        groups.get(group)!.push(option);
    }
    return [...groups.values()].flat();
}

// The option called exactly like the text (case does not matter, accents do: "sest" is not "šest")
export function chipNamed(options: ChipOption[], text: string): ChipOption | undefined {
    const name = text.trim().toLocaleLowerCase();
    return options.find((option) => option.label.trim().toLocaleLowerCase() === name);
}

// The names in a pasted text, without empty ones and repeats
export function chipSplit(text: string): string[] {
    return [...new Map(text.split(CHIP_SEPARATORS).map((name) => name.trim()).filter(Boolean).map((name) => [name.toLocaleLowerCase(), name])).values()];
}

// Moves an item so that it stands before the one now at index before (the length: to the end)
export function chipMove<T>(items: T[], from: number, before: number): T[] {
    const moved = [...items];
    const [item] = moved.splice(from, 1);
    if (item === undefined) return items;
    moved.splice(before > from ? before - 1 : before, 0, item);
    return moved;
}

// Before which chip one dropped at x, y lands: in the row nearest to y, before the first chip whose middle is right of x
export function chipDropIndex(boxes: { left: number; right: number; top: number; bottom: number }[], x: number, y: number): number {
    if (!boxes.length) return 0;
    const middle = (box: { top: number; bottom: number }) => (box.top + box.bottom) / 2;
    const nearest = boxes.reduce((best, box) => Math.abs(middle(box) - y) < Math.abs(middle(best) - y) ? box : best);
    const row = boxes.map((box, index) => ({ box, index })).filter(({ box }) => Math.abs(middle(box) - middle(nearest)) < (nearest.bottom - nearest.top) / 2);
    return row.find(({ box }) => x < (box.left + box.right) / 2)?.index ?? row.at(-1)!.index + 1;
}
