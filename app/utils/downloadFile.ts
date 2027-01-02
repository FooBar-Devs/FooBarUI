// @version 1.0.0 (downloadFile, see utils/componentVersions.ts)
// Saving files on the user's computer: downloadFile for a text or a file's data, downloadUrl for a file at an address.
// ButtonsDownload shows either of them in a button.

// #region TYPES & LIMITS

    // How far a download has come
    export type DownloadProgress = {
        loaded: number;             // bytes so far
        total: number | null;       // all of them (null: the server did not say)
        ratio: number | null;       // 0 to 1 (null: not known)
    };

    export type DownloadFileOptions = {
        type?: string;              // MIME type of a text (default: by the extension)
    };

    export type DownloadUrlOptions = {
        name?: string;              // file name (default: the one the server gives, else the one in the address)
        headers?: HeadersInit;      // e.g. { Authorization: `Bearer ${token}` }
        credentials?: RequestCredentials;                       // cookies for another domain: 'include'
        signal?: AbortSignal;       // stops the download; nothing is saved or said
        onProgress?: (progress: DownloadProgress) => void;      // after every received piece
        success?: boolean;          // a popup when it is saved (default: true)
        error?: boolean;            // a popup with the reason when it fails (default: true)
    };

    // the types of the usual files; another one is given as type
    const FILE_TYPES: Record<string, string> = {
        json: 'application/json',
        md:   'text/markdown',
        zip:  'application/zip',
        csv:  'text/csv',
        txt:  'text/plain',
        html: 'text/html',
        svg:  'image/svg+xml',
        pdf:  'application/pdf',
        png:  'image/png',
        jpg:  'image/jpeg',
        webp: 'image/webp',
    };

    const REVOKE_DELAY = 60_000;    // ms: a large file is still being read from its address after the click
    const MAX_NAME_BYTES = 200;     // file systems allow 255, and the browser may add " (1)"

    // names Windows keeps for devices, with any extension
    const RESERVED_NAME = /^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i;

    // the end of a name that is an extension: it has a letter, so "version 1.5" has none
    const EXTENSION = /\.([a-z0-9]{0,9}[a-z][a-z0-9]{0,9})$/i;

// #endregion

// #region NAMES

    // The extension in a file name, in lower case ('' when it has none)
    const extensionOf = (name: string): string => EXTENSION.exec(name)?.[1]?.toLowerCase() ?? '';

    // The extension of a MIME type ('' for an unknown one)
    const extensionOfType = (type: string): string => {
        const plain = type.split(';')[0]!.trim().toLowerCase();
        return Object.keys(FILE_TYPES).find((extension) => FILE_TYPES[extension] === plain) ?? '';
    };

    // A name every system can save: spaces and letters with accents stay, what is not allowed becomes a dash. The extension
    // is added unless the name already ends with it
    export function downloadFileName(name: string, extension = ''): string {
        const clean = name
            .normalize('NFC')
            .replace(/[\u200E\u200F\u202A-\u202E\u2066-\u2069]/g, '')   // invisible marks that turn the text around could hide the extension
            .replace(/\s+/g, ' ')
            .replace(/[\\/:*?"<>|\u0000-\u001F\u007F]+/g, '-');
        const ending = extension.replace(/[^a-z0-9.]/gi, '').replace(/^\.+/, '') || (EXTENSION.exec(clean)?.[1] ?? '');
        const hasEnding = !!ending && clean.toLowerCase().endsWith(`.${ending.toLowerCase()}`);

        let base = (hasEnding ? clean.slice(0, -ending.length - 1) : clean).replace(/^[\s-]+|[\s.-]+$/g, '') || 'file';
        if (RESERVED_NAME.test(base)) base = `_${base}`;

        // cut by whole characters, as č takes two bytes and an emoji four
        const encoder = new TextEncoder();
        if (encoder.encode(base).length > MAX_NAME_BYTES) {
            let bytes = 0;
            base = [...base].filter((character) => (bytes += encoder.encode(character).length) <= MAX_NAME_BYTES).join('').trimEnd();
        }
        return ending ? `${base}.${ending}` : base;
    }

    // The name in a Content-Disposition header: filename* (any letters) before filename
    export function fileNameFromHeader(header: string | null): string {
        if (!header) return '';
        const extended = /filename\*\s*=\s*(?:utf-8)'[^']*'([^;]+)/i.exec(header)?.[1];
        if (extended) {
            try {
                return decodeURIComponent(extended.trim().replace(/^"|"$/g, ''));
            } catch {
                // badly written: the plain one is left
            }
        }
        const quoted = /filename\s*=\s*"((?:\\.|[^"\\])*)"/i.exec(header)?.[1]?.replace(/\\(.)/g, '$1');
        return quoted ?? /filename\s*=\s*([^;"]+)/i.exec(header)?.[1]?.trim() ?? '';
    }

    // The last part of an address ('' for data: and blob: ones)
    const fileNameFromUrl = (url: string): string => {
        if (/^(data|blob):/i.test(url)) return '';
        try {
            return decodeURIComponent(new URL(url, window.location.href).pathname.split('/').pop() ?? '');
        } catch {
            return '';
        }
    };

// #endregion

// #region DOWNLOADS

    // Hands a file to the browser, which saves it or asks where
    const save = (blob: Blob, name: string): void => {
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = name;
        link.click();
        setTimeout(() => URL.revokeObjectURL(url), REVOKE_DELAY);
    };

    // Saves a text (or a file's data) as a file on the user's computer: downloadFile(text, 'exam.json'), or with the extension
    // on its own: downloadFile(text, 'exam', 'json'). A string is always the content, never an address (downloadUrl)
    export function downloadFile(content: string | Blob, name: string, options?: DownloadFileOptions): void;
    export function downloadFile(content: string | Blob, name: string, extension: string, type?: string): void;
    export function downloadFile(content: string | Blob, name: string, rest: string | DownloadFileOptions = {}, mime?: string): void {
        const { extension, type } = typeof rest === 'string'
            ? { extension: rest, type: mime }
            : { extension: extensionOf(name) || (content instanceof Blob ? extensionOfType(content.type) : 'txt'), type: rest.type };
        const fullName = downloadFileName(name, extension);
        save(content instanceof Blob ? content : new Blob([content], {
            type: type ?? FILE_TYPES[extensionOf(fullName)] ?? 'application/octet-stream',
        }), fullName);
    }

    // An answer that is not the file, with its status
    class DownloadError extends Error {
        constructor(readonly status: number) {
            super(`The server answered with ${status}`);
            this.name = 'DownloadError';
        }
    }

    // Why a download failed, as a popup's message
    export function downloadErrorMessage(error: unknown): T_Message {
        if (!(error instanceof DownloadError)) {
            // fetch gives a TypeError when there is no answer, also when another domain does not allow reading it
            return getMessage(error instanceof TypeError ? DOWNLOAD_MSGS.NO_ANSWER__ERROR : DOWNLOAD_MSGS.DOWNLOAD__ERROR);
        }
        if (error.status === 401 || error.status === 403) return getMessage(DOWNLOAD_MSGS.NOT_ALLOWED__ERROR);
        if (error.status === 404 || error.status === 410) return getMessage(DOWNLOAD_MSGS.NOT_FOUND__ERROR);
        if (error.status >= 500) return getMessage(DOWNLOAD_MSGS.SERVER__ERROR);
        return getMessage(DOWNLOAD_MSGS.DOWNLOAD__ERROR);
    }

    // Reads an answer piece by piece and says how far it is
    const readBody = async (response: Response, onProgress: (progress: DownloadProgress) => void): Promise<Blob> => {
        const type = response.headers.get('content-type') ?? '';
        if (!response.body) return response.blob();

        // a compressed answer says its compressed size, but the pieces come unpacked
        const size = response.headers.has('content-encoding') ? 0 : Number(response.headers.get('content-length'));
        const chunks: Uint8Array<ArrayBuffer>[] = [];
        let loaded = 0;
        const report = (): void => {
            const total = size > 0 && loaded <= size ? size : null;
            onProgress({ loaded, total, ratio: total ? loaded / total : null });
        };

        report();
        const reader = response.body.getReader();
        for (;;) {
            const { done, value } = await reader.read();
            if (done) break;
            chunks.push(value);
            loaded += value.length;
            report();
        }
        return new Blob(chunks, { type });
    };

    // Fetches a file and saves it: true when it was saved, false when it failed or was stopped. The whole file is in memory
    // until then, so a link is better for very large ones
    export async function downloadUrl(url: string, options: DownloadUrlOptions = {}): Promise<boolean> {
        const { headers, credentials, signal, onProgress, success = true, error: showError = true } = options;
        try {
            const response = await fetch(url, { headers, credentials, signal });
            if (!response.ok) throw new DownloadError(response.status);
            const blob = onProgress ? await readBody(response, onProgress) : await response.blob();
            if (signal?.aborted) return false;

            const given = fileNameFromHeader(response.headers.get('content-disposition')) || fileNameFromUrl(response.url || url);
            const name = options.name || given;
            const fullName = downloadFileName(name, extensionOf(name) || extensionOf(given) || extensionOfType(blob.type));
            save(blob, fullName);
            if (success) pushPopup(getMessage(DOWNLOAD_MSGS.DOWNLOAD__SUCCESS(fullName)));
            return true;
        } catch (error) {
            if (signal?.aborted) return false;
            if (showError) pushPopup(downloadErrorMessage(error), { log: { location: 'downloadUrl()', message: String(error), error } });
            return false;
        }
    }

// #endregion
