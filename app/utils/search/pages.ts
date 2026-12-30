// Pages the app wants to be found in the runner (Ctrl+K) and in the console's "go" command: app.config.ts ⇒ foobar.pages.
export interface RunnerPage {
    title: string;
    path: string;
    icon: string;
    description?: string;
}

export const runnerPages = () => useAppConfig().foobar.pages as RunnerPage[];
