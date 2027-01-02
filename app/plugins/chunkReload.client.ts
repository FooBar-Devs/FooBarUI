// Keeps an open tab working after a deploy, when the files of its version are gone (useAppUpdate; a page that could not be
// loaded comes through pageLoading.client.ts). It takes the place of Nuxt's own plugins, which nuxt.config.ts turns off:
// they reload also offline and when there is no new version
export default defineNuxtPlugin((nuxtApp) => {
    const { app } = useRuntimeConfig();
    const base = (app.cdnURL || app.baseURL).replace(/\/+$/, '');
    const latest = `${base}/${app.buildAssetsDir.replace(/^\/+|\/+$/g, '')}/builds/latest.json`;
    setupAppUpdate(useRouter(), useAppConfig().foobar.chunkReload, app.buildId, latest);

    nuxtApp.hook('app:chunkError', ({ error }) => noteChunkError(error));

    // a part of the open page: its component, or code loaded by a click
    nuxtApp.hook('vue:error', (error) => { if (isPartError(error)) void recoverPart(); });
    window.addEventListener('unhandledrejection', (event) => { if (isPartError(event.reason)) void recoverPart(); });

    nuxtApp.hooks.hookOnce('app:suspense:resolve', () => {
        finishAppUpdate();
        watchAppUpdate();
    });
});
