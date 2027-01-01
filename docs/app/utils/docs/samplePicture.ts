// A drawn picture (hills under a sky) as a data URL, for examples that need images without loading any
export function docsSamplePicture(hue: number, label = '', width = 960, height = 600): string {
    const color = (shift: number, light: number) => `hsl(${(hue + shift) % 360} 60% ${light}%)`;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 960 600" preserveAspectRatio="xMidYMid slice">`
        + `<rect width="960" height="600" fill="${color(0, 78)}"/><circle cx="700" cy="170" r="70" fill="${color(40, 90)}"/>`
        + `<path d="M0 420 Q240 240 480 400 T960 340 V600 H0Z" fill="${color(20, 55)}"/><path d="M0 500 Q300 380 560 490 T960 450 V600 H0Z" fill="${color(30, 35)}"/>`
        + `<text x="48" y="110" font-size="72" font-family="sans-serif" font-weight="700" fill="${color(20, 25)}">${label}</text></svg>`;
    return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}
