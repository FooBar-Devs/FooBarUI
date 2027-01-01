// Cropping an image (AppImageCropDialog): the part chosen on the whole image, drawn onto a canvas.
export type ImageCrop = {
    zoom: number;                       // 1: the largest part that fits, up to CROP_MAX_ZOOM
    panX: number;                       // place of the part on the turned image, -1 (left) to 1 (right)
    panY: number;                       // -1 (top) to 1 (bottom)
    rotation: 0 | 90 | 180 | 270;
};
export type ImageCropOutput = {
    maxWidth?: number;                  // the largest result in pixels (never larger than the part itself)
    maxHeight?: number;
    maxLength?: number;                 // the longest data URL: quality, then size go down until it fits
};

export const CROP_MAX_ZOOM = 4;
const QUALITIES = [0.86, 0.72, 0.58, 0.44];
const SIZES = [1, 0.75, 0.5625, 0.421875];

const clamp = (value: number, min: number, max: number) => Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : min;

// A saved crop with every value within its limits; the whole middle when there is none
export function cropOf(crop?: Partial<ImageCrop> | null): ImageCrop {
    const rotation = crop?.rotation;
    return {
        zoom: clamp(crop?.zoom ?? 1, 1, CROP_MAX_ZOOM),
        panX: clamp(crop?.panX ?? 0, -1, 1),
        panY: clamp(crop?.panY ?? 0, -1, 1),
        rotation: rotation === 90 || rotation === 180 || rotation === 270 ? rotation : 0,
    };
}

// The image's size after turning
export function cropTurnedSize(width: number, height: number, rotation: number): { width: number; height: number } {
    return rotation % 180 ? { width: height, height: width } : { width, height };
}

// The chosen part on a turned image of this size: its size and how far its centre is from the image's centre
export function cropSelection(size: { width: number; height: number }, ratio: number, crop: ImageCrop):
    { width: number; height: number; offsetX: number; offsetY: number; maxX: number; maxY: number } {
    const width = Math.min(size.width, size.height * ratio) / crop.zoom;
    const height = width / ratio;
    const maxX = Math.max(0, (size.width - width) / 2);
    const maxY = Math.max(0, (size.height - height) / 2);
    return { width, height, maxX, maxY, offsetX: crop.panX * maxX, offsetY: crop.panY * maxY };
}

// Draws the chosen part as a WebP data URL (PNG where the browser can't write WebP). Throws when the image's server does
// not allow reading it, or when it can't get under maxLength
export function renderImageCrop(image: HTMLImageElement, ratio: number, crop: ImageCrop, output: ImageCropOutput = {}): string {
    const { maxWidth = 1600, maxHeight = 1600, maxLength = Infinity } = output;
    const part = cropSelection(cropTurnedSize(image.naturalWidth, image.naturalHeight, crop.rotation), ratio, crop);
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d');
    if (!context) throw new Error('No canvas');

    const scale = Math.min(1, maxWidth / part.width, maxHeight / part.height);
    for (const size of SIZES) {
        canvas.width = Math.max(1, Math.round(part.width * scale * size));
        canvas.height = Math.max(1, Math.round(part.height * scale * size));
        // the part's centre in the middle of the canvas, the image turned around its own centre
        context.setTransform(canvas.width / part.width, 0, 0, canvas.height / part.height, canvas.width / 2, canvas.height / 2);
        context.translate(-part.offsetX, -part.offsetY);
        context.rotate(crop.rotation * Math.PI / 180);
        context.imageSmoothingQuality = 'high';
        context.drawImage(image, -image.naturalWidth / 2, -image.naturalHeight / 2);
        for (const quality of QUALITIES) {
            const result = canvas.toDataURL('image/webp', quality);
            if (result.length <= maxLength) return result;
        }
    }
    throw new Error('The crop is too large');
}
