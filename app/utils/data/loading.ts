// Shapes of the skeleton of DataLoading
export const LOADING_SKELETONS = ['text', 'article', 'list', 'cards', 'tiles', 'table', 'form', 'profile', 'media', 'chat', 'chart'] as const;
export type LoadingSkeleton = typeof LOADING_SKELETONS[number];
