// Asks before unsaved changes are left (useLeaveGuard). 00 in front and l before p: it runs before the page counts as loading
// (00.pageLoading) and before the app's own middleware
export default defineNuxtRouteMiddleware(async (to, from) => {
    if (import.meta.server || useNuxtApp().isHydrating) return;
    if (!await allowLeave(to, from)) return false;
});
