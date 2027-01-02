// Pages the app wants to be found in the runner (Ctrl+K) and in the console's "go" command: app.config.ts ⇒ foobar.pages.
export interface RunnerPage {
    title: string;
    path: string;
    icon: string;
    description?: string;
}

// pages the menus of the app add (AppNavigation), by menu
const menuPages = shallowReactive(new Map<symbol, RunnerPage[]>());

// Adds the pages of a menu, or changes them; an empty list takes them away
export function setRunnerPages(menu: symbol, pages: RunnerPage[]): void {
    if (pages.length) menuPages.set(menu, pages);
    else menuPages.delete(menu);
}

// The pages of app.config.ts, then those of the menus that are not among them
export function runnerPages(): RunnerPage[] {
    const pages = new Map((useAppConfig().foobar.pages as RunnerPage[]).map((page) => [page.path, page]));
    for (const page of [...menuPages.values()].flat()) if (!pages.has(page.path)) pages.set(page.path, page);
    return [...pages.values()];
}
