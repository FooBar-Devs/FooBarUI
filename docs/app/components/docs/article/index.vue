<script lang="ts" setup>
    const props = withDefaults(defineProps<{
        title: string;
        // shows the title as a component tag (<Title>); turn off for non-component pages such as guidelines
        tag?: boolean;
        // icon in front of the title; default: the current page's icon from the docs navigation
        icon?: string;
    }>(), {
        tag: true,
    });

    // icon of the current page, taken from the docs navigation
    const route = useRoute();
    const icon = computed(() => props.icon ?? findDocsItem(route.path)?.icon);
    // version of the documented component, guide or helper (utils/componentVersions.ts), when the nav item names one
    const version = computed(() => docsItemVersion(findDocsItem(route.path)));
    const wip = computed(() => docsItemWip(findDocsItem(route.path)));
    const versionKind = computed(() => {
        const item = findDocsItem(route.path);
        return item?.guide ? 'Guide' : item?.helper ? 'Helper' : 'Component';
    });
</script>

<template>
    <article class="@container/article flex flex-col flex-1 min-w-0 gap-4 text-sm">
        <!-- a size container: page grids stack by the article width (@3xl/article:…), not the viewport -->

        <header id="overview" class="flex flex-col gap-2">
            <div class="flex flex-wrap items-center gap-2">
                <TextMark color="primary" outline :uppercase="false">
                    <Icon v-if="icon" :name="icon" class="text-base"/>
                    <span class="text-xs">
                        <template v-if="tag">&lt;{{ title }}&gt;</template>
                        <template v-else>{{ title }}</template>
                    </span>
                </TextMark>
                <TextMark v-if="version" :uppercase="false" tabindex="0"
                    :aria-label="`${versionKind} version ${version.version}, since app ${version.since}`"
                    v-tip="`${versionKind} version · since app ${version.since}`">
                    <span class="text-xs font-mono tabular-nums">v{{ version.version }}</span>
                </TextMark>
                <DocsWipMark v-if="wip"/>
            </div>
            <p class="text-justify">
                <slot name="header"/>
            </p>

            <!-- WORK IN PROGRESS: what is still open -->
            <div v-if="wip" class="flex items-start gap-2 p-3 rounded-lg text-xs bg-UI-warning-light/10 dark:bg-UI-warning-dark/10
                    border border-UI-warning-light/25 dark:border-UI-warning-dark/25">
                <Icon name="tabler:barrier-block" aria-hidden="true" class="shrink-0 text-base text-UI-warning-light dark:text-UI-warning-dark"/>
                <div class="flex flex-col gap-1 min-w-0">
                    <p>Work in progress: added from Educoder, not reviewed in detail yet. Props and looks may still change.</p>
                    <slot name="wip"/>
                </div>
            </div>
        </header>

        <slot/>
    </article>
</template>
