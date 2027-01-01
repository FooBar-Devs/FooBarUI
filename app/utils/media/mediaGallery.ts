// Layout of ContainersMediaGallery. Pure functions, so they can be tested without the UI.
export type MediaEntry = { url: string; caption?: string; alt?: string };   // a picture or a video
export type MediaLayout = 'grid' | 'row' | 'stack' | 'carousel';
export type MediaRatio = 'auto' | '16:9' | '4:3' | '3:2' | '1:1' | '3:4' | '9:16';
export type MediaJustify = 'start' | 'center' | 'end' | 'between' | 'around' | 'evenly';
export type MediaItemsAlign = 'start' | 'center' | 'end' | 'stretch';

const COLUMN_CLASSES = ['grid-cols-1', 'grid-cols-2', 'grid-cols-3', 'grid-cols-4', 'grid-cols-5', 'grid-cols-6'];
const JUSTIFY_CLASSES: Record<MediaJustify, string> = {
    start: 'justify-start', center: 'justify-center', end: 'justify-end', between: 'justify-between', around: 'justify-around', evenly: 'justify-evenly',
};
const ITEMS_CLASSES: Record<MediaItemsAlign, string> = { start: 'items-start', center: 'items-center', end: 'items-end', stretch: 'items-stretch' };
const RATIO_CLASSES: Record<MediaRatio, string> = {
    auto: '', '16:9': 'aspect-video', '4:3': 'aspect-[4/3]', '3:2': 'aspect-[3/2]', '1:1': 'aspect-square', '3:4': 'aspect-[3/4]', '9:16': 'aspect-[9/16]',
};

// How several pictures or videos are laid out: the list's classes and style, and each one's style
export function mediaLayout(options: {
    layout: MediaLayout; count: number; columns: number; gap: number; wrap: boolean; itemWidth: number; grow: boolean;
    justify: MediaJustify; itemsAlign: MediaItemsAlign;
}): { listClass: string[]; listStyle: Record<string, string>; itemStyle: Record<string, string> } {
    const { layout, count, wrap, itemWidth, grow } = options;
    const listStyle = { gap: `${options.gap}px` };
    const align = ITEMS_CLASSES[options.itemsAlign];
    if (count < 2 || layout === 'carousel') return { listClass: ['flex', 'flex-col'], listStyle: {}, itemStyle: {} };
    if (layout === 'grid') return { listClass: ['grid', COLUMN_CLASSES[Math.min(6, Math.max(1, options.columns)) - 1]!], listStyle, itemStyle: {} };
    if (layout === 'stack') return { listClass: ['flex', 'flex-col', align], listStyle, itemStyle: {} };
    return {
        listClass: ['flex', wrap ? 'flex-wrap' : 'overflow-x-auto pb-2', JUSTIFY_CLASSES[options.justify], align],
        listStyle,
        itemStyle: { flex: `${grow ? 1 : 0} ${wrap ? 1 : 0} ${itemWidth}px`, ...(wrap ? { maxWidth: '100%' } : {}) },
    };
}

// The aspect class of a video's box (a player has no proportions of its own: 16:9)
export function mediaRatioClass(ratio: MediaRatio): string {
    return RATIO_CLASSES[ratio] || RATIO_CLASSES['16:9'];
}

// The proportions as ContainersImagePreview takes them ('16/9'; 'auto': the picture's own)
export function mediaAspect(ratio: MediaRatio): string {
    return ratio.replace(':', '/');
}

// A video's player: a YouTube or Vimeo address as the player to embed, else the file itself
export function mediaVideoSource(url: string): { embed: string; file: string } {
    const youtube = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/)([\w-]{11})/);
    if (youtube) return { embed: `https://www.youtube-nocookie.com/embed/${youtube[1]}`, file: '' };
    const vimeo = url.match(/vimeo\.com\/(\d+)/);
    return vimeo ? { embed: `https://player.vimeo.com/video/${vimeo[1]}`, file: '' } : { embed: '', file: url };
}

// How large a 16:9 player sits in a box of this size: contained in it (a player can not size itself)
export function mediaContainPlayer(box: { width: number; height: number }): { width: number; height: number } {
    if (!box.width || !box.height) return box;
    const ratio = 16 / 9;
    return box.width / box.height > ratio ? { width: box.height * ratio, height: box.height } : { width: box.width, height: box.width / ratio };
}
