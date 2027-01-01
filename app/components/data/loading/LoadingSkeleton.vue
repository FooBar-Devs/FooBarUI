<!-- @version-of DataLoading (versioned with its parent, see utils/componentVersions.ts) -->
<script setup lang="ts">
    import type { PropType } from 'vue';

    // Grey shapes in place of content that is still on its way
    defineProps({
        shape: { type: String as PropType<LoadingSkeleton>, default: 'text', required: false }, // what the content will look like
        rows:  { type: Number,  default: 3,     required: false }, // lines, rows, cards, fields or messages (chart: 4 columns each)
        slim:  { type: Boolean, default: false, required: false }, // compact size
    });

    const WIDTHS = ['w-11/12', 'w-4/5', 'w-full', 'w-2/3', 'w-5/6'];
    const BUBBLES = ['w-1/2', 'w-2/5', 'w-3/5', 'w-1/3'];
    const COLUMNS = ['h-2/5', 'h-3/5', 'h-1/2', 'h-4/5', 'h-2/3', 'h-full', 'h-3/4'];

    // Uneven sizes look like real content
    const pick = (sizes: string[], index: number) => sizes[index % sizes.length];
</script>

<template>
    <!-- CARDS -->
    <div v-if="shape === 'cards'" class="grid grid-cols-[repeat(auto-fill,minmax(min(12rem,100%),1fr))]" :class="slim ? 'gap-2' : 'gap-4'">
        <div v-for="row in rows" :key="row" class="flex flex-col gap-2 rounded-lg bg-UI-bg-dark/5 dark:bg-UI-bg-light/5" :class="slim ? 'p-2' : 'p-3'">
            <DataLoadingBone box :class="slim ? 'h-14' : 'h-24'"/>
            <DataLoadingBone class="h-3 w-2/3"/>
            <DataLoadingBone class="h-2" :class="pick(WIDTHS, row)"/>
        </div>
    </div>

    <!-- TILES: pictures -->
    <div v-else-if="shape === 'tiles'" class="grid" :class="slim ? 'gap-1 grid-cols-[repeat(auto-fill,minmax(4rem,1fr))]' : 'gap-2 grid-cols-[repeat(auto-fill,minmax(6rem,1fr))]'">
        <DataLoadingBone v-for="row in rows" :key="row" box class="aspect-square"/>
    </div>

    <!-- TABLE -->
    <div v-else-if="shape === 'table'" class="flex flex-col">
        <div v-for="row in rows" :key="row" class="grid grid-cols-[2fr_1fr_1fr_1fr] gap-4 border-b border-UI-bg-dark/10 dark:border-UI-bg-light/10" :class="slim ? 'py-2' : 'py-3'">
            <DataLoadingBone v-for="cell in 4" :key="cell" class="h-3" :class="pick(WIDTHS, row + cell)"/>
        </div>
    </div>

    <!-- FORM: labels, inputs and a button -->
    <div v-else-if="shape === 'form'" class="flex flex-col" :class="slim ? 'gap-2' : 'gap-4'">
        <div v-for="row in rows" :key="row" class="flex flex-col" :class="slim ? 'gap-1' : 'gap-2'">
            <DataLoadingBone :class="[slim ? 'h-2' : 'h-3', row % 2 ? 'w-1/4' : 'w-1/3']"/>
            <DataLoadingBone box :class="slim ? 'h-7' : 'h-12'"/>
        </div>
        <DataLoadingBone box :class="slim ? 'h-7 w-20' : 'h-12 w-32'"/>
    </div>

    <!-- PROFILE: a picture, a name and lines -->
    <div v-else-if="shape === 'profile'" class="flex flex-col items-center" :class="slim ? 'gap-2' : 'gap-3'">
        <DataLoadingBone circle :class="slim ? 'size-12' : 'size-20'"/>
        <DataLoadingBone class="w-1/3" :class="slim ? 'h-3' : 'h-4'"/>
        <DataLoadingBone v-for="row in rows" :key="row" class="h-2" :class="row % 2 ? 'w-2/3' : 'w-1/2'"/>
    </div>

    <!-- MEDIA: a picture with text beside it -->
    <div v-else-if="shape === 'media'" class="flex" :class="slim ? 'gap-3' : 'gap-4'">
        <DataLoadingBone box class="w-1/3 aspect-video self-start"/>
        <div class="flex flex-col grow min-w-0" :class="slim ? 'gap-2' : 'gap-3'">
            <DataLoadingBone class="w-1/2" :class="slim ? 'h-3' : 'h-4'"/>
            <DataLoadingBone v-for="row in rows" :key="row" class="h-2" :class="pick(WIDTHS, row)"/>
        </div>
    </div>

    <!-- CHAT: messages from both sides -->
    <div v-else-if="shape === 'chat'" class="flex flex-col" :class="slim ? 'gap-2' : 'gap-3'">
        <div v-for="row in rows" :key="row" class="flex items-end gap-2" :class="{ 'flex-row-reverse': row % 2 === 0 }">
            <DataLoadingBone circle :class="slim ? 'size-5' : 'size-8'"/>
            <DataLoadingBone box :class="[slim ? 'h-7' : row % 3 ? 'h-10' : 'h-16', pick(BUBBLES, row)]"/>
        </div>
    </div>

    <!-- CHART: columns -->
    <div v-else-if="shape === 'chart'" class="flex items-end border-b border-UI-bg-dark/10 dark:border-UI-bg-light/10" :class="slim ? 'h-20 gap-1' : 'h-40 gap-2'">
        <DataLoadingBone v-for="column in rows * 4" :key="column" class="flex-1 min-w-0 rounded-b-none" :class="pick(COLUMNS, column)"/>
    </div>

    <!-- LIST, ARTICLE, TEXT -->
    <div v-else class="flex flex-col" :class="slim ? 'gap-2' : 'gap-3'">
        <template v-if="shape === 'article'">
            <DataLoadingBone class="w-1/2" :class="slim ? 'h-4' : 'h-6'"/>
            <DataLoadingBone box :class="slim ? 'h-20' : 'h-40'"/>
        </template>
        <template v-for="row in rows" :key="row">
            <div v-if="shape === 'list'" class="flex items-center gap-3">
                <DataLoadingBone circle :class="slim ? 'size-6' : 'size-10'"/>
                <div class="flex flex-col grow min-w-0" :class="slim ? 'gap-1' : 'gap-2'">
                    <DataLoadingBone class="h-3 w-1/3"/>
                    <DataLoadingBone class="h-2" :class="pick(WIDTHS, row)"/>
                </div>
            </div>
            <DataLoadingBone v-else :class="[slim ? 'h-2' : 'h-3', pick(WIDTHS, row)]"/>
        </template>
    </div>
</template>
