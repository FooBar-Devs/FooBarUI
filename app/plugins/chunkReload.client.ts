// Auto-recover from stale chunk references after a redeploy.
// When the user has the old app loaded in memory but the server has
// generated new chunk hashes, dynamic imports 404. Reload the page
// once so the browser pulls the fresh build.
export default defineNuxtPlugin((nuxtApp) => {
    const reload = () => {
        if (!navigator.onLine) return; // a reload would end on the browser's error page
        if (sessionStorage.getItem('chunk-reload-once') === '1') return;
        sessionStorage.setItem('chunk-reload-once', '1');
        window.location.reload();
    };

    nuxtApp.hook('app:chunkError', reload);

    nuxtApp.hook('vue:error', (err) => {
        const msg = err instanceof Error ? err.message : String(err);
        if (msg.includes('Failed to fetch dynamically imported module')
            || msg.includes('Importing a module script failed')) {
            reload();
        }
    });

    // Clear the guard on a successful full load so future stale-chunk
    // events still trigger a reload.
    window.addEventListener('load', () => {
        setTimeout(() => sessionStorage.removeItem('chunk-reload-once'), 5000);
    });
});
