/// <reference types="vitest/config" />
import {defineConfig, loadEnv, type Plugin} from 'vite';
import babel from '@rolldown/plugin-babel';
import react, {reactCompilerPreset} from '@vitejs/plugin-react';

import {securityHeaders} from './deploy/securityHeaders.ts';
import {mockApi} from './mock/plugin.ts';
import {appDescription, appName} from './src/identity.ts';

// https://vite.dev/config/

// The app's name in index.html, from src/identity.ts.
const htmlIdentity = (): Plugin => ({
    name: 'html-identity',
    transformIndexHtml: (html) => html
        .replaceAll('%APP_NAME%', appName)
        .replaceAll('%APP_DESCRIPTION%', appDescription),
});

// react-data-table-component adds its styles with a <style> element as well as shipping them as a file, which
// features/records/RecordTable.tsx imports. The Content-Security-Policy would refuse the element and log an error, so
// it is taken out of the build; if a new version of the library does it differently, the build says so.
const noInjectedStyles = (): Plugin => ({
    name: 'no-injected-styles',
    apply: 'build',
    transform: {
        filter: {id: /react-data-table-component\/dist\/index\.mjs$/},
        handler: (code) => {
            const guard = 'if(typeof document>"u")return;';
            if (!code.includes(guard)) {
                throw new Error('react-data-table-component no longer adds its styles as vite.config.ts expects');
            }
            return {code: code.replace(guard, 'return;'), map: null};
        },
    },
});

// The libraries every page needs, in chunks of their own so the browser keeps them cached across releases. A library
// only a lazily loaded page uses (such as react-markdown) is left out, so it stays with that page.
const libraryChunks = [
    {name: 'react', packages: ['react', 'react-dom', 'scheduler', 'react-router', 'cookie', 'set-cookie-parser']},
    {name: 'redux', packages: ['@reduxjs', 'redux', 'react-redux', 'redux-thunk', 'immer', 'reselect', 'async-mutex']},
    {name: 'ui', packages: ['react-bootstrap', '@restart', '@popperjs', 'dom-helpers', 'classnames', 'uncontrollable',
        'prop-types', 'react-transition-group', 'warning', 'invariant', '@fortawesome']},
    {name: 'forms', packages: ['react-hook-form', '@hookform', 'yup', 'tiny-case', 'property-expr', 'toposort']},
];

export default defineConfig(({mode}) => {
    // The dev server's settings come from .env (see .env.example), overridable by .env.local or the shell. The ''
    // prefix loads them for this file only.
    const env = loadEnv(mode, process.cwd(), '');

    // Any VITE_* setting is compiled into the bundle, for anyone to read, and the app reads none: refuse them rather
    // than risk shipping a credential.
    const exposed = Object.keys(env).filter((name) => name.startsWith('VITE_'));
    if (exposed.length > 0) {
        throw new Error(`Unexpected setting ${exposed.join(', ')}: every VITE_* setting is public and the app reads `
            + 'none, so remove it from the .env files (or the shell).');
    }

    const address = {
        host: env.APP_HOST || 'localhost',     // not 127.0.0.1: passkeys need a name
        port: Number(env.APP_PORT || 8200),
        strictPort: true,       // fail rather than silently move to the next port if it is taken
        // Host names answered besides localhost: Vite refuses others (DNS-rebinding protection).
        allowedHosts: (env.APP_ALLOWED_HOSTS ?? '').split(',').map((h) => h.trim()).filter(Boolean),
        // The API on the app's own origin, as the web server does in production (deploy/nginx). Without an API_URL,
        // the sample API answers instead.
        proxy: (env.API_URL)
            ? Object.fromEntries(['/api', '/images'].map((path) => [path, {target: env.API_URL}]))
            : undefined,
    };

    return {
        // The React Compiler memoizes components and hooks, so the code has no useMemo or useCallback of its own.
        plugins: [react(), babel({presets: [reactCompilerPreset()]}), htmlIdentity(), noInjectedStyles(),
            ...((env.API_URL) ? [] : [mockApi()])],
        server: address,
        // The built app under the headers production gives it, so that what they would break shows here first.
        preview: {...address, headers: securityHeaders},
        build: {
            rolldownOptions: {
                output: {
                    codeSplitting: {
                        groups: libraryChunks.map(({name, packages}) => ({
                            name,
                            test: new RegExp(`[\\\\/]node_modules[\\\\/](${packages.join('|')})[\\\\/]`),
                        })),
                    },
                },
            },
        },
        test: {
            globals: true,
            environment: 'jsdom',
            setupFiles: './src/setupTests.ts',
            unstubGlobals: true,
            restoreMocks: true,
        },
    };
});
