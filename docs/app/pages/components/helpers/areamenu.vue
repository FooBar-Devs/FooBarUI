<script setup lang="ts">
    const items = ref([1, 2]);
    const areaMenu: ContextMenuItem[] = [{ label: 'New row', icon: 'tabler:plus', action: () => { items.value.push((items.value.at(-1) ?? 0) + 1); } }];
    // The menu of one row
    const rowMenu = (item: number): ContextMenuItem[] => [
        { label: `Remove row ${item}`, icon: 'tabler:trash', color: 'error', action: () => { items.value = items.value.filter((own) => own !== item); } },
    ];

    const documentedFunctions = [
        { method: 'openAreaMenu(event, source, options?)', description: 'Opens the menu unless the click was in a text field.', parameters: [{ name: 'event', type: 'MouseEvent', description: 'The contextmenu event.', required: true, default: '' }, { name: 'source', type: 'ContextMenuSource', description: 'The items, or a function that gives them.', required: true, default: '' }, { name: 'options', type: 'ContextMenuOptions', description: 'As for openContextMenu.', required: false, default: '{}' }], returns: 'void' },
    ];

    const pageSections = [
        { id: 'overview', title: 'Overview' },
        { id: 'basic-usage', title: 'Basic Usage' },
        { id: 'functions', title: 'Functions' },
    ];

    const code = `<ul @contextmenu="openAreaMenu($event, [{ label: 'New item', icon: 'tabler:plus', action: create }])">
    <li v-for="item in items" v-context-menu="() => menuOf(item)">…</li>
</ul>`;
</script>

<template>
    <div class="flex gap-4">
        <DocsArticle title="openAreaMenu" :tag="false">
            <template #header>
                <b>openAreaMenu</b> opens a context menu on the empty part of an area, such as a list or a card. Text fields in it keep the
                browser's own menu.
            </template>

            <DocsArticleSection id="basic-usage" title="Basic Usage">
                <template #description>
                    Call it in the area's <b>contextmenu</b> event. Rows with their own <b>v-context-menu</b> stop the event first.
                </template>
                <DocsCodeExample eyebrow="Example" title="Basic usage" language="vue">{{ code }}</DocsCodeExample>
                <div class="flex flex-col gap-2 w-full max-w-sm min-h-36 p-3 rounded-lg border border-dashed border-UI-bg-dark/25 dark:border-UI-bg-light/25"
                    @contextmenu="openAreaMenu($event, areaMenu)">
                    <div v-for="item in items" :key="item" v-context-menu="() => rowMenu(item)" class="px-3 py-1.5 rounded-md text-xs bg-UI-bg-dark/5 dark:bg-UI-bg-light/5">Row {{ item }}</div>
                    <p class="text-xs opacity-60">Right-click a row, then the empty part.</p>
                </div>
            </DocsArticleSection>

            <DocsArticleSection id="functions" title="Functions">
                <DocsMethodsTable :rows="documentedFunctions" title="Functions"/>
            </DocsArticleSection>
        </DocsArticle>

        <DocsOnThisPage :sections="pageSections"/>
    </div>
</template>
