// The app version: every commit has its own number. The newest release of the version history, package.json and
// package-lock.json always carry the version of the work in progress, which is newer than the last commit's.
//
//     npm run version:next             before a commit: lists the commits that are missing in the history (each with its
//                                      number, which the notes it had get too) and, when the last commit already has the current number, raises the last one
//     npm run version:next -- minor    the same, but starts a new release (0.30.5 ⇒ 0.31.0): a new feature or improvement
//     npm run version:check            only checks (part of versions:check)
//
// An app whose history has no commits (no `commits: [`) only gets its numbers; one whose commits have no message (its users
// would see them) gets new ones without it too. Commits older than the first listed one are left out.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const root = path.join(path.dirname(new URL(import.meta.url).pathname), '..');
const inRoot = (file) => path.join(root, file);
const historyFile = ['docs/app/utils/versionHistory.ts', 'app/utils/app/versionHistory.ts'].find((file) => fs.existsSync(inRoot(file)));

const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }).trim();
const parse = (version) => version.split('.').map(Number);
// Below 0 when a is older than b
const compare = (a, b) => parse(a).map((part, index) => part - parse(b)[index]).find((difference) => difference) ?? 0;
const nextPatch = (version) => { const [major, minor, patch] = parse(version); return `${major}.${minor}.${patch + 1}`; };
const nextMinor = (version) => { const [major, minor] = parse(version); return `${major}.${minor + 1}.0`; };
const quote = (text) => `'${text.replaceAll('\\', '\\\\').replaceAll("'", "\\'")}'`;

const args = process.argv.slice(2);
const unknown = args.filter((arg) => !['minor', '--check'].includes(arg));
if (unknown.length) {
    console.error(`✗ unknown argument: ${unknown.join(' ')} (use minor or --check)`);
    process.exit(1);
}

let history = fs.readFileSync(inRoot(historyFile), 'utf8');
const packageVersion = JSON.parse(fs.readFileSync(inRoot('package.json'), 'utf8')).version;
const lockVersion = JSON.parse(fs.readFileSync(inRoot('package-lock.json'), 'utf8')).version;
const headVersion = JSON.parse(git('show', 'HEAD:package.json')).version;
const isDirty = git('status', '--porcelain') !== '';

// The version of the newest release
const currentVersion = () => history.match(/^ {8}version: '([^']+)'/m)[1];
// The commits in the history: { version, hash }, the newest release first
const listedCommits = () => [...history.matchAll(/\{ version: '([^']+)', hash: '([^']+)'/g)].map(([, version, hash]) => ({ version, hash }));
const listsCommits = listedCommits().length > 0;
const listsMessages = /hash: '[^']+', date: '[^']+', message: /.test(history);

// Commits of git that the history does not have, oldest first
function missingCommits() {
    if (!listsCommits) return [];
    const listed = listedCommits();
    const hashes = listed.map((commit) => commit.hash);
    const oldest = listed.sort((a, b) => compare(a.version, b.version))[0].hash;
    return git('log', `${oldest}..HEAD`, '--reverse', '--format=%H%x09%h%x09%ad%x09%s', '--date=short').split('\n').filter(Boolean)
        .map((line) => { const [full, hash, date, ...subject] = line.split('\t'); return { full, hash, date, message: subject.join('\t') }; })
        .filter((commit) => !hashes.some((hash) => commit.full.startsWith(hash)));
}

// The newest version a commit has
const lastCommitVersion = () => [headVersion, ...listedCommits().map((commit) => commit.version)].sort(compare).at(-1);

// #region CHECK

    if (args.includes('--check')) {
        const problems = [];
        const current = currentVersion();
        if (packageVersion !== current || lockVersion !== current) problems.push(`the history says ${current}, package.json ${packageVersion}, package-lock.json ${lockVersion}`);
        const versions = listedCommits().map((commit) => commit.version);
        const repeated = versions.filter((version, index) => versions.indexOf(version) !== index);
        if (repeated.length) problems.push(`more than one commit has the version ${[...new Set(repeated)].join(', ')}`);
        // uncommitted work needs a number of its own; right after a commit (nothing changed yet) the number is that commit's
        if (isDirty && compare(current, lastCommitVersion()) <= 0) problems.push(`the last commit already has ${current}`);
        if (isDirty && missingCommits().length) problems.push(`not in the history: ${missingCommits().map((commit) => commit.hash).join(', ')}`);
        if (problems.length) {
            problems.forEach((problem) => console.error(`✗ ${problem}`));
            console.error('\nRun: npm run version:next');
            process.exit(1);
        }
        console.log(`✓ app version ${current}`);
        process.exit(0);
    }

// #endregion

// #region NEXT

    // Adds a commit to the end of the newest release's list
    function addCommit({ hash, date, message }, version) {
        const line = `            { version: '${version}', hash: '${hash}', date: '${date}'${listsMessages ? `, message: ${quote(message)}` : ''} },\n`;
        const start = history.search(/^ {4}\{\n {8}version: /m);
        const end = history.indexOf('\n    },\n', start);
        const release = history.slice(start, end);
        const changed = release.includes('        commits: [\n')
            ? release.replace(/( {8}commits: \[\n[\s\S]*?)( {8}\],\n)/, (_, list, close) => `${list}${line}${close}`)
            : release.replace(/^( {8}date: .*\n)/m, (_, dateLine) => `${dateLine}        commits: [\n${line}        ],\n`);
        history = history.slice(0, start) + changed + history.slice(end);
    }

    // Notes of the newest release that the commit already had came with its version (new ones stay without: the newest version)
    function markNotes(commit, version) {
        let committed = '';
        try { committed = git('show', `${commit.full}:${historyFile}`); } catch { return; }
        const lines = new Set(committed.split('\n').map((line) => line.trim()));
        const start = history.search(/^ {4}\{\n {8}version: /m);
        const end = history.indexOf('\n    },\n', start);
        const release = history.slice(start, end).split('\n').map((line) => /^ +\{ type: '\w+', (?!version: )/.test(line) && lines.has(line.trim())
            ? line.replace("', ", `', version: '${version}', `) : line).join('\n');
        history = history.slice(0, start) + release + history.slice(end);
    }

    for (const commit of missingCommits()) {
        // the number the app had in that commit, or the next free one
        const last = listedCommits().map((entry) => entry.version).sort(compare).at(-1);
        const own = JSON.parse(git('show', `${commit.full}:package.json`)).version;
        const version = !last || compare(own, last) > 0 ? own : nextPatch(last);
        addCommit(commit, version);
        markNotes(commit, version);
        console.log(`+ ${version} ${commit.hash} ${commit.message.slice(0, 80)}`);
    }

    const now = new Date();
    const day = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    const before = currentVersion();
    let version = before;
    if (args.includes('minor')) {
        version = nextMinor([before, lastCommitVersion()].sort(compare).at(-1));
        const start = history.search(/^ {4}\{\n {8}version: /m);
        history = `${history.slice(0, start)}    {\n        version: '${version}',\n        date: '${day}',\n        changes: [\n        ],\n    },\n${history.slice(start)}`;
    } else if (compare(before, lastCommitVersion()) <= 0) {
        version = nextPatch(lastCommitVersion());
        // the release now also holds today's work (a history by months keeps the month)
        history = history.replace(/^( {8}version: ')[^']+(',\n {8}date: ')([^']+)/m,
            (_, lead, middle, date) => `${lead}${version}${middle}${date.length === 7 ? day.slice(0, 7) : day}`);
    }

    fs.writeFileSync(inRoot(historyFile), history);
    for (const [file, count] of [['package.json', 1], ['package-lock.json', 2]]) {
        let left = count;   // the app's own version comes first (in the lock file twice)
        const text = fs.readFileSync(inRoot(file), 'utf8');
        fs.writeFileSync(inRoot(file), text.replace(/"version": "[^"]+"/g, (match) => left-- > 0 ? `"version": "${version}"` : match));
    }
    console.log(version === before ? `✓ ${version} (already newer than the last commit)` : `✓ ${before} ⇒ ${version}`);

// #endregion
