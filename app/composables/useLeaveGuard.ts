// Asks before the page is left with unsaved changes: a dialog on a change of route, the browser's own question on closing
// or reloading the tab. busy (a save in progress) keeps the page until it is done. Called in a page's setup:
//     useLeaveGuard(hasChanges, { busy: saving });
export function useLeaveGuard(hasChanges: MaybeRefOrGetter<boolean>, options: {
    busy?: MaybeRefOrGetter<boolean>;   // nothing is asked and the page stays
    title?: string;                     // the dialog's texts, default: translated general ones
    message?: string;
    confirmText?: string;
    cancelText?: string;
} = {}): void {
    let confirmation: Promise<boolean> | null = null;
    let stopBeforeUnload: (() => void) | null = null;

    onBeforeRouteLeave(async () => {
        if (toValue(options.busy)) return false;
        if (!toValue(hasChanges)) return true;
        // a second attempt while the question is open waits for the same answer
        confirmation ??= confirmDialog({
            title: options.title ?? translate('ui.leaveGuard.title'),
            message: options.message ?? translate('ui.leaveGuard.message'),
            confirmText: options.confirmText ?? translate('ui.leaveGuard.leave'),
            cancelText: options.cancelText ?? translate('ui.leaveGuard.stay'),
            color: 'error',
        }).finally(() => { confirmation = null; });
        return await confirmation === true && !toValue(options.busy);
    });

    // only while there are changes: a page with this listener is not kept in the browser's back / forward cache
    watch(() => toValue(hasChanges), (dirty) => {
        stopBeforeUnload?.();
        stopBeforeUnload = dirty ? useEventListener(window, 'beforeunload', (event: BeforeUnloadEvent) => event.preventDefault()) : null;
    }, { immediate: true, flush: 'sync' });

    onScopeDispose(() => stopBeforeUnload?.());
}
