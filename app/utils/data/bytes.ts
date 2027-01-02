const UNITS = ['B', 'KB', 'MB', 'GB'];

// A byte count for people (1.2 MB), in the current language
export function formatBytes(bytes: number): string {
    let size = bytes;
    let unit = 0;
    while (size >= 1024 && unit < UNITS.length - 1) {
        size /= 1024;
        unit++;
    }
    const value = new Intl.NumberFormat(appLocale(), { maximumFractionDigits: unit && size < 10 ? 1 : 0 }).format(size);
    return `${value} ${UNITS[unit]}`;
}
