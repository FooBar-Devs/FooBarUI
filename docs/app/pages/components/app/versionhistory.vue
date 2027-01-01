<script setup lang="ts">
    import { versionHistory } from '~/utils/versionHistory';

    const history = useVersionHistory();
    const latest = versionHistory[0]!;

    // #region API TABLES

        const documentedComposable = [
            { method: 'useVersionHistory', description: 'Shared open state of the dialog (AppVersionHistoryDialog in app.vue).', parameters: [], returns: '{ visible, open, close, toggle }' },
        ];

        const documentedEntry = [
            { property: 'version', description: 'Semantic version of the newest commit; 0.x until the first stable release.', type: 'string', default: '', required: true },
            { property: 'date', description: "Release day as 'YYYY-MM-DD' (of its newest work); shown in the current language (9. prosinca 2026. / December 9, 2026). A 'YYYY-MM' month still works.", type: 'string', default: '', required: true },
            { property: 'commits', description: 'The release\'s commits, oldest first, each with its own version; the dialog lists them on the Commits tab. Every commit belongs to exactly one release.', type: 'VersionCommit[]', default: 'undefined', required: false },
            { property: 'changes', description: 'The release notes.', type: 'VersionChange[]', default: '', required: true },
        ];

        const documentedChange = [
            { property: 'type', description: "'new' (Novo), 'improvement' (Poboljšanje) or 'fix' (Ispravak): icon and colour.", type: "'new' | 'improvement' | 'fix'", default: '', required: true },
            { property: 'text', description: 'One line written for users: { hr, en }, or a plain string (Croatian only). A missing language falls back to Croatian.', type: 'string | { hr: string; en?: string }', default: '', required: true },
            { property: 'dev', description: 'Shown only in development builds (marked with a code icon).', type: 'boolean', default: false, required: false },
            { property: 'version', description: 'The earlier version of the release the change came with; the dialog shows it on that version. Left out: the newest version. npm run version:next fills it in.', type: 'string', default: '', required: false },
        ];

        const documentedCommit = [
            { property: 'version', description: 'The app version of this commit: every commit has its own (0.24.0, 0.24.1, …).', type: 'string', default: 'undefined', required: false },
            { property: 'hash', description: 'Short git hash.', type: 'string', default: '', required: true },
            { property: 'date', description: "The commit's day as 'YYYY-MM-DD' (author date).", type: 'string', default: '', required: true },
            { property: 'message', description: 'The commit subject, as written in git. Leave it out when it is not for the users of the app (the version then shows only its hash).', type: 'string', default: '', required: false },
        ];

        const documentedExports = [
            { property: 'foobar.versionHistory', description: 'All releases, newest first. The app sets them in app/app.config.ts; empty hides the version button.', type: 'VersionEntry[]', default: '', required: false },
            { property: 'appVersion()', description: 'The current version: the newest entry. Shown in the quick actions and sent with bug reports.', type: 'string', default: `'${appVersion()}'`, required: false },
            { property: 'changeText(change)', description: 'A change line in the current language (Croatian fallback).', type: 'string', default: '', required: false },
            { property: 'releaseDate(entry)', description: 'The release day formatted for the current language.', type: 'string', default: '', required: false },
            { property: 'commitDate(commit)', description: "A commit's day, short, in the current language (9. pro 2026. / Dec 9, 2026).", type: 'string', default: '', required: false },
            { property: 'formatHistoryDate(date, short?)', description: "Formats a 'YYYY-MM-DD' day (or a 'YYYY-MM' month) in the current language; short uses the short month name.", type: 'string', default: '', required: false },
        ];

    // #endregion

    const pageSections = [
        { id: 'overview', title: 'Overview' },
        { id: 'releasing', title: 'Releasing a Version' },
        { id: 'writing', title: 'Writing Notes' },
        { id: 'latest', title: 'Latest Release' },
        { id: 'composable', title: 'useVersionHistory' },
        { id: 'types', title: 'Types' },
        { id: 'exports', title: 'Exports' },
    ];

    const code = {
        release: `// utils/versionHistory.ts: add the new release at the top
export const versionHistory: VersionEntry[] = [
    {
        version: '0.24.2',    // the work in progress: newer than the last commit
        date: '2027-01-14',
        // oldest first, each with its own version (npm run version:next adds them)
        commits: [
            { version: '0.24.0', hash: 'a1b2c3d', date: '2027-01-14', message: 'feat(i18n): Croatian and English' },
            { version: '0.24.1', hash: 'e4f5a6b', date: '2027-01-14', message: 'fix: dark theme background' },
        ],
        changes: [
            { type: 'new',         text: { hr: 'Višejezičnost: hrvatski i engleski', en: 'Multiple languages: Croatian and English' } },
            { type: 'improvement', text: { hr: 'Brže učitavanje tema', en: 'Faster theme loading' } },
            { type: 'fix',         text: 'Tamna tema koristi boju Pozadina' },          // Croatian only: shown in every language
            { type: 'fix',         text: { hr: 'Interni zapisnik grešaka', en: 'Internal error log' }, dev: true },   // development builds only
        ],
    },
    // ...older releases
];
// appVersion() is now '0.24.2' everywhere`,
    };
</script>

<template>
    <div class="flex gap-4">
        <DocsArticle title="Version History">
            <template #header>
                The <b>version pill</b> under the quick actions shows the current version; clicking it opens
                <b>AppVersionHistoryDialog</b> with the release notes. The notes are one typed list in
                <b>utils/versionHistory.ts</b>, and its newest entry is the app version everywhere.
            </template>

            <DocsArticleSection id="releasing" title="Releasing a Version">
                <template #description>
                    Every commit has its own version. Before a commit run <b>npm run version:next</b>: it adds the missing
                    commits to <b>versionHistory</b> (in the dialog they are a branch of the release, each with its own notes) and raises the last number, also in package.json, when the last commit
                    already has the current one. <b>npm run version:next -- minor</b> starts a new release at the top, for a
                    new feature or an improvement on a new day. Then write the notes. <b>npm run versions:check</b> fails when
                    the number stayed the same after a commit. The pill, the dialog and bug reports read <b>appVersion()</b>.
                </template>
                <DocsCodeExample eyebrow="Pattern" title="New release" description="Newest first." language="typescript">{{ code.release }}</DocsCodeExample>
                <ButtonsButton slim class="w-fit" @click="history.open()">
                    <span class="flex-center gap-1"><Icon name="tabler:history" aria-hidden="true"/> Open version history</span>
                </ButtonsButton>
            </DocsArticleSection>

            <DocsArticleSection id="writing" title="Writing Notes">
                <template #description>The notes are for users, not a commit log.</template>
                <ul class="flex flex-col gap-1 text-xs list-disc pl-4">
                    <li>Say what changed for the user ("Brisanje teme traži potvrdu"), not how ("refactor ThemeActions").</li>
                    <li>One change per line, in Croatian and (optionally) English as <b>{ hr, en }</b>; group a release by type: new, improvements, fixes.</li>
                    <li>Developer-only notes get <b>dev: true</b> and stay out of production builds; a release with no visible notes and no commits is dropped.</li>
                    <li>Start a line about a component with its name and new version (<b>InputsDate 1.1.0: …</b>); the dialog sets it apart.</li>
                </ul>
            </DocsArticleSection>

            <DocsArticleSection id="latest" title="Latest Release">
                <template #description>Read from the same list the dialog uses.</template>
                <DocsPanel icon="tabler:tag" :eyebrow="releaseDate(latest)" :title="`v${latest.version}`" body-class="flex flex-col gap-1 p-4 text-xs">
                    <p v-for="change in latest.changes.filter((c) => !c.dev)" :key="changeText(change)"><b>{{ change.type }}</b> · {{ changeText(change) }}</p>
                    <template v-if="latest.commits?.length">
                        <p class="mt-2 font-bold">Commits</p>
                        <p v-for="commit in latest.commits" :key="commit.hash" class="opacity-80">
                            <span class="tabular-nums opacity-70">{{ commitDate(commit) }}</span> · <code>{{ commit.hash }}</code> · {{ commit.message }}
                        </p>
                    </template>
                </DocsPanel>
            </DocsArticleSection>

            <DocsArticleSection id="composable" title="useVersionHistory">
                <template #description>Auto-imported.</template>
                <DocsMethodsTable :rows="documentedComposable" title="Composable"/>
            </DocsArticleSection>

            <DocsArticleSection id="types" title="Types">
                <template #description>Global types (types/versionHistory.d.ts).</template>
                <DocsPropsTable :rows="documentedEntry" title="VersionEntry"/>
                <DocsPropsTable :rows="documentedCommit" title="VersionCommit"/>
                <DocsPropsTable :rows="documentedChange" title="VersionChange"/>
            </DocsArticleSection>

            <DocsArticleSection id="exports" title="Exports">
                <template #description>From utils/versionHistory.ts.</template>
                <DocsPropsTable :rows="documentedExports" title="Exports"/>
            </DocsArticleSection>
        </DocsArticle>

        <DocsOnThisPage :sections="pageSections"/>
    </div>
</template>
