// A page whose code is still loading after a click (AppPageLoading sets it): shown once it takes a while, with the path
// it goes to, so the menu can mark that link and hold the others
export function usePageLoading() {
    const visible = useState('page-loading', () => false);
    const target = useState<string | null>('page-loading-target', () => null);
    return { visible, target };
}
