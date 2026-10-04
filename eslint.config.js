import js from '@eslint/js';
import globals from 'globals';

export default [
    { ignores: ['three.module.min.js', 'node_modules/'] },
    js.configs.recommended,
    {
        files: ['src/**/*.js'],
        // shared with the Node server: their own, stricter blocks below
        ignores: ['src/sim/**', 'src/career/catalog.js', 'src/career/medals.js'],
        languageOptions: {
            ecmaVersion: 2022,
            sourceType: 'module',
            globals: { ...globals.browser, THREE: 'readonly' }, // published by src/core/three.js (main.js imports it first)
        },
        rules: {
            'no-unused-vars': ['warn', { args: 'none', caughtErrors: 'none' }],
        },
    },
    {
        // src/sim is imported by the Node multiplayer server too: no browser globals, and imports only from an
        // allow-list (a browser-only import there would crash the server process). Time comes from the world adapter.
        files: ['src/sim/**/*.js'],
        languageOptions: {
            ecmaVersion: 2022,
            sourceType: 'module',
            globals: {},
        },
        rules: {
            'no-unused-vars': ['warn', { args: 'none', caughtErrors: 'none' }],
            'no-restricted-imports': ['error', {
                patterns: [{
                    regex: '^(?!\\./[\\w-]+\\.js$|\\.\\./config\\.js$|\\.\\./\\.\\./three\\.module\\.min\\.js$)',
                    message: 'src/sim may import only ./*.js, ../config.js and ../../three.module.min.js',
                }],
            }],
            'no-restricted-globals': ['error', 'document', 'window', 'localStorage', 'navigator', 'THREE', 'performance'],
        },
    },
    {
        // The pure career tables (ranks, cosmetics, medals) are imported by the server too: same rules as src/sim,
        // and only sibling modules may be imported.
        files: ['src/career/catalog.js', 'src/career/medals.js'],
        languageOptions: {
            ecmaVersion: 2022,
            sourceType: 'module',
            globals: {},
        },
        rules: {
            'no-unused-vars': ['warn', { args: 'none', caughtErrors: 'none' }],
            'no-restricted-imports': ['error', {
                patterns: [{
                    regex: '^(?!\\./[\\w-]+\\.js$)',
                    message: 'pure career modules (shared with the server) may import only ./*.js',
                }],
            }],
            'no-restricted-globals': ['error', 'document', 'window', 'localStorage', 'navigator', 'THREE', 'performance'],
        },
    },
    {
        files: ['scripts/**/*.mjs', 'tests/**/*.mjs', 'server/**/*.mjs', 'eslint.config.js'],
        languageOptions: {
            ecmaVersion: 2022,
            sourceType: 'module',
            // tests pass callbacks to page.evaluate(), which run in the browser
            globals: { ...globals.node, ...globals.browser, THREE: 'readonly' },
        },
    },
];
