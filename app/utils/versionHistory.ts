// Release notes of the app that uses the layer, newest first: app.config.ts ⇒ foobar.versionHistory. Empty = the app has
// none, and the version button in the quick actions is hidden.
export const appReleases = () => useAppConfig().foobar.versionHistory as VersionEntry[];

// the current app version: always the newest release ('' without release notes)
export const appVersion = () => appReleases()[0]?.version ?? '';

// a change line in the current language (Croatian when there is no translation)
export const changeText = (change: VersionChange) =>
    typeof change.text === 'string' ? change.text : change.text[appLocale()] ?? change.text.hr;

// a 'YYYY-MM-DD' day (or a 'YYYY-MM' month) in the current language: '2026-12-09' ⇒ "9. prosinca 2026." /
// "December 9, 2026"; short: "9. pro 2026." / "Dec 9, 2026" (withYear false: "9. pro" / "Dec 9")
export function formatHistoryDate(date: string, short = false, withYear = true) {
    const [year, month, day] = date.split('-').map(Number);
    if (!year || !month) return date;
    const text = new Intl.DateTimeFormat(intlLocale(), day
        ? { day: 'numeric', month: short ? 'short' : 'long', year: withYear ? 'numeric' : undefined }
        : { month: 'long', year: 'numeric' }).format(new Date(year, month - 1, day || 1));
    return day ? text : text.charAt(0).toUpperCase() + text.slice(1).replace(/\.$/, '');
}

// the release day in the current language
export const releaseDate = (entry: VersionEntry) => formatHistoryDate(entry.date);

// a commit's day, short, in the current language
export const commitDate = (commit: VersionCommit) => formatHistoryDate(commit.date, true);
