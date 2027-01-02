import type { Directive } from 'vue';

// v-mark-text="query" or v-mark-text="{ query, words: true }": marks a text inside the element, and again whenever it is
// rendered (the names of a list that is filtered)
type Binding = string | ({ query: string } & FindTextOptions) | null | undefined;
type El = HTMLElement & { __textMarks?: TextMarks };

// Takes the old marks away and marks the text that is in the element now
const mark = (el: El, binding: Binding): void => {
    el.__textMarks?.clear();
    delete el.__textMarks;
    const { query, ...options } = typeof binding === 'string' ? { query: binding } : binding ?? { query: '' };
    if (query.trim() && canHighlight()) el.__textMarks = markText(el, query, options);
};

const markTextDirective: Directive<El, Binding> = {
    mounted: (el, binding) => mark(el, binding.value),
    updated: (el, binding) => mark(el, binding.value),
    beforeUnmount: (el) => mark(el, null),
};

export default defineNuxtPlugin((nuxtApp) => {
    nuxtApp.vueApp.directive('mark-text', markTextDirective);
});
