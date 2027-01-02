// Layout and sources of ContainersMediaGallery. Pure functions, so they can be tested without the UI.
export type MediaKind = 'image' | 'video' | 'embed';
export type MediaEntry = {
    url: string;
    kind?: MediaKind;       // left out: the gallery's kind
    caption?: string;
    alt?: string;
    thumb?: string;         // a small picture: thumbnails, and blurred while the picture loads
    poster?: string;        // a video's picture before it plays
    width?: number;         // natural size in px: the place is right before the picture has loaded
    height?: number;
};
export type MediaLayout = 'grid' | 'row' | 'stack' | 'carousel' | 'masonry' | 'justified';
export type MediaBox = { width: number; height: number };
export type MediaRatio = 'auto' | '16:9' | '4:3' | '3:2' | '1:1' | '3:4' | '9:16';
export type MediaJustify = 'start' | 'center' | 'end' | 'between' | 'around' | 'evenly';
export type MediaItemsAlign = 'start' | 'center' | 'end' | 'stretch';

const MAX_COLUMNS = 6;
const YOUTUBE_HOSTS = ['youtube.com', 'm.youtube.com', 'music.youtube.com', 'youtube-nocookie.com'];
const JUSTIFY_CLASSES: Record<MediaJustify, string> = {
    start: 'justify-start', center: 'justify-center', end: 'justify-end', between: 'justify-between', around: 'justify-around', evenly: 'justify-evenly',
};
const ITEMS_CLASSES: Record<MediaItemsAlign, string> = { start: 'items-start', center: 'items-center', end: 'items-end', stretch: 'items-stretch' };
const RATIO_CLASSES: Record<MediaRatio, string> = {
    auto: '', '16:9': 'aspect-video', '4:3': 'aspect-[4/3]', '3:2': 'aspect-[3/2]', '1:1': 'aspect-square', '3:4': 'aspect-[3/4]', '9:16': 'aspect-[9/16]',
};

// How many columns fit: at most the set number, each at least minWidth wide (0: always the set number)
export function mediaColumns(width: number, columns: number, gap: number, minWidth: number): number {
    const most = Math.min(MAX_COLUMNS, Math.max(1, Math.trunc(columns) || 1));
    return width && minWidth ? Math.min(most, Math.max(1, Math.floor((width + gap) / (minWidth + gap)))) : most;
}

// How a grid, a row or a stack is laid out: the list's classes and style, and each one's style
export function mediaLayout(options: {
    layout: MediaLayout; count: number; columns: number; gap: number; minWidth: number; wrap: boolean; itemWidth: number; grow: boolean;
    justify: MediaJustify; itemsAlign: MediaItemsAlign;
}): { listClass: string[]; listStyle: Record<string, string>; itemStyle: Record<string, string> } {
    const { layout, count, gap, minWidth, wrap, itemWidth, grow } = options;
    const listStyle = { gap: `${gap}px` };
    const align = ITEMS_CLASSES[options.itemsAlign];
    if (count < 2) return { listClass: ['flex', 'flex-col'], listStyle: {}, itemStyle: {} };
    if (layout === 'grid') {
        // as many as set, fewer when they would be narrower than minWidth (0.1px: rounding never costs a column)
        const columns = mediaColumns(0, options.columns, gap, 0);
        const share = `(100% - ${(columns - 1) * gap}px) / ${columns} - 0.1px`;
        const gridTemplateColumns = `repeat(auto-fill, minmax(min(100%, max(${minWidth}px, ${share})), 1fr))`;
        return { listClass: ['grid'], listStyle: { ...listStyle, gridTemplateColumns }, itemStyle: {} };
    }
    if (layout === 'stack') return { listClass: ['flex', 'flex-col', align], listStyle, itemStyle: {} };
    return {
        listClass: ['flex', wrap ? 'flex-wrap' : 'overflow-x-auto pb-2', JUSTIFY_CLASSES[options.justify], align],
        listStyle,
        itemStyle: { flex: `${grow ? 1 : 0} ${wrap ? 1 : 0} ${itemWidth}px`, ...(wrap ? { maxWidth: '100%' } : {}) },
    };
}

// Masonry: each one goes to the column that is the shortest so far. The heights include captions
export function mediaMasonry(heights: number[], columns: number, gap: number): { places: { column: number; top: number }[]; height: number } {
    const ends = Array.from({ length: Math.max(1, columns) }, () => 0);
    const places = heights.map((height) => {
        const column = ends.indexOf(Math.min(...ends));
        const top = ends[column]!;
        ends[column] = top + height + gap;
        return { column, top };
    });
    return { places, height: Math.max(0, Math.max(...ends) - gap) };
}

// Justified rows: the sizes that fill the width, in rows as near to rowHeight as they can be. The last row is not stretched
export function mediaJustified(ratios: number[], width: number, rowHeight: number, gap: number): MediaBox[] {
    const sizes: MediaBox[] = [];
    let row: number[] = [];
    const heightOf = (list: number[]) => (width - (list.length - 1) * gap) / list.reduce((sum, ratio) => sum + ratio, 0);
    // rounded down, so a row never wraps
    const close = (height: number) => {
        for (const ratio of row) sizes.push({ width: Math.floor(ratio * height * 100) / 100, height: Math.round(height * 100) / 100 });
        row = [];
    };
    for (const ratio of ratios) {
        const before = row.length ? heightOf(row) : Infinity;
        const after = heightOf([...row, ratio]);
        if (after < rowHeight && before - rowHeight < rowHeight - after) close(before);
        row.push(ratio);
        if (heightOf(row) <= rowHeight) close(heightOf(row));
    }
    if (row.length) close(Math.min(rowHeight, heightOf(row)));
    return sizes;
}

// Proportions as a number (width / height); null for auto
export function mediaRatioValue(ratio: MediaRatio): number | null {
    const [width, height] = ratio.split(':').map(Number);
    return width && height ? width / height : null;
}

// The aspect class of a video's box (a player has no proportions of its own: 16:9)
export function mediaRatioClass(ratio: MediaRatio): string {
    return RATIO_CLASSES[ratio] || RATIO_CLASSES['16:9'];
}

// The proportions as ContainersImagePreview takes them ('16/9'; 'auto': the picture's own)
export function mediaAspect(ratio: MediaRatio): string {
    return ratio.replace(':', '/');
}

// An address as its parts; a YouTube or Vimeo one may come without https://. null: not an address
function parseMediaUrl(url: string): URL | null {
    const text = url.trim();
    const full = /^(?:[\w-]+\.)*(?:youtube(?:-nocookie)?\.com|youtu\.be|vimeo\.com)\//i.test(text) ? `https://${text}` : text;
    try { return new URL(full); } catch { return null; }
}

// Where a video starts, in seconds: '90', '90s' or '1h2m3s'
function mediaStartSeconds(text: string | null): number {
    if (!text) return 0;
    if (/^\d+$/.test(text)) return Number(text);
    const [, hours, minutes, seconds] = text.match(/^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?$/) ?? [];
    return Number(hours ?? 0) * 3600 + Number(minutes ?? 0) * 60 + Number(seconds ?? 0);
}

// A video's player: a YouTube or Vimeo address as the player to embed (and whose it is), else the file itself
export function mediaVideoSource(url: string): { embed: string; file: string; provider: string } {
    const file = { embed: '', file: url, provider: '' };
    const parts = parseMediaUrl(url);
    if (!parts || !/^https?:$/.test(parts.protocol)) return file;
    const host = parts.hostname.replace(/^www\./, '');

    if (host === 'youtu.be' || YOUTUBE_HOSTS.includes(host)) {
        const id = host === 'youtu.be' ? parts.pathname.split('/')[1]
            : parts.searchParams.get('v') ?? parts.pathname.match(/^\/(?:embed|shorts|live|v)\/([\w-]+)/)?.[1];
        if (!id || !/^[\w-]{11}$/.test(id)) return file;
        const start = mediaStartSeconds(parts.searchParams.get('t') ?? parts.searchParams.get('start'));
        return { embed: `https://www.youtube-nocookie.com/embed/${id}${start ? `?start=${start}` : ''}`, file: '', provider: 'YouTube' };
    }
    if (host === 'vimeo.com' || host === 'player.vimeo.com') {
        // an unlisted video has a key after its number (or as h)
        const [, id, key] = parts.pathname.match(/\/(\d+)(?:\/([\da-f]+))?\/?$/) ?? [];
        const hash = key ?? parts.searchParams.get('h');
        if (!id) return file;
        return { embed: `https://player.vimeo.com/video/${id}${hash ? `?h=${encodeURIComponent(hash)}` : ''}`, file: '', provider: 'Vimeo' };
    }
    return file;
}

// The same player, playing as soon as it has loaded (after a click on the video's picture)
export function mediaAutoplayUrl(embed: string): string {
    return `${embed}${embed.includes('?') ? '&' : '?'}autoplay=1`;
}

// Whether an embedded page may come from this address: https, one of the hosts or its subdomain, and never the app
// itself (a page of the same origin could remove its own sandbox)
export function mediaEmbedAllowed(url: string, hosts: string[]): boolean {
    const parts = parseMediaUrl(url);
    if (!parts || parts.protocol !== 'https:') return false;
    if (typeof window !== 'undefined' && parts.origin === window.location.origin) return false;
    return hosts.some((host) => parts.hostname === host || parts.hostname.endsWith(`.${host}`));
}

// How large a 16:9 player sits in a box of this size: contained in it (a player can not size itself)
export function mediaContainPlayer(box: MediaBox): MediaBox {
    if (!box.width || !box.height) return box;
    const ratio = 16 / 9;
    return box.width / box.height > ratio ? { width: box.height * ratio, height: box.height } : { width: box.width, height: box.width / ratio };
}
