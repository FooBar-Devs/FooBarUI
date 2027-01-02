// Checks docs/app/utils/componentVersions.ts against the files:
// - every component, guide and helper in the registry exists, and the `<!-- @version x.y.z -->` comment on the first line of its
//   file matches the registry (components: relative to app/components, guides: relative to docs/app/pages); work in
//   progress (wip: true) is marked in both;
// - a helper's first line is a `// @version x.y.z` comment (helpers: relative to app);
// - every other component carries a `<!-- @version-of Parent -->` comment naming a
//   registered component.
// Run: npm run versions:check
import fs from 'node:fs';
import path from 'node:path';

const root = path.join(path.dirname(new URL(import.meta.url).pathname), '..', 'app');
const componentsDir = path.join(root, 'components');
const docsRoot = path.join(root, '..', 'docs', 'app');
const pagesDir = path.join(docsRoot, 'pages');
const registry = fs.readFileSync(path.join(docsRoot, 'utils', 'componentVersions.ts'), 'utf8');

// the guide list starts at `export const guideVersions`, the helpers at `helperVersions`; everything before is components
const guideStart = registry.indexOf('export const guideVersions');
const helperStart = registry.indexOf('export const helperVersions');
if (guideStart < 0 || helperStart < guideStart) throw new Error('componentVersions.ts: expected components, then guideVersions, then helperVersions');
const ENTRY = /(\w+):\s*\{\s*version:\s*'([^']+)',\s*since:\s*'([^']+)',\s*file:\s*'([^']+)'(,\s*wip:\s*true)?\s*\}/g;

let errors = 0;
const fail = (msg) => { console.error(`✗ ${msg}`); errors++; };

// Reads the entries of one part of the registry: file ⇒ { name, version }
const readEntries = (text) => {
    const entries = new Map();
    for (const m of text.matchAll(ENTRY)) {
        entries.set(m[4], { name: m[1], version: m[2], wip: !!m[5] });
        if (!/^\d+\.\d+\.\d+$/.test(m[2]) || !/^\d+\.\d+\.\d+$/.test(m[3])) fail(`${m[1]}: version / since is not x.y.z`);
    }
    return entries;
};
const components = readEntries(registry.slice(0, guideStart));
const guides = readEntries(registry.slice(guideStart, helperStart));
const helpers = readEntries(registry.slice(helperStart));
const names = new Set([...components.values()].map((e) => e.name));

// First line of a file
const firstLine = (abs) => fs.readFileSync(abs, 'utf8').split('\n', 1)[0];

// Checks that a registered file exists and its comment carries the registry version
const checkEntry = (dir, file, { name, version, wip }) => {
    const abs = path.join(dir, file);
    if (!fs.existsSync(abs)) return fail(`${name}: ${file} does not exist`);
    const comment = firstLine(abs);
    const v = comment.match(/^(?:<!--|\/\/) @version (\S+)/)?.[1];
    if (v !== version) fail(`${file}: comment says ${v ?? '(none)'}, registry says ${version} (${name})`);
    if (comment.includes('work in progress') !== wip) fail(`${file}: work in progress is marked ${wip ? 'only in the registry' : 'only in the comment'} (${name})`);
};

for (const [file, entry] of components) checkEntry(componentsDir, file, entry);
for (const [file, entry] of guides) checkEntry(pagesDir, file, entry);
for (const [file, entry] of helpers) checkEntry(root, file, entry);

// every unregistered component points to its parent
const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true })
    .flatMap((e) => e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]);

for (const abs of walk(componentsDir)) {
    const rel = path.relative(componentsDir, abs).split(path.sep).join('/');
    if (!rel.endsWith('.vue') || components.has(rel)) continue;
    const parent = firstLine(abs).match(/^<!-- @version-of (\w+)/)?.[1];
    if (!parent) fail(`${rel}: not in the registry and has no <!-- @version-of Parent --> comment`);
    else if (!names.has(parent)) fail(`${rel}: @version-of ${parent} is not a registered component`);
}

const inProgress = [...components.values(), ...helpers.values()].filter((entry) => entry.wip).length;
if (errors) {
    console.error(`\n${errors} problem(s)`);
    process.exit(1);
}
console.log(`✓ ${components.size} component, ${guides.size} guide and ${helpers.size} helper versions match${inProgress ? ` (${inProgress} work in progress)` : ''}`);
