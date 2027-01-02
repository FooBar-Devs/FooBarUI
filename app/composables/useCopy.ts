// Copying for an own button, which says itself that the text was copied (no popup). Ready-made: ButtonsCopyButton.
//
//     const { copy, copied } = useCopy();
//     <ButtonsButton @click="copy(link)">{{ copied ? 'Kopirano' : 'Kopiraj' }}</ButtonsButton>

// busy: a text or image that takes a while to arrive; copied and failed last a moment
export type CopyState = 'idle' | 'busy' | 'copied' | 'failed';

export function useCopy({ duration = 1500 } = {}) {
    // ms before a wait is shown: most copies are instant
    const BUSY_DELAY = 200;

    const state = ref<CopyState>('idle');
    let timer: ReturnType<typeof setTimeout> | undefined;
    let running = false;
    let disposed = false;

    // Runs a copy and shows how it went for a moment; a click while one is running does nothing
    async function run(task: () => Promise<CopyResult>): Promise<CopyResult | null> {
        if (running) return null;
        running = true;
        clearTimeout(timer);
        state.value = 'idle';
        timer = setTimeout(() => { state.value = 'busy'; }, BUSY_DELAY);
        try {
            const result = await task();
            if (result.error) console.error('useCopy()', result.error);
            clearTimeout(timer);
            if (disposed) return result;
            state.value = result.status === 'copied' ? 'copied' : 'failed';
            timer = setTimeout(() => { state.value = 'idle'; }, duration);
            return result;
        } finally {
            running = false;
        }
    }

    // Copies a text; null when a copy is already running
    const copy = (source: CopySource, options?: CopyOptions) => run(() => copyQuietly(source, options));

    // Copies an image
    const copyImageOf = (src: string) => run(() => writeImageClipboard(src));

    tryOnScopeDispose(() => {
        disposed = true;
        clearTimeout(timer);
    });

    return {
        copy,
        copyImage: copyImageOf,
        state: readonly(state),
        copied: computed(() => state.value === 'copied'),
        failed: computed(() => state.value === 'failed'),
    };
}
