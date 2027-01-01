<script setup lang="ts">
    const groups: NavigationLink[][] = [
        [
            { name: 'Navigation', icon: 'tabler:layout-sidebar', route: '/components/app/navigation' },
            { name: 'Page Panels', icon: 'tabler:arrows-maximize', route: '/components/app/pagepanels' },
            { name: 'Page Loading', icon: 'tabler:loader', route: '/components/app/pageloading' },
        ],
        [{ name: 'Disabled', icon: 'tabler:lock', route: '/components', disabled: true, tip: 'Not available' }],
    ];
    const collapsed = ref(false);
    const openOnHover = ref(false);
    const overlay = ref(false);
    const locked = ref(false);
    const settingsOpen = ref(false);
    const lastAction = ref('');
    const bottom = computed<NavigationLink[]>(() => [
        { id: 'settings', name: 'Settings', icon: 'tabler:settings', spinIcon: true, selected: settingsOpen.value },
        { id: 'logout', name: 'Sign out', icon: 'tabler:logout' },
    ]);
    // An entry without a route was chosen
    const onAction = (id: string) => {
        lastAction.value = id;
        if (id === 'settings') settingsOpen.value = !settingsOpen.value;
    };

    const documentedProps = [
        { property: 'collapsed', description: 'Folded (v-model:collapsed).', type: 'boolean', default: false, required: false },
        { property: 'groups', description: 'Links from the top, a line between groups.', type: 'NavigationLink[][]', default: '[]', required: false },
        { property: 'bottom', description: 'Entries at the bottom.', type: 'NavigationLink[]', default: '[]', required: false },
        { property: 'openOnHover', description: 'Folded, and open only while the pointer is on it.', type: 'boolean', default: false, required: false },
        { property: 'overlay', description: 'Lies over the page instead of taking its space.', type: 'boolean', default: false, required: false },
        { property: 'locked', description: 'Nothing can be chosen now.', type: 'boolean', default: false, required: false },
        { property: 'lockedTip', description: 'Why it is locked (tooltip)', type: 'string', default: '', required: false },
    ];

    const documentedEvents = [
        { method: 'action', description: 'An entry without a route was chosen.', parameters: [{ name: 'id', type: 'string', description: 'Its id, or its name when it has none.', required: true, default: '' }], returns: 'void' },
    ];

    const documentedSlots = [
        { name: 'logo', description: 'On top, as wide as the bar.' },
        { name: 'bottom', description: 'After the bottom entries.' },
    ];

    const pageSections = [
        { id: 'overview', title: 'Overview' },
        { id: 'basic-usage', title: 'Basic Usage' },
        { id: 'live-example', title: 'Live Example' },
        { id: 'slots', title: 'Slots' },
        { id: 'events', title: 'Events' },
        { id: 'props', title: 'Props' },
    ];

    const code = `<div class="flex h-dvh">
    <AppNavigation v-model:collapsed="collapsed" :groups="[
        [{ name: 'Home', icon: 'tabler:home', route: '/' }, { name: 'Courses', icon: 'tabler:books', route: '/courses' }],
        [{ name: 'Users', icon: 'tabler:users', route: '/admin/users' }],
    ]" :bottom="[{ id: 'logout', name: 'Sign out', icon: 'tabler:logout' }]" @action="onAction">
        <template #logo><Logo class="size-12"/></template>
    </AppNavigation>
    <main class="grow"><slot/></main>
</div>`;
</script>

<template>
    <div class="flex gap-4">
        <DocsArticle title="AppNavigation">
            <template #header>
                <b>AppNavigation</b> is the app's menu in a sidebar that folds away: icons whose names slide out on hover and focus, groups
                with a line between them, and entries at the bottom.
            </template>
            <template #wip>
                <ul class="list-disc pl-4">
                    <li>There is no version for phones yet (a drawer or a bottom bar).</li>
                    <li>A sidebar that opens on hover can't be opened with the keyboard except by its collapse button.</li>
                </ul>
            </template>

            <DocsArticleSection id="basic-usage" title="Basic Usage">
                <template #description>
                    Put it beside the page in the layout. An entry with <b>route</b> is a link, one without it emits <b>action</b> with its
                    <b>id</b>. While <b>AppPageLoading</b> shows a page loading, its link has a spinner and the others wait.
                </template>
                <DocsCodeExample eyebrow="Example" title="Basic usage" language="vue">{{ code }}</DocsCodeExample>
            </DocsArticleSection>

            <DocsArticleSection id="live-example" title="Live Example">
                <div class="grid grid-cols-1 @3xl/article:grid-cols-2 gap-4">
                    <DocsPanel icon="tabler:adjustments-horizontal" eyebrow="Playground" title="Controls" body-class="p-4">
                        <div class="grid grid-cols-2 gap-2">
                            <InputsCheckBox v-model="collapsed" slim label="Collapsed" name="navCollapsed"/>
                            <InputsCheckBox v-model="openOnHover" slim label="Open on hover" name="navHover"/>
                            <InputsCheckBox v-model="overlay" slim label="Overlay" name="navOverlay"/>
                            <InputsCheckBox v-model="locked" slim label="Locked" name="navLocked"/>
                        </div>
                    </DocsPanel>

                    <DocsPanel icon="tabler:test-pipe" eyebrow="Preview" title="Rendered Component" body-class="p-4">
                        <div class="relative flex w-full h-112 overflow-hidden rounded-lg border border-UI-bg-dark/10 dark:border-UI-bg-light/10">
                            <AppNavigation v-model:collapsed="collapsed" :groups="groups" :bottom="bottom" :open-on-hover="openOnHover" :overlay="overlay"
                                :locked="locked" locked-tip="Locked" @action="onAction">
                                <template #logo><Logo class="size-12"/></template>
                            </AppNavigation>
                            <div class="flex-center grow text-xs opacity-70">{{ lastAction ? `action: ${lastAction}` : 'The page' }}</div>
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

            <DocsArticleSection id="props" title="Props">
                <DocsPropsTable :rows="documentedProps"/>
            </DocsArticleSection>
        </DocsArticle>

        <DocsOnThisPage :sections="pageSections"/>
    </div>
</template>
