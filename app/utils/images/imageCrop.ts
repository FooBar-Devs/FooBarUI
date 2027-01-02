// Cropping an image (ContainersImageCrop, AppImageCropDialog, cropImage): the geometry of the chosen part and the file made
// from it. Sizes are in pixels of the image; the geometry functions are pure, so they can be tested without the UI.
//
// The image is mirrored (flip), turned by quarters (rotation), then straightened (angle). The frame always stays upright
// and inside the image; its place (panX, panY) is measured along the sides of the turned image.

// #region TYPES & LIMITS

    // The chosen part of an image, as it is saved
    export type ImageCrop = {
        zoom: number;                   // 1: the largest part that fits
        panX: number;                   // place of the part on the turned image, -1 (left) to 1 (right)
        panY: number;                   // -1 (top) to 1 (bottom)
        rotation: 0 | 90 | 180 | 270;   // turning by quarters, clockwise
        angle?: number;                 // straightening in degrees, -CROP_MAX_ANGLE to CROP_MAX_ANGLE (left out: 0)
        flip?: boolean;                 // mirrored left to right before the turning (left out: false)
        ratio?: number;                 // width / height, when they were chosen in the editor
    };

    // The types a browser can write
    export type ImageCropType = 'image/webp' | 'image/jpeg' | 'image/png';

    // What the result should be like
    export type ImageCropOutput = {
        maxWidth?: number;              // the largest result in pixels (never larger than the part itself)
        maxHeight?: number;
        maxLength?: number;             // the longest data URL in characters
        maxBytes?: number;              // the largest file; quality, then size go down until it fits
        type?: ImageCropType;           // WebP when left out (JPEG, or PNG with transparency, where the browser can't write it)
        name?: string;                  // the file's name; the extension follows the type
        transparentCorners?: boolean;   // a round crop: the corners are cut off (left out: the whole rectangle)
    };

    // The cropped image
    export type ImageCropResult = {
        image: string;                  // data URL
        file: File;
        crop: ImageCrop;                // to open the editor again where it was
        width: number;                  // size of the result in pixels
        height: number;
    };

    // The options of cropImage() and of the crop prop of InputsFile: the props of AppImageCropDialog
    export type ImageCropOptions = {
        width?: number;
        height?: number;
        ratios?: string[];
        round?: boolean;
        maxZoom?: number;
        crop?: Partial<ImageCrop> | null;
        output?: ImageCropOutput;
        minWidth?: number;
        minHeight?: number;
        title?: string;
    };

    export type CropSize = { width: number; height: number };

    // A frame on the turned image: its size and how far its centre is from the image's centre, on the screen's axes
    export type CropFrame = CropSize & { x: number; y: number };

    export const CROP_MAX_ZOOM = 4;
    export const CROP_MAX_ANGLE = 45;       // degrees, to either side
    const MAX_RATIO = 20;                   // the thinnest free frame
    const DEFAULT_MAX_SIDE = 1600;          // px, when output has no maxWidth or maxHeight
    const BEST_QUALITY = 0.86;              // tried first
    const WORST_QUALITY = 0.44;             // below it the image gets smaller instead
    const MAX_SHRINKS = 6;                  // how many times it may get smaller before giving up
    const EXTENSIONS: Record<string, string> = { 'image/webp': 'webp', 'image/jpeg': 'jpg', 'image/png': 'png' };

// #endregion

// A number within its limits (the lowest one when it is not a number)
const clamp = (value: number, min: number, max: number) => Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : min;

// Degrees as radians
const radians = (degrees: number) => degrees * Math.PI / 180;

// #region GEOMETRY

    // A saved crop with every value within its limits; the whole middle when there is none. What is not used is left out
    export function cropOf(crop?: Partial<ImageCrop> | null, maxZoom = CROP_MAX_ZOOM): ImageCrop {
        const rotation = crop?.rotation;
        const angle = clamp(crop?.angle ?? 0, -CROP_MAX_ANGLE, CROP_MAX_ANGLE);
        return {
            zoom: clamp(crop?.zoom ?? 1, 1, maxZoom),
            panX: clamp(crop?.panX ?? 0, -1, 1),
            panY: clamp(crop?.panY ?? 0, -1, 1),
            rotation: rotation === 90 || rotation === 180 || rotation === 270 ? rotation : 0,
            ...(angle ? { angle } : {}),
            ...(crop?.flip ? { flip: true } : {}),
            ...(crop?.ratio ? { ratio: clamp(crop.ratio, 1 / MAX_RATIO, MAX_RATIO) } : {}),
        };
    }

    // '16:9' as a number; null: free (or not proportions)
    export function cropRatioOf(ratio: string): number | null {
        const [width, height] = ratio.split(':').map(Number);
        return width && height && width > 0 && height > 0 ? width / height : null;
    }

    // The image's size after turning by quarters
    export function cropTurnedSize(width: number, height: number, rotation: number): CropSize {
        return rotation % 180 ? { width: height, height: width } : { width, height };
    }

    // The largest upright frame of these proportions inside the straightened image
    function largestWidth(size: CropSize, ratio: number, angle: number): number {
        const cos = Math.cos(radians(angle)), sin = Math.abs(Math.sin(radians(angle)));
        return Math.min(size.width / (cos + sin / ratio), size.height / (sin + cos / ratio));
    }

    // How far the centre of a frame may be from the image's centre, along the sides of the image
    function panLimits(size: CropSize, frame: CropSize, angle: number): { maxX: number; maxY: number } {
        const cos = Math.cos(radians(angle)), sin = Math.abs(Math.sin(radians(angle)));
        return {
            maxX: Math.max(0, (size.width - frame.width * cos - frame.height * sin) / 2),
            maxY: Math.max(0, (size.height - frame.width * sin - frame.height * cos) / 2),
        };
    }

    // A point on the screen's axes as it lies along the sides of the straightened image
    function alongImage(x: number, y: number, angle: number): { x: number; y: number } {
        const cos = Math.cos(radians(angle)), sin = Math.sin(radians(angle));
        return { x: x * cos + y * sin, y: y * cos - x * sin };
    }

    // The frame of a crop on a turned image of this size
    export function cropFrame(size: CropSize, ratio: number, crop: ImageCrop): CropFrame {
        const angle = crop.angle ?? 0;
        const width = largestWidth(size, ratio, angle) / crop.zoom;
        const frame = { width, height: width / ratio };
        const { maxX, maxY } = panLimits(size, frame, angle);
        const center = alongImage(crop.panX * maxX, crop.panY * maxY, -angle);
        return { ...frame, ...center };
    }

    // The other way round: the crop that gives this frame, or the nearest one inside the image
    export function cropOfFrame(size: CropSize, frame: CropFrame, crop: ImageCrop, maxZoom = CROP_MAX_ZOOM): ImageCrop {
        const angle = crop.angle ?? 0;
        const ratio = frame.width / frame.height;
        const largest = largestWidth(size, ratio, angle);
        const zoom = clamp(largest / frame.width, 1, maxZoom);
        const { maxX, maxY } = panLimits(size, { width: largest / zoom, height: largest / zoom / ratio }, angle);
        const center = alongImage(frame.x, frame.y, angle);
        // below a thousandth of a pixel there is nowhere to go
        const pan = (value: number, max: number) => max > 0.001 ? clamp(value / max, -1, 1) : 0;
        return { ...crop, zoom, panX: pan(center.x, maxX), panY: pan(center.y, maxY), ...(crop.ratio ? { ratio } : {}) };
    }

    // How far a frame can go on the way to another one before a corner leaves the image
    function travel(size: CropSize, from: CropFrame, to: CropFrame, angle: number): CropFrame {
        let share = 1;
        for (const sideX of [-0.5, 0.5]) for (const sideY of [-0.5, 0.5]) {
            const start = alongImage(from.x + sideX * from.width, from.y + sideY * from.height, angle);
            const end = alongImage(to.x + sideX * to.width, to.y + sideY * to.height, angle);
            for (const [a, b, limit] of [[start.x, end.x, size.width / 2], [start.y, end.y, size.height / 2]] as const) {
                const edge = Math.sign(b) * limit;
                if (Math.abs(b) > limit && b !== a) share = Math.min(share, Math.max(0, (edge - a) / (b - a)));
            }
        }
        const between = (a: number, b: number) => a + (b - a) * share;
        return {
            x: between(from.x, to.x),
            y: between(from.y, to.y),
            width: between(from.width, to.width),
            height: between(from.height, to.height),
        };
    }

    // Moves a side (sideX or sideY 0) or a corner of the frame by this much; the opposite one stays. Free: width and height
    // change each on their own, otherwise the proportions stay
    export function cropResize(
        size: CropSize,
        frame: CropFrame,
        side: { x: -1 | 0 | 1; y: -1 | 0 | 1 },
        by: { x: number; y: number },
        options: { angle?: number; free?: boolean; maxZoom?: number } = {},
    ): CropFrame {
        const { angle = 0, free = false, maxZoom = CROP_MAX_ZOOM } = options;
        const ratio = frame.width / frame.height;
        // the frame with this size, the opposite side or corner where it was
        const sized = (from: CropFrame, width: number, height: number): CropFrame => ({
            width,
            height,
            x: from.x + side.x * (width - from.width) / 2,
            y: from.y + side.y * (height - from.height) / 2,
        });

        // the pointer's larger change decides, and the other side follows
        if (!free) {
            const byWidth = side.x ? frame.width + side.x * by.x : 0;
            const byHeight = side.y ? (frame.height + side.y * by.y) * ratio : 0;
            const width = Math.max(byWidth, byHeight, largestWidth(size, ratio, angle) / maxZoom);
            return travel(size, frame, sized(frame, width, width / ratio), angle);
        }

        // free: first the width, then the height
        let result = frame;
        if (side.x) {
            const width = Math.max(frame.width + side.x * by.x, size.width / maxZoom, result.height / MAX_RATIO);
            result = travel(size, result, sized(result, width, result.height), angle);
        }
        if (side.y) {
            const height = Math.max(frame.height + side.y * by.y, size.height / maxZoom, result.width / MAX_RATIO);
            result = travel(size, result, sized(result, result.width, height), angle);
        }
        return result;
    }

    // Turns by a quarter; the frame stays on the same part as far as its proportions allow
    export function cropTurned(crop: ImageCrop, clockwise = true): ImageCrop {
        const rotation = (crop.rotation + (clockwise ? 90 : 270)) % 360 as ImageCrop['rotation'];
        return clockwise
            ? { ...crop, rotation, panX: -crop.panY, panY: crop.panX }
            : { ...crop, rotation, panX: crop.panY, panY: -crop.panX };
    }

    // Mirrors what is shown, left to right or top to bottom; the frame stays on the same part
    export function cropFlipped(crop: ImageCrop, vertical = false): ImageCrop {
        const rotation = ((vertical ? 180 : 360) - crop.rotation + 360) % 360 as ImageCrop['rotation'];
        const pan = vertical ? { panY: -crop.panY } : { panX: -crop.panX };
        return cropOf({ ...crop, ...pan, rotation, angle: -(crop.angle ?? 0), flip: !crop.flip }, Infinity);
    }

// #endregion

// #region RESULT

    // A size in whole pixels, this many times as large
    function scaled(size: CropSize, scale: number): CropSize {
        return {
            width: Math.max(1, Math.round(size.width * scale)),
            height: Math.max(1, Math.round(size.height * scale)),
        };
    }

    // The size of the result in pixels: the part itself, smaller when it is over the limits
    export function cropOutputSize(part: CropSize, output: ImageCropOutput = {}): CropSize {
        const { maxWidth = DEFAULT_MAX_SIDE, maxHeight = DEFAULT_MAX_SIDE } = output;
        return scaled(part, Math.min(1, maxWidth / part.width, maxHeight / part.height));
    }

    // The most bytes the file may have, from both limits (a data URL has 4 characters for every 3 bytes)
    export function cropByteLimit({ maxBytes = Infinity, maxLength = Infinity }: ImageCropOutput): number {
        const prefix = 'data:image/webp;base64,'.length;
        return Math.min(maxBytes, Math.floor((maxLength - prefix) / 4) * 3);
    }

    // Draws the chosen part onto a canvas of this size
    function drawPart(
        image: HTMLImageElement,
        part: CropFrame,
        crop: ImageCrop,
        size: CropSize,
        output: ImageCropOutput,
        background: boolean,
    ): HTMLCanvasElement {
        const canvas = document.createElement('canvas');
        canvas.width = size.width;
        canvas.height = size.height;
        const context = canvas.getContext('2d');
        if (!context) throw new Error('No canvas');

        if (background) {
            // JPEG has no transparency: white instead of black
            context.fillStyle = 'white';
            context.fillRect(0, 0, size.width, size.height);
        }
        if (output.transparentCorners) {
            context.ellipse(size.width / 2, size.height / 2, size.width / 2, size.height / 2, 0, 0, Math.PI * 2);
            context.clip();
        }

        // the part's centre in the middle of the canvas, the image turned around its own centre
        context.setTransform(size.width / part.width, 0, 0, size.height / part.height, size.width / 2, size.height / 2);
        context.translate(-part.x, -part.y);
        context.rotate(radians(crop.rotation + (crop.angle ?? 0)));
        if (crop.flip) context.scale(-1, 1);
        context.imageSmoothingQuality = 'high';
        context.drawImage(image, -image.naturalWidth / 2, -image.naturalHeight / 2, image.naturalWidth, image.naturalHeight);
        return canvas;
    }

    // Whether any of the part can be seen through, looked up on a small copy
    function isTransparent(canvas: HTMLCanvasElement): boolean {
        const small = document.createElement('canvas');
        small.width = small.height = 64;
        const context = small.getContext('2d', { willReadFrequently: true });
        if (!context) return false;
        context.drawImage(canvas, 0, 0, small.width, small.height);
        const { data } = context.getImageData(0, 0, small.width, small.height);
        // the edge of a scaled picture may be a little transparent
        for (let at = 3; at < data.length; at += 4) if (data[at]! < 250) return true;
        return false;
    }

    // The canvas as a file; the browser encodes it outside the main thread
    function encode(canvas: HTMLCanvasElement, type: ImageCropType, quality: number): Promise<Blob> {
        return new Promise((resolve, reject) => {
            canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error('Encoding failed')), type, quality);
        });
    }

    // A file as a data URL
    function toDataUrl(blob: Blob): Promise<string> {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result as string);
            reader.onerror = () => reject(reader.error);
            reader.readAsDataURL(blob);
        });
    }

    // The best quality that fits into this many bytes; not even the worst does: that one, to see how much it is over
    async function encodeWithin(canvas: HTMLCanvasElement, type: ImageCropType, limit: number): Promise<{ blob: Blob; fits: boolean }> {
        const best = await encode(canvas, type, BEST_QUALITY);
        if (best.size <= limit || type === 'image/png') return { blob: best, fits: best.size <= limit };
        // not written by this browser (a PNG came back): trying other qualities changes nothing
        if (best.type !== type) return { blob: best, fits: false };
        let result = await encode(canvas, type, WORST_QUALITY);
        if (result.size > limit) return { blob: result, fits: false };

        // somewhere between the two: three halvings come close enough
        let low = WORST_QUALITY, high = BEST_QUALITY;
        for (let round = 0; round < 3; round++) {
            const quality = (low + high) / 2;
            const blob = await encode(canvas, type, quality);
            if (blob.size <= limit) {
                result = blob;
                low = quality;
            }
            else high = quality;
        }
        return { blob: result, fits: true };
    }

    // The chosen part as a file and a data URL. Rejects when the image's server does not allow reading it, or when it can't
    // get under the limits
    export async function renderImageCrop(
        image: HTMLImageElement,
        ratio: number,
        crop: ImageCrop,
        output: ImageCropOutput = {},
    ): Promise<ImageCropResult> {
        const part = cropFrame(cropTurnedSize(image.naturalWidth, image.naturalHeight, crop.rotation), ratio, crop);
        const limit = cropByteLimit(output);
        let size = cropOutputSize(part, output);
        let type = output.type ?? 'image/webp';

        for (let shrink = 0; shrink <= MAX_SHRINKS; shrink++) {
            let canvas = drawPart(image, part, crop, size, output, type === 'image/jpeg');
            let { blob, fits } = await encodeWithin(canvas, type, limit);
            if (blob.type !== type) {
                // the browser can't write this type and gave a PNG
                type = isTransparent(canvas) ? 'image/png' : 'image/jpeg';
                canvas = drawPart(image, part, crop, size, output, type === 'image/jpeg');
                ({ blob, fits } = await encodeWithin(canvas, type, limit));
            }
            if (fits) {
                const name = `${(output.name ?? '').replace(/\.[^.]+$/, '') || 'image'}.${EXTENSIONS[blob.type] ?? 'png'}`;
                return {
                    image: await toDataUrl(blob),
                    file: new File([blob], name, { type: blob.type }),
                    crop: { ...crop },
                    width: canvas.width,
                    height: canvas.height,
                };
            }
            // too large: the bytes follow the area
            const scale = Math.min(0.9, Math.sqrt(Math.max(0, limit) / blob.size) * 0.95);
            size = scaled(size, scale);
        }
        throw Object.assign(new Error('The crop is too large'), { name: 'CropTooLarge' });
    }

    // Whether a file can be cropped: a picture, but not a drawing (SVG) or an animation (GIF), which would be lost
    export function isCroppable(file: File): boolean {
        return file.type.startsWith('image/') && !['image/svg+xml', 'image/gif'].includes(file.type);
    }

// #endregion
