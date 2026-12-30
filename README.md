# FooBar UI

A themeable Nuxt component library, packaged as a [Nuxt layer](https://nuxt.com/docs/getting-started/layers).

| Folder | What it is |
|---|---|
| `app/`, `i18n/`, `public/`, `nuxt.config.ts` | the layer: what an app gets |
| `docs/` | the documentation, a separate app built on the layer (not in the package) |
| `scripts/` | checks and the docs page generator |

## Use it in an app

```jsonc
// package.json: the layer next to the app on the same disk
"dependencies": { "foobar-ui": "file:../FooBarUI" }
```

```ts
// nuxt.config.ts
export default defineNuxtConfig({
    extends: ['foobar-ui'],
});
```

npm 12 blocks git packages by default, and the colour picker is one, so the first install needs
`npm install --allow-git=all --allow-remote=all`. In dev, a linked layer logs that some `optimizeDeps.include` entries could
not be resolved; that is harmless.

If `npm run typecheck` in the app complains about layer files, the app and the linked layer each have their own Vue. Add to
the app's `nuxt.config.ts`: `typescript: { tsConfig: { compilerOptions: { paths: { vue: ['../node_modules/vue'] } } } }`.

Components (`<ButtonsButton>`, `<InputsText>`…), composables, stores, themes and translations are then available without
imports. The layer also brings an app shell (`app.vue`: settings, quick actions, tooltip, popups).

- **Replace a component**: add a file at the same path in the app, for example `app/components/buttons/Button.vue`.
- **Use your own shell**: add your own `app/app.vue`.
- **Name, release notes, pages in the runner (Ctrl+K)**: `foobar` in the app's `app/app.config.ts`.
- **Import a type or value from the layer**: `#layers/foobar-ui/app/…`.
- npm ignores `overrides` of installed packages: copy them from this `package.json` into the app's.

## Work on the library

```bash
npm install
npm run dev             # the documentation, http://localhost:3000
npm run typecheck
npm run versions:check
npm run i18n:check
```

Local settings go into `docs/.env` (see `docs/.env.example`).
