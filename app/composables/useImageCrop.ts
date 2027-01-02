// Crops an image from code: const result = await cropImage(file, { width: 16, height: 9 }). The dialog is mounted once in
// app.vue; several calls wait for each other.

// A call of cropImage() that waits for its answer
export type ImageCropRequest = {
    id: number;                                             // key of the dialog: each call gets a new one
    image: string | Blob;
    options: ImageCropOptions;
    resolve: (result: ImageCropResult | null) => void;
};

const queue: ImageCropRequest[] = [];                       // the calls after the current one
const current = shallowRef<ImageCropRequest | null>(null);  // the one whose dialog is open
let nextId = 1;

// the image that is cropped now (answer it with answerImageCrop)
export const activeImageCrop = shallowReadonly(current);

// Opens the crop dialog for an image (an address, a data URL or a file): the cropped one, null when cancelled
export function cropImage(image: string | Blob, options: ImageCropOptions = {}): Promise<ImageCropResult | null> {
    return new Promise((resolve) => {
        queue.push({ id: nextId++, image, options, resolve });
        if (!current.value) current.value = queue.shift()!;
    });
}

// AppImageCropDialog in app.vue: confirmed with a result, or cancelled (null)
export function answerImageCrop(result: ImageCropResult | null): void {
    const request = current.value;
    if (!request) return;
    current.value = queue.shift() ?? null;
    request.resolve(result);
}
