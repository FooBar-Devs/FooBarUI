<!-- @version 2.4.9 (AppVersionHistoryDialog, see utils/componentVersions.ts) -->
<script lang="ts">
    // icon and colour per change type (module-level: built once). Accent tokens go light/dark like everywhere else: a
    // theme writes only the current mode's accents, so the other mode's variable is stale and would not follow the theme
    const CHANGE_STYLE: Record<VersionChange['type'], { icon: string; color: string }> = {
        new:         { icon: 'tabler:circle-plus',      color: 'text-UI-confirm-light dark:text-UI-confirm-dark' },
        fix:         { icon: 'tabler:bug',              color: 'text-UI-error-light dark:text-UI-error-dark' },
        improvement: { icon: 'tabler:circle-arrow-up',  color: 'text-UI-primary-light dark:text-UI-primary-dark' },
    };

    // the lines are drawn in pieces that meet and overlap, so their colours are opaque (mixed with the background), and all
    // are borders: at a fractional zoom a border and a filled box of the same width can come out a pixel apart
    const MAIN_LINE = `border-[color-mix(in_srgb,var(--color-UI-bg-dark)_25%,var(--color-UI-bg-light))]
        dark:border-[color-mix(in_srgb,var(--color-UI-bg-light)_25%,var(--color-UI-bg-dark))]`;
    const BRANCH_LINE = `border-[color-mix(in_srgb,var(--color-UI-primary-light)_55%,var(--color-UI-bg-light))]
        dark:border-[color-mix(in_srgb,var(--color-UI-primary-dark)_55%,var(--color-UI-bg-dark))]`;
    const CHANGE_LINE = `border-[color-mix(in_srgb,currentColor_55%,var(--color-UI-bg-light))]
        dark:border-[color-mix(in_srgb,currentColor_55%,var(--color-UI-bg-dark))]`;

    // the order of the groups and tabs
    const CHANGE_TYPES = ['new', 'improvement', 'fix'] as const;

    // 'InputsDate 1.1.0: text' ⇒ the component with its version, and the text
    const COMPONENT_PREFIX = /^((?:[A-Z]\w+|\w+ Guidelines) \d+\.\d+\.\d+): ([\s\S]+)$/;
</script>

<script setup lang="ts">
    // The releases on a timeline, newest first: vertical beside the notes, on small windows horizontal above them (the
    // wheel, dragging and the arrow keys move it). The earlier versions of a release are a branch of it that opens and
    // closes. A release shows all its changes, each earlier version its own
    import type { ComponentPublicInstance } from 'vue';
    import { appReleases, appVersion, changeText, commitDate, formatHistoryDate } from '../../utils/versionHistory';

    const { visible, close } = useVersionHistory();
    const { t } = useI18n();

    const BRANCH_MS = 300;  // opening and closing the earlier versions (the transition in the style)
    const DRAG_START = 5;   // px the mouse moves before a press becomes a drag (less is a click)

    const panelRef = useTemplateRef<HTMLElement>('panel');
    const closeRef = useTemplateRef<ComponentPublicInstance>('closeButton');
    const timelineRef = useTemplateRef<HTMLElement>('timeline');

    const query = ref('');
    const selectedVersion = ref('');    // '' = the newest version found
    const selectedTab = ref<string>('all');
    const isCollapsed = ref(false);     // the timeline is hidden, the notes have all the space

    // #region VERSIONS

        // releases with the changes shown in this build (dev-only lines in development)
        const entries = computed(() => appReleases()
            .map((entry) => ({
                ...entry,
                commits: entry.commits ?? [],
                changes: entry.changes.filter((change) => !change.dev || import.meta.dev),
            }))
            .filter((entry) => entry.changes.length || entry.commits.length));

        // A release and its earlier versions (newest first), each of those with its own changes
        const versionsOf = (entry: (typeof entries.value)[number]) => {
            const own = entry.commits.find((commit) => commit.version === entry.version);
            const first = entry.commits[0]?.version;
            return {
                main: {
                    version: entry.version,
                    release: entry.version,
                    main: true,
                    date: own?.date ?? entry.date,
                    commit: own,
                    changes: entry.changes,
                    commits: entry.commits.filter((commit) => commit.message),
                    range: first && first !== entry.version ? `${first} – ${entry.version}` : '',
                },
                earlier: entry.commits.filter((commit) => commit.version && commit !== own).reverse().map((commit) => ({
                    version: commit.version!,
                    release: entry.version,
                    main: false,
                    date: commit.date,
                    commit,
                    changes: entry.changes.filter((change) => change.version === commit.version),
                    commits: [] as VersionCommit[],
                    range: '',
                })),
            };
        };

        // Lower case without diacritics, so "ceskanje" finds "češkanje"
        const plain = (text: string) => text.toLowerCase().replaceAll('đ', 'd').normalize('NFD').replace(/[\u0300-\u036f]/g, '');

        // what is searched for; "v1.2" finds the version 1.2
        const searched = computed(() => plain(query.value.trim()).replace(/^v(?=\d)/, ''));

        // the releases with what the search finds in them; a version found by its number keeps all its changes
        const results = computed(() => {
            const text = searched.value;
            const releases = entries.value.map(versionsOf);
            if (!text) return releases;
            const inChange = (change: VersionChange) => plain(changeText(change)).includes(text);
            const inCommit = (commit?: VersionCommit) => !!commit && plain(`${commit.hash} ${commit.message ?? ''}`).includes(text);
            return releases.flatMap(({ main, earlier }) => {
                const found = earlier
                    .filter((point) => point.version.startsWith(text) || inCommit(point.commit) || point.changes.some(inChange))
                    .map((point) => point.version.startsWith(text) ? point : { ...point, changes: point.changes.filter(inChange) });
                if (main.version.startsWith(text)) return [{ main, earlier: found }];
                const changes = main.changes.filter(inChange);
                const commits = main.commits.filter(inCommit);
                if (!found.length && !changes.length && !commits.length) return [];
                // only the number of an earlier version was found: the release around it stays whole
                return [{ main: changes.length || commits.length ? { ...main, changes, commits } : main, earlier: found }];
            });
        });

        // the releases whose earlier versions show; a search shows all it finds
        const openReleases = ref(new Set<string>());

        // Whether the earlier versions of a release show
        const isOpen = (version: string) => !!searched.value || openReleases.value.has(version);

        // the points of the timeline, newest first, with what the lines between them need.
        // month: on the first release of a month
        const points = computed(() => results.value.flatMap(({ main, earlier }, index, list) => {
            const month = main.date.slice(0, 7);
            const open = earlier.length > 0 && isOpen(main.version);
            const isLast = index === list.length - 1;
            return [
                {
                    ...main,
                    earlier: earlier.length,
                    open,
                    isLast,
                    branchStart: false,
                    branchEnd: false,
                    month: list[index - 1]?.main.date.slice(0, 7) !== month ? formatHistoryDate(month) : '',
                },
                ...(open ? earlier : []).map((point, place) => ({
                    ...point,
                    earlier: 0,
                    open: false,
                    isLast,
                    branchStart: place === 0,
                    branchEnd: place === earlier.length - 1,
                    month: '',
                })),
            ];
        }));

        // the shown version: the picked one, else the one whose number or commit is in the search, else the newest
        const active = computed(() => points.value.find((point) => point.version === selectedVersion.value)
            ?? points.value.find((point) => searched.value
                && (point.version === searched.value || (!point.main && point.commit?.hash === searched.value)))
            ?? points.value[0]);

        // How many changes of a type a version has
        const countOf = (entry: { changes: VersionChange[] }, type: VersionChange['type']) =>
            entry.changes.filter((change) => change.type === type).length;

    // #endregion

    // #region TIMELINE

        const isVertical = useMediaQuery('(min-width: 1024px)');    // the lg: classes of the template

        // Moves the timeline so the picked version is in its middle
        const showActive = (behavior: ScrollBehavior) => {
            const timeline = timelineRef.value;
            const point = timeline?.querySelector<HTMLElement>('[aria-current="true"]')?.closest('li');
            if (!timeline || !point) return;
            const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
            timeline.scrollTo({
                left: point.offsetLeft - (timeline.clientWidth - point.offsetWidth) / 2,
                top: point.offsetTop - (timeline.clientHeight - point.offsetHeight) / 2,
                behavior: reduced ? 'auto' : behavior,
            });
        };

        // The mouse wheel moves the horizontal one sideways (the vertical one scrolls by itself)
        const scrollByWheel = (event: WheelEvent) => {
            const timeline = timelineRef.value;
            if (!timeline || isVertical.value || event.ctrlKey || timeline.scrollWidth <= timeline.clientWidth) return;
            event.preventDefault();
            const delta = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY;
            // some browsers count in lines instead of pixels
            timeline.scrollBy({ left: event.deltaMode === WheelEvent.DOM_DELTA_LINE ? delta * 32 : delta });
        };

        // dragging with the mouse (touch scrolls by itself)
        const dragging = ref(false);
        let press: { x: number; y: number; left: number; top: number } | null = null;

        // Remembers where the press started
        const startDrag = (event: PointerEvent) => {
            dragging.value = false;
            const timeline = timelineRef.value;
            if (event.pointerType !== 'mouse' || event.button !== 0 || !timeline) return;
            // a press on the scrollbar moves the scrollbar
            const box = timeline.getBoundingClientRect();
            if (event.clientX - box.left > timeline.clientWidth || event.clientY - box.top > timeline.clientHeight) return;
            press = { x: event.clientX, y: event.clientY, left: timeline.scrollLeft, top: timeline.scrollTop };
        };

        // Moves the timeline with the mouse
        useEventListener('pointermove', (event: PointerEvent) => {
            if (!press || !timelineRef.value) return;
            const x = event.clientX - press.x;
            const y = event.clientY - press.y;
            if (Math.abs(isVertical.value ? y : x) > DRAG_START) dragging.value = true;
            if (dragging.value) timelineRef.value.scrollTo({ left: press.left - x, top: press.top - y });
        });

        // Ends the drag
        useEventListener(['pointerup', 'pointercancel'], () => {
            press = null;
            // the click of this release still has to see that it was a drag
            setTimeout(() => { dragging.value = false; });
        });

        // Picks a version, unless the press was a drag
        const pick = (version: string) => {
            if (!dragging.value) selectedVersion.value = version;
        };

        // only opening and closing is animated: a search changes the points at once
        const animating = ref(false);
        let animationTimer: ReturnType<typeof setTimeout> | undefined;

        // Animates the change of the branches that follows; then (the points are in their places) runs the callback
        const animateBranches = (then: () => void) => {
            animating.value = true;
            clearTimeout(animationTimer);
            animationTimer = setTimeout(() => {
                animating.value = false;
                then();
            }, BRANCH_MS + 50);
        };

        onBeforeUnmount(() => clearTimeout(animationTimer));

        // Shows or hides the earlier versions of a release. One of them was picked: hiding picks the release
        const toggleRelease = (version: string, open = !openReleases.value.has(version)) => {
            if (dragging.value) return;
            // the opened branch moves into view; a long one starts at its release
            animateBranches(() => {
                if (!open) return;
                const first = points.value.findIndex((point) => point.version === version);
                const items = timelineRef.value?.querySelectorAll('li');
                const behavior = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
                const last = items?.[first + (points.value[first]?.earlier ?? 0)];
                const timeline = timelineRef.value;
                if (!last || !items?.[first] || !timeline) return;
                const isLong = isVertical.value
                    ? last.offsetTop + last.offsetHeight - items[first].offsetTop > timeline.clientHeight
                    : last.offsetLeft + last.offsetWidth - items[first].offsetLeft > timeline.clientWidth;
                if (isLong) items[first].scrollIntoView({ block: 'start', inline: 'start', behavior });
                else last.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior });
            });
            if (open) openReleases.value.add(version);
            else openReleases.value.delete(version);
            if (!open && active.value?.release === version) selectedVersion.value = version;
        };

        // the releases that have earlier versions, for the button that opens and closes all of them
        const branches = computed(() => results.value.filter(({ earlier }) => earlier.length).map(({ main }) => main.version));
        const allCollapsed = computed(() => !openReleases.value.size);
        const toggleAllLabel = computed(() => t(allCollapsed.value ? 'versionHistory.showAllVersions' : 'versionHistory.hideAllVersions'));

        // Shows or hides the earlier versions of all releases; the picked one stays in view
        const toggleAll = (open: boolean) => {
            animateBranches(() => showActive('smooth'));
            if (!open && active.value && !active.value.main) selectedVersion.value = active.value.release;
            openReleases.value = new Set(open ? branches.value : []);
        };

        // Arrow keys along the line, Home and End move through the versions (one Tab stop); the arrows across it open and
        // close the earlier versions
        const moveSelection = async (event: KeyboardEvent) => {
            const point = active.value;
            if (!point) return;
            const list = points.value;
            const index = list.findIndex((entry) => entry.version === point.version);
            const [back, forward, hide, show] = isVertical.value
                ? ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']
                : ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'];
            if (event.key === hide || event.key === show) {
                event.preventDefault();
                if (searched.value || (event.key === show && !point.earlier)) return;
                toggleRelease(point.release, event.key === show);
                await nextTick();
                timelineRef.value?.querySelector<HTMLElement>('[aria-current="true"]')?.focus({ preventScroll: true });
                return;
            }
            const next = { [back!]: index - 1, [forward!]: index + 1, Home: 0, End: list.length - 1 }[event.key];
            if (next === undefined) return;
            event.preventDefault();
            selectedVersion.value = list[Math.max(0, Math.min(next, list.length - 1))]?.version ?? '';
            await nextTick();
            timelineRef.value?.querySelector<HTMLElement>('[aria-current="true"]')?.focus({ preventScroll: true });
        };

    // #endregion

    // #region CONTENT

        // all changes, one type, or the commits; only what the version has
        const tabs = computed(() => {
            const entry = active.value;
            if (!entry) return [];
            return [
                ...(entry.changes.length ? [{ value: 'all', label: `${t('versionHistory.all')} (${entry.changes.length})` }] : []),
                ...CHANGE_TYPES.filter((type) => countOf(entry, type)).map((type) => ({
                    value: type,
                    label: `${t(`versionHistory.groups.${type}`)} (${countOf(entry, type)})`,
                    icon: CHANGE_STYLE[type].icon,
                })),
                ...(entry.commits.length ? [{
                    value: 'commits',
                    label: `${t('versionHistory.commitList')} (${entry.commits.length})`,
                    icon: 'tabler:git-commit',
                }] : []),
            ];
        });

        // the picked tab, while the version has it
        const activeTab = computed(() => tabs.value.some((tab) => tab.value === selectedTab.value)
            ? selectedTab.value
            : tabs.value[0]?.value ?? 'all');

        // the shown changes by type, each split into the component it is about and the text
        const groups = computed(() => CHANGE_TYPES
            .filter((type) => activeTab.value === 'all' || activeTab.value === type)
            .map((type) => ({
                type,
                changes: (active.value?.changes ?? []).filter((change) => change.type === type).map((change) => {
                    const text = changeText(change);
                    const match = text.match(COMPONENT_PREFIX);
                    return {
                        key: text,
                        dev: change.dev,
                        version: active.value?.main && change.version !== active.value.version ? change.version : '',
                        component: match?.[1] ?? '',
                        text: match?.[2] ?? text,
                    };
                }),
            }))
            .filter((group) => group.changes.length));

    // #endregion

    // every opening starts at the newest release, with its earlier versions shown
    watch(visible, async (open) => {
        if (!open) return;
        query.value = '';
        selectedVersion.value = '';
        selectedTab.value = 'all';
        openReleases.value = new Set(entries.value.slice(0, 1).map((entry) => entry.version));
        await nextTick();
        showActive('auto');
    });

    // the picked version moves to the middle; a search or the other layout changes the points around it
    watch(() => active.value?.version, () => showActive('smooth'), { flush: 'post' });
    watch([results, isVertical, isCollapsed], () => showActive('auto'), { flush: 'post' });

    // focus in / back, Escape and the Tab trap (focus starts on the close button)
    useDialog(panelRef, visible, close, { initialFocus: () => closeRef.value?.$el as HTMLElement | undefined });
</script>

<template>
    <Transition name="blur-fade">
        <!-- BACKDROP: a click on it (not on the panel) closes -->
        <div v-if="visible" class="fixed inset-0 z-1000 flex-center p-4 backdrop-blur-sm bg-UI-bg-dark/30 dark:bg-UI-bg-dark/50"
            @click.self="close">

            <!-- PANEL: as wide as the window allows next to the quick actions -->
            <div ref="panel" role="dialog" aria-modal="true" aria-labelledby="version-history-title"
                class="w-full h-[min(85vh,52rem)] max-w-[max(28rem,min(72rem,calc(100vw-23rem)))]">
                <ContainersBlock no-padding class="wh-full bg-UI-bg-light/75 dark:bg-UI-bg-dark/75">
                    <div class="flex flex-col wh-full min-h-0">

                        <!-- HEADER -->
                        <div class="flex flex-wrap items-center shrink-0 gap-x-4 gap-y-2 px-4 sm:px-6 py-4">
                            <h2 id="version-history-title" class="flex items-center gap-2 font-bold whitespace-nowrap">
                                <Icon name="tabler:history" aria-hidden="true"
                                    class="text-2xl text-UI-primary-light dark:text-UI-primary-dark"/>
                                {{ $t('versionHistory.title') }}
                            </h2>
                            <InputsText v-model="query" slim clearable name="versionHistorySearch" icon="tabler:search"
                                :placeholder="$t('versionHistory.search')" :aria-label="$t('versionHistory.search')"
                                class="order-last w-full sm:order-0 sm:w-64 sm:ml-auto"/>
                            <ButtonsButton ref="closeButton" slim icon color="neutral" class="ml-auto sm:ml-0"
                                :aria-label="$t('actions.version.close')" @click="close">
                                <Icon name="tabler:x" class="text-lg"/>
                            </ButtonsButton>
                        </div>

                        <!-- NOTHING FOUND -->
                        <p v-if="!active" role="status" class="flex-center grow p-6 text-sm opacity-60">
                            {{ $t('versionHistory.noResults', { query }) }}
                        </p>

                        <div v-else class="flex flex-col lg:flex-row grow min-h-0">
                            <!-- TIMELINE TOGGLE: on its left edge, above the horizontal one -->
                            <ButtonsCollapseButton v-model="isCollapsed" :vertical="!isVertical" class="shrink-0"
                                controls="version-history-timeline"
                                :label="$t(isCollapsed ? 'versionHistory.showTimeline' : 'versionHistory.hideTimeline')"
                                v-tip="$t(isCollapsed ? 'versionHistory.showTimeline' : 'versionHistory.hideTimeline')"/>

                            <!-- TIMELINE: horizontal, from lg vertical. It slides shut (height, from lg width); closed, nothing in it takes
                                the focus -->
                            <MotionCollapse id="version-history-timeline" :expanded="!isCollapsed" :horizontal="isVertical"
                                effect="slide" :duration="500" render="always"
                                class="shrink-0 min-h-0" content-class="h-full">
                                <div class="flex flex-col h-full min-h-0 overflow-hidden lg:w-64
                                    max-lg:border-b lg:border-r border-UI-bg-dark/15 dark:border-UI-bg-light/15">

                                    <!-- TIMELINE HEADER: opens and closes the earlier versions of all releases (a search shows all it finds) -->
                                    <div class="flex items-center lg:justify-between gap-2 shrink-0 h-7 max-lg:h-11 pl-6 pr-4">
                                        <span class="text-xs font-semibold opacity-60">{{ $t('versionHistory.releases') }}</span>
                                        <ButtonsButton v-if="branches.length" slim icon outline color="neutral" class="shrink-0"
                                            :disabled="!!searched" :aria-label="toggleAllLabel" :aria-pressed="allCollapsed"
                                            v-tip="searched ? $t('versionHistory.allShownInSearch') : toggleAllLabel"
                                            @click="toggleAll(allCollapsed)">
                                            <MotionSwapText :icon="allCollapsed ? 'tabler:fold-down' : 'tabler:fold'" effect="zoom" class="text-base"/>
                                        </ButtonsButton>
                                    </div>

                                    <!-- VERSIONS -->
                                    <nav ref="timeline" :aria-label="$t('versionHistory.releases')"
                                        class="relative lg:grow min-h-0 px-4 pb-2 lg:pb-4 overflow-auto scrollbar-size-1 select-none"
                                        :class="dragging ? 'cursor-grabbing' : 'cursor-grab'"
                                        @wheel="scrollByWheel" @pointerdown="startDrag" @keydown="moveSelection">
                                        <TransitionGroup tag="ol" name="version-branch" :css="animating" class="flex w-max min-w-full lg:flex-col lg:w-full">
                                            <li v-for="(point, index) in points" :key="point.version" class="relative shrink-0">

                                                <!-- MONTH: the name of a new one (the horizontal timeline keeps the place on every point, so
                                                    the points stay level) -->
                                                <div class="relative flex items-center max-lg:justify-center h-6 lg:pl-9"
                                                    :class="point.month ? '' : 'lg:hidden'">
                                                    <span v-if="index" aria-hidden="true"
                                                        class="absolute -top-px bottom-0 left-[calc(1rem-1px)] border-l-2 max-lg:hidden"
                                                        :class="MAIN_LINE"/>
                                                    <span v-if="point.month" class="text-2xs font-semibold whitespace-nowrap opacity-60">
                                                        {{ point.month }}
                                                    </span>
                                                </div>

                                                <!-- VERSION: an earlier one stands beside the line, on the branch of its release -->
                                                <div class="relative" :class="point.main ? '' : 'max-lg:pt-5 lg:pl-5'">

                                                    <!-- MAIN LINE: through the middle of the points (1rem from the edge), from the first release to
                                                        the last -->
                                                    <template v-if="point.main || !point.isLast">
                                                        <span class="absolute lg:hidden top-[calc(1rem-1px)] border-t-2" aria-hidden="true"
                                                            :class="[
                                                                MAIN_LINE,
                                                                index === 0 ? 'left-1/2' : '-left-px',
                                                                point.isLast && !point.open ? 'right-1/2' : 'right-0',
                                                            ]"/>
                                                        <span class="absolute max-lg:hidden left-[calc(1rem-1px)] border-l-2" aria-hidden="true"
                                                            :class="[
                                                                MAIN_LINE,
                                                                index === 0 ? 'top-4' : '-top-px',
                                                                point.isLast && !point.open ? 'bottom-[calc(100%-1rem)]' : 'bottom-0',
                                                            ]"/>
                                                    </template>

                                                    <!-- BRANCH: a bend from the main line to its first point, then a line to its last -->
                                                    <template v-if="!point.main">
                                                        <template v-if="point.branchStart">
                                                            <span aria-hidden="true"
                                                                class="absolute lg:hidden top-[calc(1rem-1px)] left-0 w-1/2 h-[calc(1.25rem+2px)]
                                                                    border-l-2 border-b-2 rounded-bl-lg"
                                                                :class="BRANCH_LINE"/>
                                                            <span aria-hidden="true"
                                                                class="absolute max-lg:hidden top-0 left-[calc(1rem-1px)] w-5 h-[calc(1rem+1px)]
                                                                    border-l-2 border-b-2 rounded-bl-lg"
                                                                :class="BRANCH_LINE"/>
                                                        </template>
                                                        <span class="absolute lg:hidden top-[calc(2.25rem-1px)] border-t-2" aria-hidden="true"
                                                            :class="[
                                                            BRANCH_LINE,
                                                            point.branchStart ? 'left-1/2' : '-left-px',
                                                            point.branchEnd ? 'right-1/2' : 'right-0',
                                                        ]"/>
                                                        <span class="absolute max-lg:hidden left-[calc(2.25rem-1px)] border-l-2" aria-hidden="true"
                                                            :class="[
                                                            BRANCH_LINE,
                                                            point.branchStart ? 'top-4' : '-top-px',
                                                            point.branchEnd ? 'bottom-[calc(100%-1rem)]' : 'bottom-0',
                                                        ]"/>
                                                    </template>

                                                    <!-- POINT BUTTON -->
                                                    <button type="button" data-point :tabindex="point.version === active.version ? 0 : -1"
                                                        :aria-current="point.version === active.version ? 'true' : undefined"
                                                        :aria-expanded="point.earlier ? point.open : undefined"
                                                        class="group relative flex max-lg:flex-col items-center lg:items-start gap-x-3 gap-y-1 w-full p-2
                                                            text-xs rounded-lg outline-none transition-300
                                                            focus-visible:ring-2 focus-visible:ring-inset
                                                            focus-visible:ring-UI-primary-light dark:focus-visible:ring-UI-primary-dark"
                                                        :class="[
                                                            dragging ? 'cursor-grabbing' : 'cursor-pointer',
                                                            point.main ? 'max-lg:min-w-28' : 'max-lg:min-w-18',
                                                            point.version === active.version
                                                                ? `bg-UI-primary-light/15 dark:bg-UI-primary-dark/15
                                                                    ring-1 ring-inset ring-UI-primary-light/50 dark:ring-UI-primary-dark/50`
                                                                : 'hover:bg-UI-bg-dark/5 dark:hover:bg-UI-bg-light/5',
                                                        ]"
                                                        @click="pick(point.version)">

                                                        <!-- POINT: filled when picked; the current version has a halo and a dot in it. 50% and not
                                                            rounded-full, which follows the radius setting: a point is always a circle -->
                                                        <span class="flex-center shrink-0 size-4" aria-hidden="true">
                                                            <span class="flex-center shrink-0 rounded-[50%] border-2 transition-300
                                                                border-UI-primary-light dark:border-UI-primary-dark"
                                                                :class="[
                                                                    // earlier, picked or current, other releases
                                                                    !point.main
                                                                        ? 'size-2.5'
                                                                        : point.version === active.version || point.version === appVersion() ? 'size-4' : 'size-3.5',

                                                                    // picked
                                                                    point.version === active.version
                                                                        ? 'bg-UI-primary-light dark:bg-UI-primary-dark'
                                                                        : 'bg-UI-bg-light dark:bg-UI-bg-dark',

                                                                    // current
                                                                    point.version === appVersion()
                                                                        ? 'ring-4 ring-UI-primary-light/30 dark:ring-UI-primary-dark/30'
                                                                        : '',
                                                                ]">
                                                                <span v-if="point.version === appVersion() && point.version !== active.version"
                                                                    class="shrink-0 size-1.5 rounded-[50%] bg-UI-primary-light dark:bg-UI-primary-dark"/>
                                                            </span>
                                                        </span>

                                                        <!-- NUMBER, DAY AND COUNTS -->
                                                        <span class="flex max-lg:flex-col items-center gap-x-2 gap-y-0.5 min-w-0 lg:grow lg:flex-wrap"
                                                            :class="point.version === active.version ? '' : 'opacity-70 group-hover:opacity-100'">
                                                            <span class="flex items-center gap-1.5 tabular-nums" :class="point.main ? 'font-bold' : ''">
                                                                v{{ point.version }}
                                                                <TextMark v-if="point.version === appVersion()" color="primary">{{ $t('common.current') }}</TextMark>
                                                            </span>
                                                            <!-- the day (the year is in the month above; a history kept by months has no day) -->
                                                            <span v-if="point.date.length > 7" class="text-2xs whitespace-nowrap opacity-70 lg:ml-auto">
                                                                {{ formatHistoryDate(point.date, true, false) }}
                                                            </span>
                                                            <span v-if="point.main" class="flex items-center gap-1.5 h-4 text-2xs tabular-nums lg:w-full">
                                                                <template v-for="type in CHANGE_TYPES" :key="type">
                                                                    <span v-if="countOf(point, type)" class="flex items-center gap-0.5">
                                                                        <Icon :name="CHANGE_STYLE[type].icon" :class="CHANGE_STYLE[type].color"
                                                                            :aria-label="$t(`versionHistory.groups.${type}`)"/>
                                                                        <span class="opacity-70">{{ countOf(point, type) }}</span>
                                                                    </span>
                                                                </template>
                                                            </span>
                                                        </span>
                                                    </button>

                                                    <!-- EARLIER VERSIONS: shows and hides them (not a Tab stop: the arrow keys do it too) -->
                                                    <button v-if="point.earlier && !searched" type="button" data-toggle tabindex="-1"
                                                        :aria-expanded="point.open"
                                                        :aria-label="$t(point.open ? 'versionHistory.hideVersions' : 'versionHistory.showVersions',
                                                            { version: point.version })"
                                                        v-tip="$t(point.open ? 'versionHistory.hideVersions' : 'versionHistory.showVersions',
                                                            { version: point.version })"
                                                        class="flex items-center gap-0.5 max-lg:mx-auto lg:absolute lg:right-1 lg:bottom-1.5 w-fit h-5 px-1
                                                            text-2xs tabular-nums rounded-md cursor-pointer transition-300
                                                            hover:bg-UI-primary-light/15 dark:hover:bg-UI-primary-dark/15"
                                                        :class="point.open ? 'text-UI-primary-light dark:text-UI-primary-dark' : 'opacity-60 hover:opacity-100'"
                                                        @click="toggleRelease(point.version)">
                                                        <Icon name="tabler:git-branch" aria-hidden="true" class="text-sm"/>
                                                        {{ point.earlier }}
                                                        <Icon name="tabler:chevron-down" aria-hidden="true" class="transition-300"
                                                            :class="point.open ? 'rotate-180' : ''"/>
                                                    </button>
                                                </div>
                                            </li>
                                        </TransitionGroup>
                                    </nav>
                                </div>
                            </MotionCollapse>

                            <!-- THE PICKED VERSION -->
                            <section :aria-labelledby="`version-${active.version}`" class="@container flex flex-col grow min-w-0 min-h-0">

                                <!-- VERSION AND TABS: the tabs are on the line above the notes, beside the version where there is room (behind a
                                    vertical line), else under it -->
                                <div class="relative flex flex-col @5xl:flex-row shrink-0 gap-x-4 gap-y-2 px-4 sm:px-6 pt-4 lg:pt-2">
                                    <span class="absolute inset-x-0 bottom-0 h-0.5 bg-UI-text-dark/10 dark:bg-UI-text-light/10" aria-hidden="true"/>
                                    <div class="flex flex-wrap items-center gap-x-3 gap-y-1 @5xl:pb-2" :class="tabs.length ? '' : 'pb-3'">
                                        <h3 :id="`version-${active.version}`" class="text-lg font-bold tabular-nums">v{{ active.version }}</h3>
                                        <TextMark v-if="active.version === appVersion()" color="primary">{{ $t('common.current') }}</TextMark>
                                        <span class="w-px h-5 bg-UI-bg-dark/20 dark:bg-UI-bg-light/20" aria-hidden="true"/>
                                        <div class="flex flex-wrap items-center gap-1.5">
                                            <TextMark color="neutral" icon="tabler:calendar" :uppercase="false">
                                                {{ formatHistoryDate(active.date) }}
                                            </TextMark>
                                            <TextMark v-if="active.range" color="neutral" icon="tabler:git-branch" :uppercase="false" class="tabular-nums">
                                                {{ active.range }}
                                            </TextMark>
                                            <TextMark v-if="active.commit" color="neutral" icon="tabler:git-commit" :uppercase="false" class="font-mono">
                                                {{ active.commit.hash }}
                                            </TextMark>
                                        </div>
                                    </div>
                                    <template v-if="tabs.length">
                                        <span class="w-px mb-2 max-@5xl:hidden bg-UI-bg-dark/20 dark:bg-UI-bg-light/20" aria-hidden="true"/>
                                        <!-- without its own line: the indicator lies on the one above -->
                                        <ButtonsTabs :model-value="activeTab" :tabs="tabs" variant="underline" slim
                                            name="version-history-tabs" :label="$t('versionHistory.title')"
                                            class="relative max-w-full w-fit @5xl:self-end [&_[role=tablist]]:border-b-0!"
                                            @update:model-value="(tab) => selectedTab = String(tab)"/>
                                    </template>
                                </div>

                                <!-- NOTES -->
                                <div class="grow min-h-0 px-4 sm:px-6 pt-4 pb-6 overflow-y-auto">
                                    <MotionSwap :swap-key="`${active.version}|${activeTab}`" :duration="200" focus="never" to-top
                                        class="scroll-mt-4" content-class="flex flex-col gap-5">

                                        <!-- ITS COMMIT (the Commits tab lists it itself) -->
                                        <p v-if="active.commit?.message && activeTab !== 'commits'" class="flex items-start gap-1.5 text-xs wrap-anywhere">
                                            <Icon name="tabler:git-commit" aria-hidden="true" class="shrink-0 text-base opacity-60"/>
                                            <span class="opacity-80">{{ active.commit.message }}</span>
                                        </p>
                                        <p v-else-if="!active.changes.length && !active.commits.length" class="text-xs opacity-60">
                                            {{ $t('versionHistory.noNotes') }}
                                        </p>

                                        <!-- COMMITS: each with its version, day, short hash and subject (newest first) -->
                                        <ol v-if="activeTab === 'commits'" class="flex flex-col text-xs">
                                            <li v-for="commit in [...active.commits].reverse()" :key="commit.hash"
                                                class="flex flex-wrap sm:flex-nowrap items-baseline gap-x-3 gap-y-1 py-2
                                                    not-last:border-b border-UI-bg-dark/10 dark:border-UI-bg-light/10">
                                                <span v-if="commit.version" class="shrink-0 w-14 font-bold tabular-nums">{{ commit.version }}</span>
                                                <time :datetime="commit.date" class="shrink-0 w-22 opacity-60 tabular-nums whitespace-nowrap">
                                                    {{ commitDate(commit) }}
                                                </time>
                                                <code class="shrink-0 font-mono opacity-60">{{ commit.hash }}</code>
                                                <!-- long subjects (squashed commits) stop at three lines; the tooltip has the whole text -->
                                                <span class="w-full sm:w-auto min-w-0 opacity-80 wrap-anywhere line-clamp-3"
                                                    v-tip="(commit.message?.length ?? 0) > 200 ? commit.message : ''">
                                                    {{ commit.message }}
                                                </span>
                                            </li>
                                        </ol>

                                        <!-- CHANGES by type -->
                                        <template v-else>
                                            <div v-for="group in groups" :key="group.type" class="flex flex-col">
                                                <h4 class="flex items-center gap-1.5 text-xs font-semibold" :class="CHANGE_STYLE[group.type].color">
                                                    <Icon :name="CHANGE_STYLE[group.type].icon" aria-hidden="true" class="text-base"/>
                                                    {{ $t(`versionHistory.groups.${group.type}`) }}
                                                </h4>
                                                <ul class="flex flex-col text-xs overflow-clip">
                                                    <li v-for="(change, index) in group.changes" :key="change.key" class="relative pt-1.5 pl-6 wrap-anywhere">
                                                        <!-- LINE from the icon of the heading: a bend to the first row of every change (lh: follows the text
                                                            size). The last change draws the whole line, the others only their bend (as tall as its radius):
                                                            the line starts far above and the list cuts it off at its top, so there are no joints between
                                                            the changes -->
                                                        <span aria-hidden="true"
                                                            class="absolute left-[calc(0.5rem-1px)] w-3 border-l-2 border-b-2 rounded-bl-lg pointer-events-none"
                                                            :class="[
                                                                CHANGE_STYLE[group.type].color,
                                                                CHANGE_LINE,
                                                                index < group.changes.length - 1
                                                                    ? 'top-[calc(0.375rem+0.5lh+1px-0.5rem)] h-2'
                                                                    : 'top-[calc(0.375rem+0.5lh+1px-500rem)] h-[500rem]',
                                                            ]"/>

                                                        <!-- TEXT: for developers, the component, what changed, and the earlier version it came with -->
                                                        <Icon v-if="change.dev" name="tabler:code"
                                                            :aria-label="$t('versionHistory.devOnly')" v-tip="$t('versionHistory.devOnly')"
                                                            class="mr-1 align-text-bottom text-sm text-UI-primary-light dark:text-UI-primary-dark"/>
                                                        <span v-if="change.component" class="mr-1.5 px-1 py-0.5 rounded-sm text-2xs font-semibold whitespace-nowrap
                                                            bg-UI-bg-dark/10 dark:bg-UI-bg-light/10">{{ change.component }}</span>
                                                        <span class="opacity-80">{{ change.text }}</span>
                                                        <span v-if="change.version" class="ml-1.5 text-2xs tabular-nums whitespace-nowrap opacity-50">
                                                            {{ change.version }}
                                                        </span>
                                                    </li>
                                                </ul>
                                            </div>
                                        </template>
                                    </MotionSwap>
                                </div>
                            </section>
                        </div>

                    </div>
                </ContainersBlock>
            </div>
        </div>
    </Transition>
</template>

<style scoped>
    /* an earlier version slides open and shut: by its width on the horizontal timeline, from lg by its height */
    .version-branch-enter-active, .version-branch-leave-active {
        max-width: 5rem;
        overflow: clip;
        transition: max-width 300ms ease-out, max-height 300ms ease-out, opacity 300ms ease-out;
    }
    .version-branch-leave-active { pointer-events: none; }
    .version-branch-enter-from, .version-branch-leave-to { max-width: 0; opacity: 0; }

    @media (min-width: 64rem) {
        .version-branch-enter-active, .version-branch-leave-active { max-width: none; max-height: 2.25rem; }
        .version-branch-enter-from, .version-branch-leave-to { max-width: none; max-height: 0; }
    }

    @media (prefers-reduced-motion: reduce) {
        .version-branch-enter-active, .version-branch-leave-active { transition: none; }
    }
</style>
