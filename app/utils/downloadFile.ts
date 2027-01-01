// the types of the usual files; another one is given as type
const FILE_TYPES: Record<string, string> = {
    json: 'application/json', md: 'text/markdown', zip: 'application/zip', csv: 'text/csv', txt: 'text/plain', html: 'text/html', svg: 'image/svg+xml',
};

// Saves a text (or a file's data) as a file on the user's computer; what a file name can not have is replaced
export function downloadFile(content: string | Blob, name: string, extension: string, type = FILE_TYPES[extension] ?? 'application/octet-stream'): void {
    const url = URL.createObjectURL(content instanceof Blob ? content : new Blob([content], { type }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `${name.replace(/[\\/:*?"<>|\s]+/g, '-').replace(/^-+|-+$/g, '') || 'file'}.${extension}`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url));
}
