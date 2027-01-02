// A file that comes slowly, for the examples of downloadUrl and ButtonsDownload. ?unsized: the size is not said;
// ?status=403: refused; ?size: bytes (at most 2 MB)
export default defineEventHandler((event) => {
    const { unsized, status, size } = getQuery(event);
    if (status) throw createError({ statusCode: Number(status) || 500 });

    const PIECES = 20;
    const bytes = Math.min(2_000_000, Math.max(PIECES, Number(size) || 400_000));
    const piece = new Uint8Array(Math.ceil(bytes / PIECES)).fill(46);

    setResponseHeader(event, 'Content-Type', 'text/plain');
    setResponseHeader(event, 'Content-Disposition', `attachment; filename="izvjestaj.txt"; filename*=UTF-8''${encodeURIComponent('Završni izvještaj.txt')}`);
    if (unsized === undefined) setResponseHeader(event, 'Content-Length', piece.length * PIECES);

    let sent = 0;
    return sendStream(event, new ReadableStream({
        async pull(controller) {
            await new Promise((resolve) => setTimeout(resolve, 120));
            controller.enqueue(piece);
            if (++sent === PIECES) controller.close();
        },
    }));
});
