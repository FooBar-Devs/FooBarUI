<!-- @version-of DataActivityGrid (versioned with its parent, see utils/componentVersions.ts) -->
<script lang="ts">
    // what a day looks like, worked out once by the grid
    export type ActivityCell = {
        day: ActivityDay;
        text: string;       // for the tooltip and screen readers
        fill: string;       // CSS background
        strong: boolean;    // the fill is dark enough for the text of a filled button
        dot: number;        // shape dot: its size in %
    };
</script>

<script setup lang="ts">
    // One panel of the calendar: the weekdays, the names of the months and the days. Weeks go to the right or downwards. Only
    // shows; the grid around it handles the pointer and the keyboard
    const props = defineProps({
        panel:       { type: Object as PropType<ActivityPanel>, required: true },                                // the weeks
        cells:       { type: Object as PropType<Map<string, ActivityCell>>, required: true },                    // the look of each day
        picked:      { type: Object as PropType<ActivityRange | null>, default: null, required: false },         // the picked days
        tabStop:     { type: String,  default: '',       required: false },                                      // the day Tab stops at
        pickable:    { type: Boolean, default: true,     required: false },                                      // days are buttons
        down:        { type: Boolean, default: false,    required: false },                                      // weeks go downwards
        isMonth:     { type: Boolean, default: false,    required: false },                                      // the panel is one month: days have numbers
        fit:         { type: Boolean, default: false,    required: false },                                      // fills the width
        shape:       { type: String as PropType<'square' | 'circle' | 'dot'>, default: 'square', required: false }, // shape of a day
        weekdays:    { type: Array as PropType<string[]>, default: () => [], required: false },                  // their names ('' for none)
        weekNumbers: { type: Boolean, default: false,    required: false },                                      // the number of each week
        weekTotals:  { type: Boolean, default: false,    required: false },                                      // the total of each week
        monthTotals: { type: Boolean, default: false,    required: false },                                      // the total beside a month's name
    });

    const slots = useSlots();

    const CELL = 'var(--activity-cell)';
    const MONTH_GAP = '0.375rem';
    const MAX_CELL = 2.25; // rem, with fit

    const numberText = (value: number) => value.toLocaleString(intlLocale());

    // #region TRACKS: the same grid for both directions, along the weeks and across them

        // the place of each week (a gap takes a track of its own) and the tracks along the weeks
        const along = computed(() => {
            const tracks = [props.down ? 'auto' : 'max-content']; // the names of the weekdays
            const size = props.fit && !props.down ? `minmax(${CELL}, 1fr)` : props.down ? 'auto' : CELL;
            const places = props.panel.lines.map((line) => {
                if (line.gap) tracks.push(MONTH_GAP);
                return tracks.push(size);
            });
            return { tracks: tracks.join(' '), places };
        });

        // across: names of the months, numbers of the weeks, the seven days, totals of the weeks
        const across = computed(() => {
            const hasMonths = !props.isMonth;
            const before = [hasMonths, props.weekNumbers && props.down].filter(Boolean).length;
            const day = props.down ? (props.fit ? `minmax(${CELL}, 1fr)` : CELL) : 'auto';
            const tracks = [...Array<string>(before).fill(props.down ? 'max-content' : 'auto'), `repeat(7, ${day})`];
            return { tracks: tracks.join(' '), firstDay: before + 1, number: props.down ? before : before + 8, total: before + 8 + (props.weekNumbers && !props.down ? 1 : 0) };
        });

        const gridStyle = computed(() => {
            const count = props.down ? 7 : props.panel.lines.length;
            return {
                [props.down ? 'gridTemplateRows' : 'gridTemplateColumns']: along.value.tracks,
                [props.down ? 'gridTemplateColumns' : 'gridTemplateRows']: across.value.tracks,
                ...(props.fit && { maxWidth: `${count * MAX_CELL + 5}rem` }),
            };
        });

        // The place in the grid: along the weeks and across them
        const placeAt = (week: number, other: number) => props.down ? { gridRow: week, gridColumn: other } : { gridColumn: week, gridRow: other };

    // #endregion

    // every day with its place, in one list: v-memo needs its own v-for
    const days = computed(() => props.panel.lines.flatMap((line, index) => line.days.flatMap((day, place) => {
        const cell = day && props.cells.get(day.date);
        return cell ? [{ day, cell, place: placeAt(along.value.places[index]!, across.value.firstDay + place), isButton: props.pickable && !day.future }] : [];
    })));

    // the months' names that have room: in a row a short month gives way to the next one
    const months = computed(() => {
        if (props.isMonth) return [];
        const room = props.monthTotals ? 4 : 3;
        const named = props.panel.lines.map((line, index) => ({ line, index })).filter(({ line }) => line.month);
        return named.filter(({ index }, place) => props.down || named.length === 1 || (named[place + 1]?.index ?? props.panel.lines.length + 1) - index >= room)
            .map(({ line, index }) => ({ place: along.value.places[index]!, text: props.monthTotals ? `${line.month} · ${numberText(line.monthTotal)}` : line.month }));
    });

    const maxTotal = computed(() => Math.max(...props.panel.lines.map((line) => line.total), 1));

    const isPicked = (day: ActivityDay) => !!props.picked && day.date >= props.picked.start && day.date <= props.picked.end;
</script>

<template>
    <div class="flex flex-col gap-1.5 min-w-0" :class="fit ? 'w-full' : 'w-max'">
        <!-- MONTH -->
        <div v-if="isMonth" class="flex items-baseline justify-between gap-2 text-xs" aria-hidden="true">
            <span class="font-semibold first-letter:uppercase">{{ panel.label }}</span>
            <span v-if="monthTotals" class="opacity-60">{{ numberText(panel.total) }}</span>
        </div>

        <div class="grid gap-0.75" :style="gridStyle">
            <!-- NAMES -->
            <span v-for="month in months" :key="`m${month.place}`" class="whitespace-nowrap opacity-60 leading-none" :class="down ? 'h-0 pr-1.5 self-center flex items-center' : 'w-0 pb-0.5'"
                :style="placeAt(month.place, 1)" aria-hidden="true">{{ month.text }}</span>
            <span v-for="(name, index) in weekdays" :key="`d${index}`" class="opacity-60 leading-none" :class="down ? 'w-0 justify-self-center flex justify-center pb-0.5' : 'h-0 pr-1.5 self-center flex items-center'"
                :style="placeAt(1, across.firstDay + index)" aria-hidden="true">{{ name }}</span>

            <template v-for="(line, index) in panel.lines" :key="index">
                <!-- WEEK: number and total -->
                <span v-if="weekNumbers && (down || index % 2 === 0)" class="opacity-50 leading-none" :class="down ? 'h-0 pr-1 self-center flex items-center justify-end' : 'w-0 justify-self-center flex justify-center pt-0.5'"
                    :style="placeAt(along.places[index]!, across.number)" aria-hidden="true">{{ line.week }}</span>
                <span v-if="weekTotals && down" class="h-0 pl-1.5 self-center flex items-center justify-end opacity-60 leading-none" :style="placeAt(along.places[index]!, across.total)"
                    v-tip="$t('ui.activity.week', { week: line.week, total: numberText(line.total) })" aria-hidden="true">{{ line.total ? numberText(line.total) : '' }}</span>
                <span v-else-if="weekTotals" class="h-6 mt-0.5 flex items-start" :style="placeAt(along.places[index]!, across.total)"
                    v-tip="$t('ui.activity.week', { week: line.week, total: numberText(line.total) })" aria-hidden="true">
                    <span class="w-full rounded-b-xs bg-UI-bg-dark/30 dark:bg-UI-bg-light/30 transition-300" :style="{ height: `${line.total / maxTotal * 100}%` }"/>
                </span>
            </template>

            <!-- DAYS: only the changed ones are drawn again (a day slot may use anything, so then all of them) -->
            <component v-for="item in days" :is="item.isButton ? 'button' : 'span'" :key="item.day.date"
                v-memo="[item, isPicked(item.day), item.day.date === tabStop, shape, isMonth, slots.day ? {} : 0]"
                :type="item.isButton ? 'button' : undefined" :data-date="item.day.date" :style="[item.place, { background: shape === 'square' ? item.cell.fill : undefined }]"
                :tabindex="item.isButton ? (item.day.date === tabStop ? 0 : -1) : undefined" :aria-pressed="item.isButton ? isPicked(item.day) : undefined"
                :role="pickable && !item.isButton ? 'img' : undefined" :aria-label="pickable ? item.cell.text : undefined"
                class="relative flex-center w-full min-w-0 aspect-square outline-none transition-150 ring-UI-primary-light dark:ring-UI-primary-dark"
                :class="[
                    shape === 'square' ? (isMonth ? 'rounded-sm' : 'rounded-xs') : 'rounded-full',
                    { 'cursor-pointer hover:ring-2 focus-visible:ring-2': item.isButton },
                    { 'border border-dashed border-UI-bg-dark/25 dark:border-UI-bg-light/25': item.day.future },
                    { 'ring-2': isPicked(item.day) },
                    { 'outline-1! outline-solid! outline-UI-bg-dark/70 dark:outline-UI-bg-light/70': item.day.today && !isPicked(item.day) },
                ]">
                <span v-if="shape !== 'square' && !item.day.future" class="activity-dot absolute -inset-px" :style="{ '--dot': shape === 'dot' ? item.cell.dot / 100 : 1, background: item.cell.fill }"/>
                <slot name="day" :day="item.day">
                    <span v-if="isMonth" class="relative leading-none" :class="item.cell.strong ? 'text-UI-text-light dark:text-UI-text-dark' : item.day.level ? '' : 'opacity-60'">{{ Number(item.day.date.slice(8)) }}</span>
                </slot>
                <!-- MARK -->
                <span v-if="item.day.marks.length" class="absolute -top-0.5 -right-0.5 size-1.5 rounded-full ring-1 ring-UI-bg-light dark:ring-UI-bg-dark" :class="PROGRESS_BG[item.day.marks[0]!.color ?? 'warning']"/>
            </component>
        </div>
    </div>
</template>

<style scoped>
    /* a circle cut out of a 1px larger box: a small rounded or scaled box is moved to whole pixels, so it is neither round nor
       centred */
    .activity-dot { clip-path: circle(calc((50% - 1px) * var(--dot))); }
</style>
