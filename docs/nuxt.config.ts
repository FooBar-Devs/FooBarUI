// The documentation of FooBar UI: a normal app built on the layer in the parent folder. Not part of the package.
export default defineNuxtConfig({
    extends: ['..'],
    compatibilityDate: '2026-08-19',

    imports: {
        dirs: ['utils/**/*.ts'],
    },

    components: [
        { path: '~/components/docs/components', pathPrefix: false, prefix: 'Docs' },
        '~/components',
    ],
});
