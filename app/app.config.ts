// What an app can tell the layer about itself. Defaults; an app overrides them in its own app/app.config.ts.
export default defineAppConfig({
    foobar: {
        name: 'FooBar',                         // sent with bug reports
        versionHistory: [] as VersionEntry[],   // release notes, newest first (empty = no version button)
        pages: [] as RunnerPage[],              // pages listed in the runner (Ctrl+K)
        mediaEmbedHosts: [] as string[],        // sites ContainersMediaGallery may embed pages from, subdomains too (empty = none)
        pageLoading: {                          // the bar while the next page is loading (AppPageLoading); times in ms
            enabled:   true,
            delay:     250,                     // faster loading shows nothing
            noteDelay: 1500,                    // the note joins the bar
            minTime:   400,                     // a shown bar stays at least this long
            slowAfter: 10000,                   // the note offers to retry or cancel
            color:     'primary',
            text:      '',                      // the note, as text or a translation key (empty = the page's name)
        } as PageLoadingSettings,
        chunkReload: {                          // a new version of the app in an open tab (useAppUpdate); times in ms
            enabled:       true,
            mode:          'auto',              // asks only when something would be lost; 'ask' = always, 'always' = never
            notice:        true,                // a popup when there is a new version
            checkEvery:    3600000,             // 0 = only when a file is missing
            checkOnReturn: true,                // also when the user or the connection comes back
            restoreScroll: true,                // the same page opens where it was scrolled to
            whatsNew:      true,                // a popup after the reload, with a button to the release notes
        } as ChunkReloadSettings,
    },
});
