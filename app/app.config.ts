// What an app can tell the layer about itself. Defaults; an app overrides them in its own app/app.config.ts.
export default defineAppConfig({
    foobar: {
        name: 'FooBar',                         // sent with bug reports
        versionHistory: [] as VersionEntry[],   // release notes, newest first (empty = no version button)
        pages: [] as RunnerPage[],              // pages listed in the runner (Ctrl+K)
        mediaEmbedHosts: [] as string[],        // sites ContainersMediaGallery may embed pages from, subdomains too (empty = none)
    },
});
