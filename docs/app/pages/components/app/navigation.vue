<script setup lang="ts">
    const tabsOf = (values: readonly string[]) => values.map((value) => ({ value, label: value }));

    const groups: (NavigationLink[] | NavigationGroup)[] = [
        [
            { name: 'Navigation', icon: 'tabler:layout-sidebar', route: '/components/app/navigation' },
            { name: 'Page Panels', icon: 'tabler:arrows-maximize', route: '/components/app/pagepanels', dot: true },
            { id: 'motion', name: 'Motion', icon: 'tabler:transition-bottom', children: [
                { name: 'Collapse', icon: 'tabler:arrows-vertical', route: '/components/motion/collapse' },
                { name: 'Swap', icon: 'tabler:switch-horizontal', route: '/components/motion/swap' },
                { name: 'Live Example', icon: 'tabler:test-pipe', route: '/components/app/navigation#live-example' },
            ] },
        ],
        { title: 'Administration', collapsible: true, links: [
            { id: 'inbox', name: 'Messages from all the users', icon: 'tabler:inbox', count: 3 },
            { name: 'Nuxt', icon: 'tabler:brand-nuxt', route: 'https://nuxt.com', newTab: true },
            { name: 'Disabled', icon: 'tabler:lock', route: '/components', disabled: true, tip: 'Not available' },
        ] },
    ];

    // #region LIVE EXAMPLE

        const MARKERS: NavigationMarker[] = ['fill', 'line', 'soft'];
        const MOBILES: NavigationMobile[] = ['none', 'drawer', 'bottom'];

        const collapsed = ref(false);
        const wide = ref(false);
        const marker = ref<NavigationMarker>('fill');
        const mobile = ref<NavigationMobile>('none');
        const slim = ref(false);
        const right = ref(false);
        const openOnHover = ref(false);
        const overlay = ref(false);
        const locked = ref(false);
        const settingsOpen = ref(false);
        const log = ref<string[]>([]);

        const bottom = computed<NavigationLink[]>(() => [
            { id: 'settings', name: 'Settings', icon: 'tabler:settings', spinIcon: true, selected: settingsOpen.value },
            { id: 'logout', name: 'Sign out', icon: 'tabler:logout', color: 'error' },
        ]);

        // Writes an event down, the last one first
        const write = (event: string) => { log.value = [event, ...log.value].slice(0, 3); };

        // An entry without a route was chosen
        const onAction = (id: string) => {
            write(`action ${id}`);
            if (id === 'settings') settingsOpen.value = !settingsOpen.value;
        };

    // #endregion

    // #region API

        const documentedProps = [
            { property: 'collapsed', description: 'Folded (v-model:collapsed).', type: 'boolean', default: false, required: false },
            { property: 'wide', description: 'With the names (v-model:wide).', type: 'boolean', default: false, required: false },
            { property: 'drawer', description: 'The drawer of a phone is open (v-model:drawer).', type: 'boolean', default: false, required: false },
            { property: 'groups', description: 'Lists of entries, or { title, links, collapsible, closed }; a line between them.', type: '(NavigationLink[] | NavigationGroup)[]', default: '[]', required: false },
            { property: 'bottom', description: 'Entries at the bottom.', type: 'NavigationLink[]', default: '[]', required: false },
            { property: 'slim', description: 'Narrower, with lower entries.', type: 'boolean', default: false, required: false },
            { property: 'right', description: 'Stands on the right of the page.', type: 'boolean', default: false, required: false },
            { property: 'marker', description: 'Mark of the open page: fill, line or soft.', type: 'NavigationMarker', default: 'fill', required: false },
            { property: 'expandable', description: 'A button at the bottom shows the names (wide).', type: 'boolean', default: false, required: false },
            { property: 'mobile', description: 'On a narrow screen: drawer, bottom (a bar) or none (the sidebar stays).', type: 'NavigationMobile', default: 'none', required: false },
            { property: 'mobileWidth', description: 'Px: a window narrower than this is a phone.', type: 'number', default: 768, required: false },
            { property: 'mobileCount', description: 'Entries in the bar at the bottom (those with main, else the first ones).', type: 'number', default: 4, required: false },
            { property: 'contained', description: 'The drawer and the bar stay in the nearest positioned parent (a preview).', type: 'boolean', default: false, required: false },
            { property: 'openOnHover', description: 'Folded, and open only while the pointer or the focus is in it.', type: 'boolean', default: false, required: false },
            { property: 'overlay', description: 'Lies over the page instead of taking its space.', type: 'boolean', default: false, required: false },
            { property: 'locked', description: 'Nothing can be chosen now.', type: 'boolean', default: false, required: false },
            { property: 'lockedTip', description: 'Why it is locked (tooltip).', type: 'string', default: '', required: false },
            { property: 'blockWhileLoading', description: 'The other links wait while a page is loading.', type: 'boolean', default: false, required: false },
            { property: 'remember', description: 'A name under which this browser remembers what is folded, wide and open.', type: 'string', default: '', required: false },
            { property: 'shortcut', description: 'A letter: with Ctrl it folds and opens the sidebar, e.g. b.', type: 'string', default: '', required: false },
            { property: 'hideFromSearch', description: 'Its pages are not added to the runner (Ctrl+K).', type: 'boolean', default: false, required: false },
        ];

        const documentedLink = [
            { property: 'id', description: 'Names an action.', type: 'string', default: '', required: false },
            { property: 'name', description: 'The name.', type: 'string', default: '', required: true },
            { property: 'icon', description: 'Tabler:*.', type: 'string', default: '', required: true },
            { property: 'route', description: 'Where a link leads, also with ?query and #hash; https://… leads out of the app.', type: 'string', default: '', required: false },
            { property: 'newTab', description: 'Opens in a new tab.', type: 'boolean', default: '', required: false },
            { property: 'exact', description: 'Marked only on exactly that page, not on those under it.', type: 'boolean', default: '', required: false },
            { property: 'selected', description: 'Marked regardless of the page (an open panel).', type: 'boolean', default: '', required: false },
            { property: 'main', description: 'Stands in the bar at the bottom of a phone (default: the first ones).', type: 'boolean', default: '', required: false },
            { property: 'spinIcon', description: 'The icon turns a little on hover (settings).', type: 'boolean', default: '', required: false },
            { property: 'color', description: 'Of the icon and the name, e.g. error for signing out.', type: 'NavigationColor', default: '', required: false },
            { property: 'count', description: 'A number on the icon; at 0 there is none.', type: 'number', default: '', required: false },
            { property: 'dot', description: 'A dot on the icon: something new.', type: 'boolean', default: '', required: false },
            { property: 'countColor', description: 'Colour of the number and the dot (default: error).', type: 'NavigationColor', default: '', required: false },
            { property: 'disabled', description: 'Shown, but can not be chosen.', type: 'boolean', default: '', required: false },
            { property: 'tip', description: 'Tooltip, e.g. why it is disabled.', type: 'string', default: '', required: false },
            { property: 'children', description: 'Entries under it (one level).', type: 'NavigationLink[]', default: '', required: false },
        ];

        const documentedGroup = [
            { property: 'title', description: 'Shown when the names are.', type: 'string', default: '', required: false },
            { property: 'links', description: 'Its entries.', type: 'NavigationLink[]', default: '', required: true },
            { property: 'collapsible', description: 'The title opens and closes the group.', type: 'boolean', default: '', required: false },
            { property: 'closed', description: 'Closed at first.', type: 'boolean', default: '', required: false },
        ];

        const documentedEvents = [
            { method: 'action', description: 'An entry without a route was chosen.', parameters: [{ name: 'id', type: 'string', description: 'Its id, or its name when it has none.', required: true, default: '' }], returns: 'void' },
            { method: 'choose', description: 'Any entry is chosen: before action, and before a link is followed. event.preventDefault() stops it.', parameters: [
                { name: 'link', type: 'NavigationLink', description: 'The entry.', required: true, default: '' },
                { name: 'event', type: 'Event', description: 'The click.', required: true, default: '' },
            ], returns: 'void' },
        ];

        const documentedMethods = [
            { method: 'toggle', description: 'Folds or opens the sidebar; on a phone the drawer.', parameters: [], returns: 'void' },
            { method: 'openDrawer', description: 'Opens the drawer of a phone.', parameters: [], returns: 'void' },
            { method: 'closeDrawer', description: 'Closes it.', parameters: [], returns: 'void' },
        ];

        const documentedSlots = [
            { name: 'logo', description: 'On top. Gets mode: bar, or wide with room for the name of the app.' },
            { name: 'item', description: 'The inside of an entry, for all of them. Gets link, mode, active and loading.' },
            { name: 'user', description: 'Above the entries at the bottom, e.g. a picture of the user. Gets mode.' },
            { name: 'bottom', description: 'After the entries at the bottom. Gets mode.' },
            { name: 'trigger', description: 'The button that opens the drawer of a phone, when mobile is drawer. Gets open, toggle and attrs (v-bind them).' },
        ];

        const code = `<div class="flex h-dvh">
    <AppNavigation v-model:collapsed="collapsed" v-model:wide="wide" expandable remember="main" mobile="bottom" :groups="[
        [{ name: 'Home', icon: 'tabler:home', route: '/' }, { name: 'Courses', icon: 'tabler:books', route: '/courses' }],
        { title: 'Administration', links: [{ name: 'Users', icon: 'tabler:users', route: '/admin/users', count: 3 }] },
    ]" :bottom="[{ id: 'logout', name: 'Sign out', icon: 'tabler:logout', color: 'error' }]" @action="onAction">
        <template #logo><Logo class="size-12"/></template>
    </AppNavigation>
    <main class="grow pb-(--navigation-bottom)"><slot/></main>
</div>`;
        const codeChildren = `{ id: 'courses', name: 'Courses', icon: 'tabler:books', children: [
    { name: 'All', icon: 'tabler:list', route: '/courses' },
    { name: 'Mine', icon: 'tabler:user', route: '/courses?mine=1' },
] }`;
        const codeChoose = `<AppNavigation :groups="groups" @choose="(link, event) => { if (isUnsaved) event.preventDefault(); }"/>`;

        const pageSections = [
            { id: 'overview', title: 'Overview' },
            { id: 'basic-usage', title: 'Basic Usage' },
            { id: 'entries', title: 'Entries' },
            { id: 'phones', title: 'Phones' },
            { id: 'keyboard', title: 'Keyboard' },
            { id: 'live-example', title: 'Live Example' },
            { id: 'slots', title: 'Slots' },
            { id: 'events', title: 'Events' },
            { id: 'methods', title: 'Methods' },
            { id: 'props', title: 'Props' },
            { id: 'link', title: 'NavigationLink' },
        ];

    // #endregion
</script>

<template>
    <div class="flex gap-4">
        <DocsArticle title="AppNavigation">
            <template #header>
                <b>AppNavigation</b> is the app's menu: a sidebar of icons whose names slide out, or with the names beside them, that folds away. On a
                phone it is a drawer or a bar at the bottom.
            </template>

            <DocsArticleSection id="basic-usage" title="Basic Usage">
                <template #description>
                    Put it beside the page in the layout. An entry with <b>route</b> is a link, one without it emits <b>action</b> with its
                    <b>id</b>. The entry that fits the open page best is marked. While <b>AppPageLoading</b> shows a page loading, its link has a
                    spinner; with <b>blockWhileLoading</b> the others wait.
                </template>
                <DocsCodeExample eyebrow="Example" title="Basic usage" language="vue">{{ code }}</DocsCodeExample>
            </DocsArticleSection>

            <DocsArticleSection id="entries" title="Entries">
                <template #description>
                    An entry can have a number or a dot, a colour, and <b>children</b>: among the names they open under it, in the narrow bar in a
                    bubble beside it. <b>choose</b> is emitted before anything happens, so the app can stop it.
                </template>
                <DocsCodeExample eyebrow="Example" title="Entries under an entry" language="ts">{{ codeChildren }}</DocsCodeExample>
                <DocsCodeExample eyebrow="Example" title="Stopping a choice" language="vue">{{ codeChoose }}</DocsCodeExample>
            </DocsArticleSection>

            <DocsArticleSection id="phones" title="Phones">
                <template #description>
                    In a window narrower than <b>mobileWidth</b> the sidebar gives way to what <b>mobile</b> says. <b>drawer</b>: a button opens the menu
                    over the page; a click beside it, Escape or a finger closes it. <b>bottom</b>: the first entries (or those with <b>main</b>) stand at
                    the bottom, and More opens the drawer. The page keeps clear of that bar with <b>pb-(--navigation-bottom)</b>.
                </template>
            </DocsArticleSection>

            <DocsArticleSection id="keyboard" title="Keyboard">
                <ul class="list-disc pl-5 text-sm">
                    <li>⇑ and ⇓ go through the entries, Home and End to the first and the last one.</li>
                    <li>⇒ opens the entries under one, ⇐ closes them (in the bubble also Escape).</li>
                    <li>With <b>shortcut="b"</b> Ctrl+B folds and opens the sidebar, except where text is written.</li>
                    <li>The links are also in the runner (Ctrl+K), unless <b>hideFromSearch</b>.</li>
                </ul>
            </DocsArticleSection>

            <DocsArticleSection id="live-example" title="Live Example">
                <div class="grid grid-cols-1 @3xl/article:grid-cols-2 gap-4">
                    <DocsPanel icon="tabler:adjustments-horizontal" eyebrow="Playground" title="Controls" body-class="p-4">
                        <div class="flex flex-col gap-3">
                            <section class="grid grid-cols-2 items-end gap-2">
                                <h3 class="col-span-2 text-2xs uppercase tracking-ultrawide font-semibold opacity-60">Look</h3>
                                <InputsHelpersInputWrapper slim label="Marker" class="col-span-2">
                                    <template #input><ButtonsTabs v-model="marker" :tabs="tabsOf(MARKERS)" slim/></template>
                                </InputsHelpersInputWrapper>
                                <InputsHelpersInputWrapper slim label="Phone" class="col-span-2">
                                    <template #input><ButtonsTabs v-model="mobile" :tabs="tabsOf(MOBILES)" slim/></template>
                                </InputsHelpersInputWrapper>
                                <InputsCheckBox v-model="wide" slim label="Wide" name="navWide"/>
                                <InputsCheckBox v-model="slim" slim label="Slim" name="navSlim"/>
                                <InputsCheckBox v-model="right" slim label="Right" name="navRight"/>
                            </section>
                            <TextLine slim/>
                            <section class="grid grid-cols-2 items-end gap-2">
                                <h3 class="col-span-2 text-2xs uppercase tracking-ultrawide font-semibold opacity-60">Behaviour</h3>
                                <InputsCheckBox v-model="collapsed" slim label="Collapsed" name="navCollapsed"/>
                                <InputsCheckBox v-model="openOnHover" slim label="Open on hover" name="navHover"/>
                                <InputsCheckBox v-model="overlay" slim label="Overlay" name="navOverlay"/>
                                <InputsCheckBox v-model="locked" slim label="Locked" name="navLocked"/>
                            </section>
                        </div>
                    </DocsPanel>

                    <DocsPanel icon="tabler:test-pipe" eyebrow="Preview" title="Rendered Component" body-class="p-4">
                        <div class="relative flex w-full h-144 overflow-hidden rounded-lg border border-UI-bg-dark/10 dark:border-UI-bg-light/10" :class="{ 'flex-row-reverse': right }">
                            <AppNavigation v-model:collapsed="collapsed" v-model:wide="wide" expandable shortcut="b" :groups="groups" :bottom="bottom" :slim="slim" :right="right" :marker="marker"
                                :mobile="mobile" :mobile-width="99999" contained :open-on-hover="openOnHover" :overlay="overlay" :locked="locked" locked-tip="Locked" hide-from-search
                                @action="onAction" @choose="(link) => write(`choose ${link.name}`)">
                                <template #logo="{ mode }"><Logo :class="slim ? 'size-9' : 'size-12'" class="shrink-0"/><b v-if="mode === 'wide'" class="truncate">FooBar</b></template>
                            </AppNavigation>
                            <div class="flex-col-center grow gap-1 text-xs opacity-70">
                                <span>The page</span>
                                <span v-for="(line, index) in log" :key="index" class="font-mono">{{ line }}</span>
                            </div>
                        </div>
                    </DocsPanel>
                </div>
            </DocsArticleSection>

            <DocsArticleSection id="slots" title="Slots">
                <DocsSlotsTable :rows="documentedSlots"/>
            </DocsArticleSection>

            <DocsArticleSection id="events" title="Events">
                <DocsMethodsTable :rows="documentedEvents" title="Events"/>
            </DocsArticleSection>

            <DocsArticleSection id="methods" title="Methods">
                <DocsMethodsTable :rows="documentedMethods"/>
            </DocsArticleSection>

            <DocsArticleSection id="props" title="Props">
                <DocsPropsTable :rows="documentedProps"/>
            </DocsArticleSection>

            <DocsArticleSection id="link" title="NavigationLink">
                <template #description>An entry of <b>groups</b> and <b>bottom</b>, and a group with a title (<b>NavigationGroup</b>).</template>
                <DocsPropsTable :rows="documentedLink" title="NavigationLink"/>
                <DocsPropsTable :rows="documentedGroup" title="NavigationGroup"/>
            </DocsArticleSection>
        </DocsArticle>

        <DocsOnThisPage :sections="pageSections"/>
    </div>
</template>
