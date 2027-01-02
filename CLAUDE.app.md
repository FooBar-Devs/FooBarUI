# Instructions for coding agents: apps built on FooBar UI

<!-- Copy this file as CLAUDE.md into an app that uses the FooBar UI layer (for example one made from FoobarTemplate),
     then fill in the "Project specifics" section. Everything else applies as is.
     An app that still has the components copied into app/components/ (foobar-edu-frontend) must keep its own version. -->

This app is built on **FooBar UI**, a themeable Nuxt component library that it uses as a **Nuxt layer**. The library's
components are not in this repository: they come from the `foobar-ui` package. Build screens from them, follow the same
code and UI rules, and keep every screen themeable and working in light and dark mode.

## Project specifics (fill in per project)

- **Where the layer comes from**: `foobar-ui` in `package.json`; `file:../FooBarUI` is the folder next to this app, on whatever branch is checked out there.
- **Feature components**: `app/components/<feature>/` ⇒ `<<Feature>…>`.
- **Commands**:
  - type check: `npm run typecheck`
  - tests: (none yet)
  - dev server: `npm run dev`
- **UI language**: Croatian (`<html lang="hr">`). Code comments and dev docs are in English.

## The FooBar UI layer

`extends: ['foobar-ui']` in `nuxt.config.ts` brings the components, composables, utils, stores, themes, translations, Nuxt modules, Tailwind and an app shell. All of it is auto-imported.

- **Read its source** in `node_modules/foobar-ui/app/` to see a component's props, slots and events. They are commented in each file.
- **Never edit `node_modules/foobar-ui`.** When it is linked (`file:../FooBarUI`), that changes the library itself, for every app. Change the library only when the user asks for it, and then follow `CLAUDE.md` in its repository.
- **Don't copy a library component into the app** to change how it looks in one place. Use its props, slots and class props first.
- **Override** a component only when the app really needs a different one: a file at the same path replaces it everywhere, for example `app/components/buttons/Button.vue` ⇒ `<ButtonsButton>`. Keep the props, slots and events, because the library's own components use it too. An override gets no more library updates, so tell the user when you add one.
- **Don't reuse a library name by accident.** A component in `app/components/` with the same name as a library one replaces it, and so can an exported util or composable.
- **App shell**: the layer's `app.vue` has the settings, quick actions, tooltip, popups, dialogs and `<NuxtPage/>`. Add `app/app.vue` only to change the shell, and start from the layer's file: without `<AppTooltip/>`, `<AppPopups/>`, `<AppPromptDialog/>` and `<AppContextMenu/>` those features show nothing.
- **What the app tells the layer** is in `app/app.config.ts` ⇒ `foobar`:
  - `name`: sent with bug reports.
  - `pages`: pages in the runner (Ctrl+K).
  - `versionHistory`: release notes; empty hides the version button.
  - `chunkReload`: how an open tab gets a new version after a deploy (`mode`, `notice`, `checkEvery` …). The server must not cache `index.html` and `_nuxt/builds/latest.json`. Keep an unfinished form over such a reload with `keepOnReload(key, ref)`.
- **Paths**: `~` is this app, never the layer. Import a type or value from the layer with `#layers/foobar-ui/app/…`, for example `#layers/foobar-ui/app/components/buttons/Tabs.vue`.
- **Own CSS**: put it in `app/assets/css/app.css` and list it in `nuxt.config.ts` (`css: ['~/assets/css/app.css']`). Don't import `tailwindcss` or the layer's `main.css` again. Tailwind classes work in every app file without setup.
- **Own translations**: add `i18n/locales/hr.json` and `en.json`, and list them in `nuxt.config.ts` ⇒ `i18n.locales` (`{ code: 'hr', file: 'hr.json' }`). They are merged with the layer's messages, so put the app's keys under their own top-level key.
- **Packages**: the app installs only what its own code imports.

## Stack

- Nuxt 4 in SPA mode (`ssr: false`), file-based routing, auto-imports.
- Vue 3 with `<script setup lang="ts">` in every component.
- Tailwind CSS 4 with CSS-first config in the layer's `app/assets/css/main.css` (`@theme`, `@utility`, `@custom-variant`). There is no Tailwind JS config.
- Pinia setup stores, persisted to localStorage with pinia-plugin-persistedstate.
- VeeValidate + yup for forms.
- @nuxt/icon with Tabler only: `<Icon name="tabler:…"/>`.
- VueUse is auto-imported.

These come from the layer. Check its `nuxt.config.ts` and the app's own before relying on Nuxt defaults; the app's settings win.

## Where code goes

- **Library components** live in the layer and are generic. They know nothing about the app's data, routes or stores, except the theme store.
  - Don't put feature logic into an override of them; wrap them in a feature component instead.
  - When a library component has a bug or misses something general, say so, so it can be changed in FooBar UI and every app gets it.
- **Feature components** live in a folder per feature or page. A piece used by two features moves up into a shared folder.
- **Pages** stay thin. They compose feature components and read stores. Data loading, mapping and rules go into stores and utils.
- **Stores** hold app state and the actions that talk to the backend or storage. One store per domain (user, courses, exams…).
- **Utils** hold pure functions grouped by topic (`utils/<topic>.ts` or `utils/<topic>/…`). Pure logic belongs here so it can be tested without the UI.
- **Types**: global types go in `types/*.d.ts` inside `declare global`.
- **Messages**: popup texts are constants in `utils/messages/*_msgs.ts`.
- **Popup details and undo**: in development every popup has details (`plugins/popupDetails.client.ts`). To show them to admins, set `popupDetailsEnabled` while an admin is signed in, call `keepPopupHistory(sessionStorage)`, and call `forgetPopupHistory()` on sign-out. Give reversible actions an `undo` with `subjects` (see the popups docs).
- **Server** (`server/`), if present: Nitro API routes only. Never put secrets in client code or in `public/`.

## Before you build: reuse

- Look for an existing library or app component before writing markup. Never copy a component's markup into a page; use or extend the component.
- Repeated class combinations become a class in the app's own CSS. If other apps would use it too, suggest an `@utility` in the layer.
- A pattern that repeats across features becomes a shared component.

### Which component

| Need | Use (library component) |
|---|---|
| Text, number, multi-line, colour input | Inputs Text / Number / TextArea / Color |
| Pick one or many from a list | Inputs Dropdown |
| Yes/no in a form | Inputs CheckBox |
| Switch between a few options | Buttons Tabs |
| Binary mode switch with an icon | Buttons ToggleButton |
| Expand / collapse | Buttons CollapseButton or a collapsable Containers Block |
| An action | Buttons Button |
| Status, tag, category | Text Mark / Badge |
| Separator | Text Line |
| Content group, card, panel | Containers Block / Card |
| Glass background in a custom surface | Containers BGEffect |
| Custom form control | Inputs Helpers InputWrapper (+ Label, Messages) |

The names above are folder + file, so `Buttons Button` is `<ButtonsButton>`.

## Code rules

### Auto-imports and names

- Components, composables, utils and stores are auto-imported, the layer's and the app's. Don't import them manually.
- In the app, only files directly in `utils/` and `composables/` are auto-imported. For subfolders, set `imports: { dirs: ['composables/**/*.ts', 'utils/**/*.ts'] }` in `nuxt.config.ts`.
- Import only from libraries, and for types.
- A component's name is its folder path plus the file name in PascalCase. Moving a file renames the component, so update every usage.
- Exported names in auto-imported folders must be unique across the project.
- After adding or removing auto-imported files, run `npx nuxt prepare`.

### Naming

| What | Rule |
|---|---|
| Components | PascalCase files in lowercase folders |
| Pages | lowercase route segments |
| Composables | `useCamelCase.ts` |
| Stores | `camelCaseStore.ts` exporting `useXStore` |
| Variables, functions | camelCase; functions start with a verb |
| Constants | UPPER_SNAKE_CASE at the top of the script |
| Message keys | `WHAT_HAPPENED__TYPE` in a `*_MSGS` object |
| Props, emits | camelCase in script, kebab-case in templates |

### Component layout

Order the script as follows, skipping sections the component doesn't need:

1. Imports and local types.
2. Props, models, emits.
3. Stores and composables.
4. Constants.
5. Refs and template refs.
6. Computed values.
7. Functions, each with a one-line comment.
8. Watchers.
9. Lifecycle, with cleanup.
10. `defineExpose`.

The file order is script, template, then style. Use `<style scoped>` only for transitions, keyframes and third-party overrides.

### Props, events, forms

- Props use `{ type, default, required: false }` with an inline comment each, and `PropType` for unions.
- Boolean props describe the non-default behaviour (`slim`, `disabled`). Class-override props end with `Class`.
- A component with a value uses `modelValue` + `update:modelValue` with typed emits. Use `defineModel` for simple two-way state.
- Form inputs register through VeeValidate `useField`, keyed by a unique `name`. Rules come from yup schemas on the form.

### Templates

- Mark each part of a template with an UPPERCASE comment: `<!-- HEADER -->`.
- Put static classes in `class`. Put conditional ones in a `:class` array, with a comment per group.
- Class order: layout, position, size, spacing, typography, colour, effects, transition.
- Keep logic out of templates. Anything longer than a short expression goes into a computed or a function.
- Floating UI (lists, pickers, modals) uses `<Teleport to="body">`.

### Scripts

- Use `ref` for state and `computed` for anything derived. Don't store what you can compute.
- No `any`. Type template refs: `ref<HTMLElement | null>(null)`.
- Use early returns instead of nested ifs.
- Remove every listener, timer, observer and animation frame in `onBeforeUnmount`.
- Use template refs instead of `document.querySelector`. Use the DOM only to measure.
- Use pointer events for dragging, throttled with `requestAnimationFrame`.
- Use the FooBar UI helpers where they exist: `JSONIFY` for deep copies, `STRINGIFY` for comparisons, `wait(seconds)`, `debouncedWatch` for watchers that save to stores.

### Stores and data

- Stores are setup stores: refs, computed, functions, and an explicit return object.
- Persist only user choices, not temporary state (open panels, element references, loading flags).
- Actions that change more than one field go through the store, not the component.
- Long-running actions set the store's `updating` flag and reset it when done. Buttons are disabled while it is set.
- Handle errors of every request. Show the user a popup message, and don't fail silently.

## UI rules

### Colour and theme

- Every colour comes from theme tokens (`--color-UI-*`), written as light/dark pairs: `bg-UI-primary-light dark:bg-UI-primary-dark`.
- Text on a background: `text-UI-text-dark dark:text-UI-text-light`. Text on a filled colour: `text-UI-text-light dark:text-UI-text-dark`.
- Never use raw hex/rgb or Tailwind palette colours. The only exception is black/white for overlays (`bg-black/50`).
- For transparency use `/opacity` or `color-mix()`:
  - `/5`–`/10`: hover fills.
  - `/10`–`/25`: borders and dividers.
  - `/50`: input fills and muted icons.
  - `/60`–`/80`: secondary text.
- Inline `:style` colours use variables: `var(--color-UI-primary-light)`.
- Write full class names. Tailwind can't see class names built from parts.
- Token meaning:
  - **primary**: main action, selection, focus.
  - **secondary**: secondary emphasis, links.
  - **confirm**: success.
  - **warning**: reversible but disruptive.
  - **error**: errors and destructive actions.
  - **bg**: solid surfaces and fills.
- Read the mode from `themeStore.isDarkMode`. Teleported elements sit outside the app root, so give them the `dark` class when needed.
- Every screen must look right in light and dark mode and with at least two themes.

### Surfaces, type, spacing

- Content sits on glass surfaces. Use the library's Block / Card containers, or `relative isolate overflow-hidden` + BGEffect for a custom one.
- Shadows: `shadow-dark dark:shadow-light`. Borders: `border-UI-bg-dark/10 dark:border-UI-bg-light/10`.
- Radius:
  - `rounded-md`: controls.
  - `rounded-lg`: panels and rows.
  - `rounded-2xl`: blocks.
  - `rounded-full`: pills.

  Radii follow the user's setting, so don't use arbitrary values.
- Never hard-code a font family or a px font size. Use the `text-*` scale:
  - `2xs`: eyebrows.
  - `xs`: labels and slim UI.
  - `sm`: body.
  - `base`: panel titles.
  - `lg`: section headings.
  - `3xl`: the page title.
- Show hierarchy with weight and opacity before size.
- Use the 4px scale, with `gap` on parents instead of margins on children: `gap-1`–`2` inside groups, `gap-3`–`4` between groups, `p-3`–`4` in panels.
- Use the normal size for main forms and content, and `slim` for panels, toolbars and settings. Don't mix sizes in one row.
- Use the layout utilities from the layer's `main.css` (`flex-center`, `wh-full`, `flex-col-full`…).

### Interaction and feedback

- Every interactive element has hover, focus (visible primary ring) and disabled states.
  - **Disabled**: `opacity-25 cursor-not-allowed`, with the reason in a tooltip.
  - **Read-only**: `opacity-50`.
- Tooltips use the app tooltip (`v-tip="text"` or `setTooltip(text)` / `setTooltip()`), never `title`. Icon-only buttons always get a tooltip and an `aria-label`.
- Results and errors use popups: `pushPopup(getMessage(...))`. Questions use the app's dialogs (usePrompt): `confirmDialog` for yes/no, `promptDialog` for a text, `choiceDialog` for one of several answers, `formDialog` for several fields (text, choice cards or any v-model component). Never use `alert()`, `confirm()` or `prompt()`.
- Button colours carry meaning: one filled primary per view, other actions outline, destructive actions in error colour. Actions that can't be undone ask for confirmation.
- Errors say what happened and, when possible, how to fix it.
- Loading state: the store's `updating` flag, or `tabler:loader-2` with `animate-spin`.

### Icons, motion, layers

- Icons are Tabler only, written as literal `'tabler:…'` strings (they are bundled from a source scan). Check that a name exists. Size icons with text classes and colour them with the text colour.
- Motion:
  - `transition-150`: micro feedback.
  - `transition-300`: default.
  - `transition-500`: layout and panels.
- Animate opacity, colour and transform. Respect reduced motion.
- Floating UI is teleported to `body`. Before choosing a z-index, check the existing layers (dropdowns, settings, dialogs, popups, tooltip) the new element must sit above or below. A full-screen modal must stay below the dropdown layer so lists inside it still open.

### Accessibility

- Use real buttons and links, labelled inputs, `aria-pressed` / `aria-expanded` on toggles, and focus trapped in dialogs with Escape to close.
- Pinch-zoom stays allowed. Layouts must survive browser zoom and the user's text size setting.

## Copy

- UI text is in the project's UI language. Code comments and dev docs are in English.
- Buttons are short verbs. Labels are nouns without a trailing colon, and helper text goes in the description.
- Inside a popup, highlight a value with square brackets: `Tema [Ime] je spremljena`.

## Formatting

- Use 4 spaces of indentation, also inside `<script>` and `<template>`.
- Use semicolons, trailing commas in multi-line literals, single quotes in TS and double quotes in templates.
- Self-closing components have no space before the slash: `<TextLine slim/>`.
- Wrap long attribute lists and class strings onto indented lines.
- Comments explain why, not what. Every function gets a one-line comment.

## Verify before you finish

- Run the type check and the tests (see Project specifics). Add or update tests for changed logic in utils and stores.
- Look at UI changes in the running app, in light and dark mode, slim and normal sizes, and at a narrow window.
- Report what you could not verify.

## Definition of done

- [ ] Built from library components; no copied markup, no edits in `node_modules/foobar-ui`, and every override is reported.
- [ ] Colours come only from UI tokens as light/dark pairs; works in both modes and with two themes.
- [ ] Hover, focus, disabled, loading and error states exist.
- [ ] Tooltips and popups use the app's tooltip and popups; no `title`, `alert` or `confirm`.
- [ ] Listeners, timers and observers are cleaned up.
- [ ] Feature logic is in stores and utils, not in pages or library components.
- [ ] The type check and tests pass.
