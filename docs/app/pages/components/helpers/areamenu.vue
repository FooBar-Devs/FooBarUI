<script setup lang="ts">
    // #region DEMO

        const START_ROWS = ['Apples', 'Bread', 'Coffee'];

        const rows = ref([...START_ROWS]);
        const withRows = ref(true);
        const lastPlace = ref('');
        let added = 0;

        // The menu of the area; it knows where it was opened
        const areaMenu = (place: AreaMenuPlace): ContextMenuItem[] => {
            lastPlace.value = `x ${Math.round(place.x)}, y ${Math.round(place.y)}, row ${place.index}, insert at ${place.insertAt}`;
            return [
                { label: 'Insert here', icon: 'tabler:row-insert-bottom', action: () => { rows.value.splice(place.insertAt, 0, `New ${++added}`); } },
                { label: 'Reset the list', icon: 'tabler:restore', color: 'warning', action: () => { rows.value = [...START_ROWS]; } },
            ];
        };

        // The menu of one row
        const rowMenu = (row: string): ContextMenuItem[] => [
            { label: `Remove ${row}`, icon: 'tabler:trash', color: 'error', action: () => { rows.value = rows.value.filter((own) => own !== row); } },
        ];

    // #endregion

    // #region API TABLES

        const documentedFunctions = [
            { method: 'v-area-menu', description: 'Directive: the menu of everything in the element that has no menu of its own. Also opens with a long press and, as the element can then be focused, with the Menu key / Shift+F10. An empty list keeps the browser menu.', parameters: [
                { name: 'value', type: 'AreaMenuSource | { items: AreaMenuSource; label?: string; rows?: boolean } | null', description: 'The items, or an object with the items, the accessible name of the menu, and rows: false to keep the items out of the menus of the rows.', required: true, default: '' },
            ], returns: '' },
            { method: 'openAreaMenu(event, source, options?)', description: 'The same from a contextmenu event handler on the area. Long press, focus and the items in the menus of the rows come only with the directive.', parameters: [
                { name: 'event', type: 'MouseEvent', description: 'The contextmenu event.', required: true, default: '' },
                { name: 'source', type: 'ContextMenuItem[] | ((place: AreaMenuPlace) => ContextMenuItem[])', description: 'The items, or a function that gives them for the place of the click.', required: true, default: '' },
                { name: 'options', type: 'ContextMenuOptions', description: 'As for openContextMenu.', required: false, default: '{}' },
            ], returns: 'boolean (whether the menu opened)' },
        ];

        const documentedPlace = [
            { property: 'x, y', description: 'Pixels from the top left corner of the area, with what is scrolled away.', type: 'number', default: '-', required: true },
            { property: 'row', description: 'The row under the pointer, or the nearest one. null without rows, or when the area itself is focused.', type: 'HTMLElement | null', default: '-', required: true },
            { property: 'index', description: 'Its place among the rows; -1 without one.', type: 'number', default: '-', required: true },
            { property: 'insertAt', description: 'The index a new row would get here: before or after the row, by the half that was clicked.', type: 'number', default: '-', required: true },
        ];

        const browserMenuRows = [
            { where: 'Text fields and editors', why: 'Paste, spelling' },
            { where: 'Selected text', why: 'Copy, search' },
            { where: 'Links', why: 'Open in a new tab, copy the address' },
            { where: 'Images and videos', why: 'Save, copy' },
            { where: 'A part with data-no-area-menu', why: 'Anything you leave out yourself' },
            { where: 'Shift + right click', why: 'Anywhere, also on rows with their own menu' },
        ];

    // #endregion

    const pageSections = [
        { id: 'overview', title: 'Overview' },
        { id: 'basic-usage', title: 'Basic Usage' },
        { id: 'place', title: 'Place of the Click' },
        { id: 'browser-menu', title: 'Browser Menu' },
        { id: 'functions', title: 'Functions' },
        { id: 'area-menu-place', title: 'AreaMenuPlace' },
    ];

    const code = {
        basic: `<ul v-area-menu="() => [{ label: 'New item', icon: 'tabler:plus', action: create }]">
    <li v-for="item in items" :key="item.id" v-context-menu="() => menuOf(item)">…</li>
</ul>

<!-- a name for screen readers; the rows keep only their own items -->
<ul v-area-menu="{ items: listMenu, label: 'List', rows: false }">…</ul>`,
        place: `<ul v-area-menu="(place) => [{ label: 'Insert here', action: () => items.splice(place.insertAt, 0, newItem()) }]">
    <li v-for="item in items" :key="item.id" data-area-row>…</li>
    <li>Total: {{ total }}</li>
</ul>`,
        browser: `<div v-area-menu="menu">
    <pre data-no-area-menu>…</pre>
</div>`,
    };
</script>

<template>
    <div class="flex gap-4">
        <DocsArticle title="openAreaMenu" :tag="false">
            <template #header>
                <b>v-area-menu</b> and <b>openAreaMenu</b> give a whole area, such as a list or a card, a
                <NuxtLink to="/components/feedback/contextmenu" class="underline">context menu</NuxtLink>. Rows can have their own
                menu, and the browser's menu stays where it is more useful.
            </template>

            <DocsArticleSection id="basic-usage" title="Basic Usage">
                <template #description>
                    Put <b>v-area-menu</b> on the area. It opens with a right click, a long press on a phone or a tablet, and
                    Shift+F10 when the area is focused. The menu of a row with <b>v-context-menu</b> ends with the items of the area;
                    a row without a menu opens the one of the area.
                </template>
                <DocsCodeExample eyebrow="Example" title="Basic usage" language="html">{{ code.basic }}</DocsCodeExample>
                <div class="flex flex-wrap items-start gap-4">
                    <div class="flex flex-col gap-2 w-full max-w-sm min-h-48 p-3 rounded-lg border border-dashed border-UI-bg-dark/25 dark:border-UI-bg-light/25"
                        v-area-menu="{ items: areaMenu, label: 'Shopping list', rows: withRows }">
                        <div v-for="row in rows" :key="row" data-area-row v-context-menu="() => rowMenu(row)"
                            class="px-3 py-1.5 rounded-md text-xs bg-UI-bg-dark/5 dark:bg-UI-bg-light/5">
                            {{ row }}
                        </div>
                        <p class="text-xs opacity-60">Right-click a row, the empty part, or this <NuxtLink to="/components/feedback/contextmenu" class="underline">link</NuxtLink>.</p>
                    </div>
                    <InputsCheckBox slim v-model="withRows" name="areaMenuRows" label="Area items in the menus of rows"/>
                </div>
                <p class="text-xs opacity-60 font-mono">last place: {{ lastPlace || '-' }}</p>
            </DocsArticleSection>

            <DocsArticleSection id="place" title="Place of the Click">
                <template #description>
                    A function gets the place of the click, for items such as Insert here. The rows are the children of the area; when it
                    has other children too, or the rows are deeper, mark the rows with <b>data-area-row</b>.
                </template>
                <DocsCodeExample eyebrow="Example" title="Insert here" language="html">{{ code.place }}</DocsCodeExample>
            </DocsArticleSection>

            <DocsArticleSection id="browser-menu" title="Browser Menu">
                <template #description>In these places the browser's own menu opens instead of the one of the area.</template>
                <div class="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-xs">
                    <template v-for="row in browserMenuRows" :key="row.where">
                        <span class="font-semibold whitespace-nowrap">{{ row.where }}</span>
                        <span class="opacity-80">{{ row.why }}</span>
                    </template>
                </div>
                <DocsCodeExample eyebrow="Example" title="Leaving a part out" language="html">{{ code.browser }}</DocsCodeExample>
            </DocsArticleSection>

            <DocsArticleSection id="functions" title="Functions">
                <DocsMethodsTable :rows="documentedFunctions" title="Functions"/>
            </DocsArticleSection>

            <DocsArticleSection id="area-menu-place" title="AreaMenuPlace">
                <template #description>What a function in <b>v-area-menu</b> or <b>openAreaMenu</b> gets.</template>
                <DocsPropsTable :rows="documentedPlace" title="AreaMenuPlace"/>
            </DocsArticleSection>
        </DocsArticle>

        <DocsOnThisPage :sections="pageSections"/>
    </div>
</template>
