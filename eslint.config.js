import js from '@eslint/js';
import globals from 'globals';

export default [
    { ignores: ['three.module.min.js', '**/node_modules/', 'deck/dist/'] },
    js.configs.recommended,
    {
        files: ['src/**/*.js'],
        // shared with the Node server: their own, stricter blocks below
        ignores: [
            'src/sim/**', 'src/career/catalog.js', 'src/career/medals.js',
            'src/controls/schema.js', 'src/controls/assist.js', 'src/controls/keymap.js', 'src/controls/padFamily.js', 'src/controls/padLayouts.js', 'src/controls/prompts.js',
        ],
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
        // The pure controls modules (schema, shaping, and the key map, pad family, pad layout and prompt tables that
        // follow) are loaded by the career save and by Node tests: no browser globals, and only sibling modules may
        // be imported. src/controls/controls.js (the live store) is a browser module and stays in the first block.
        files: ['src/controls/schema.js', 'src/controls/assist.js', 'src/controls/keymap.js', 'src/controls/padFamily.js', 'src/controls/padLayouts.js', 'src/controls/prompts.js'],
        languageOptions: {
            ecmaVersion: 2022,
            sourceType: 'module',
            globals: {},
        },
        rules: {
            'no-unused-vars': ['warn', { args: 'none', caughtErrors: 'none' }],
            'no-restricted-imports': ['error', {
                patterns: [{
                    regex: '^(?!\\./[\\w-]+\\.js$|\\.\\./core/i18n\\.js$)',
                    message: 'pure controls modules may import only ./*.js and ../core/i18n.js',
                }],
            }],
            'no-restricted-globals': ['error', 'document', 'window', 'localStorage', 'navigator', 'THREE', 'performance'],
        },
    },
    {
        files: ['sw.js'], // the service worker (playing offline)
        languageOptions: { ecmaVersion: 2022, sourceType: 'script', globals: globals.serviceworker },
    },
    {
        files: ['deck/app/*.js'], // the Steam Deck app's own page
        languageOptions: { ecmaVersion: 2022, sourceType: 'module', globals: globals.browser },
    },
    {
        files: ['deck/preload.cjs'],
        languageOptions: { ecmaVersion: 2022, sourceType: 'commonjs', globals: { ...globals.node, ...globals.browser } },
    },
    {
        files: ['deck/*.mjs', 'deck/test/*.mjs', 'scripts/**/*.mjs', 'tests/**/*.mjs', 'tests/helpers/player/*.js', 'server/**/*.mjs', 'eslint.config.js'],
        languageOptions: {
            ecmaVersion: 2022,
            sourceType: 'module',
            // tests pass callbacks to page.evaluate(), which run in the browser
            globals: { ...globals.node, ...globals.browser, THREE: 'readonly' },
        },
    },
];
