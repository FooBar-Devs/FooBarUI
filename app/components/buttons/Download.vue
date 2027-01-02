<!-- @version 0.1.0 (ButtonsDownload, work in progress, see utils/componentVersions.ts) -->
<script lang="ts">
    // What a source function gets: pass both on, e.g. to fetch
    export type DownloadContext = {
        signal: AbortSignal;                                // aborted when the download is cancelled
        onProgress: (progress: DownloadProgress) => void;   // moves the line in the button
    };

    // Makes the content when the button is clicked: a text, a file's data, or null when there is nothing to save
    export type DownloadSource = (context: DownloadContext) => Promise<string | Blob | null> | string | Blob | null;
</script>

<script setup lang="ts">
    import type { ButtonColor } from './Button.vue';

    // Button that downloads a file from an address (downloadUrl), or one a function makes (downloadFile). It shows how far it
    // is, then that it is saved or has failed; a click meanwhile cancels it.
    const props = defineProps({
        // file
        source:   { type: [String, Function] as PropType<string | DownloadSource>, required: true }, // an address, or a function that makes the content
        name:     { type: String,  default: '',         required: false }, // file name with its extension (default: the one from the server or the address)
        headers:  { type: Object as PropType<Record<string, string>>, default: () => ({}), required: false }, // of the request to an address, e.g. Authorization

        // text
        label:    { type: String,  default: '',         required: false }, // text, or the name of an icon-only button (default: "Download", translated)

        // look (see ButtonsButton)
        color:    { type: String as PropType<ButtonColor>, default: 'primary', required: false },
        outline:  { type: Boolean, default: false,      required: false }, // outline button style
        slim:     { type: Boolean, default: false,      required: false }, // compact button size
        icon:     { type: Boolean, default: false,      required: false }, // only the icon; the label goes into the tooltip
        disabled: { type: Boolean, default: false,      required: false }, // can't be started (a running download can still be cancelled)

        // popups
        success:  { type: Boolean, default: false,      required: false }, // a popup when it is saved (the button already shows it)
        error:    { type: Boolean, default: true,       required: false }, // a popup with the reason when it fails
    });

    const emit = defineEmits<{
        (e: 'start'): void;
        (e: 'progress', value: DownloadProgress): void;
        (e: 'done'): void;
        (e: 'fail'): void;
        (e: 'cancel'): void;
    }>();

    const { t } = useI18n();

    const RESULT_MS = 2000;     // how long the button shows that it is saved or has failed
    const BUSY_KEY = 'busy';    // stands for busyText: the same key while it counts, so not every percent is a swap
    const CANCEL_AFTER = 400;   // ms: the second click of a double click does not cancel

    const state = ref<'idle' | 'busy' | 'done' | 'fail'>('idle');
    const progress = ref<DownloadProgress | null>(null);    // null: nothing was received yet

    let controller: AbortController | null = null;  // of the running download
    let startedAt = 0;
    let resultTimer: ReturnType<typeof setTimeout> | undefined;

    const name = computed(() => props.label || t('ui.download.download'));
    const busy = computed(() => state.value === 'busy');
    const percent = computed(() => progress.value?.ratio == null ? null : Math.floor(progress.value.ratio * 100));

    // icon, text and colour of each state
    const view = computed(() => {
        switch (state.value) {
            case 'busy': return { icon: 'tabler:x', text: BUSY_KEY, color: props.color };
            case 'done': return { icon: 'tabler:check', text: t('ui.download.done'), color: 'confirm' as const };
            case 'fail': return { icon: 'tabler:alert-triangle', text: t('ui.download.failed'), color: 'error' as const };
            default:     return { icon: 'tabler:download', text: name.value, color: props.color };
        }
    });

    // percents when the size is known, else what was received so far
    const busyText = computed(() => {
        if (percent.value !== null) return `${percent.value} %`;
        return progress.value?.loaded ? formatBytes(progress.value.loaded) : t('ui.download.preparing');
    });

    // what a click does, where the text does not say it
    const tip = computed(() => busy.value ? t('ui.download.cancel') : props.icon ? view.value.text : '');

    // Shows how the download ended, then the button as it was
    const finish = (result: 'done' | 'fail'): void => {
        state.value = result;
        clearTimeout(resultTimer);
        resultTimer = setTimeout(() => { state.value = 'idle'; }, RESULT_MS);
    };

    // Makes the content with the function and saves it; false when there was nothing to save
    const saveMade = async (make: DownloadSource, context: DownloadContext): Promise<boolean> => {
        const content = await make(context);
        if (content === null || context.signal.aborted) return false;
        const fullName = props.name || (content instanceof File ? content.name : 'file');
        downloadFile(content, fullName);
        if (props.success) pushPopup(getMessage(DOWNLOAD_MSGS.DOWNLOAD__SUCCESS(fullName)));
        return true;
    };

    // Starts the download, unless one is running; true when the file was saved
    const start = async (): Promise<boolean> => {
        if (busy.value || props.disabled) return false;
        clearTimeout(resultTimer);
        const own = controller = new AbortController();
        startedAt = Date.now();
        progress.value = null;
        state.value = 'busy';
        emit('start');

        const context: DownloadContext = {
            signal: own.signal,
            onProgress: (value) => {
                if (own.signal.aborted) return;
                progress.value = value;
                emit('progress', value);
            },
        };
        let saved = false;
        let nothing = false;    // the function had nothing to save: no failure
        try {
            if (typeof props.source === 'string') {
                saved = await downloadUrl(props.source, {
                    ...context,
                    name: props.name,
                    headers: props.headers,
                    success: props.success,
                    error: props.error,
                });
            }
            else {
                saved = await saveMade(props.source, context);
                nothing = !saved;
            }
        } catch (error) {
            if (!own.signal.aborted && props.error) {
                pushPopup(downloadErrorMessage(error), { log: { location: 'ButtonsDownload', message: String(error), error } });
            }
        }

        // cancelled: cancel() has already put the button back
        if (own.signal.aborted) return false;
        controller = null;
        if (nothing) {
            state.value = 'idle';
            return false;
        }
        finish(saved ? 'done' : 'fail');
        if (saved) emit('done');
        else emit('fail');
        return saved;
    };

    // Stops the running download; nothing is saved
    const cancel = (): void => {
        if (!busy.value) return;
        controller?.abort();
        controller = null;
        state.value = 'idle';
        emit('cancel');
    };

    // A click starts the download, or cancels the running one
    const onClick = (): void => {
        if (!busy.value) void start();
        else if (Date.now() - startedAt > CANCEL_AFTER) cancel();
    };

    onBeforeUnmount(() => {
        clearTimeout(resultTimer);
        controller?.abort();
    });

    defineExpose({ start, cancel, state });
</script>

<template>
    <span class="relative inline-flex">
        <ButtonsButton v-tip="tip" class="grow" :color="view.color" :outline="outline" :slim="slim" :icon="icon" :disabled="disabled && !busy"
            :aria-label="busy ? `${$t('ui.download.cancel')}: ${name}` : icon ? name : undefined" @click="onClick">
            <MotionSwapText class="tabular-nums" :icon="view.icon" :icon-class="slim ? 'text-base' : 'text-xl'" :text="icon ? '' : view.text">
                <template #default="{ text }">
                    <span v-if="text">{{ text === BUSY_KEY ? busyText : text }}</span>
                </template>
            </MotionSwapText>
        </ButtonsButton>

        <!-- PROGRESS: a line at the bottom of the button; without a known size a piece of it pulses -->
        <span v-if="busy" role="progressbar" :aria-label="name" aria-valuemin="0" aria-valuemax="100" :aria-valuenow="percent ?? undefined"
            class="absolute inset-0 flex items-end overflow-hidden rounded-md pointer-events-none">
            <span class="h-0.75 origin-left transition-[width] duration-150 ease-out"
                :class="[
                    // against the button: its text colour on a filled one
                    outline || color === 'neutral'
                        ? 'bg-UI-primary-light dark:bg-UI-primary-dark'
                        : 'bg-UI-text-light dark:bg-UI-text-dark',
                    // the size is not known
                    { 'w-full motion-safe:animate-pulse opacity-60': percent === null },
                ]"
                :style="percent === null ? undefined : { width: `${percent}%` }"/>
        </span>

        <!-- RESULT for screen readers -->
        <span role="status" class="sr-only">{{ state === 'done' || state === 'fail' ? view.text : '' }}</span>
    </span>
</template>
