# Architecture

A React single-page app with no back end of its own.
`docs/API_CONTRACT.md` is what it expects of its API.

## The stack

| What | With |
| --- | --- |
| UI | React 19 with the React Compiler, react-bootstrap 2 on Bootstrap 5, react-data-table-component |
| Routing | React Router 8, data mode |
| State and requests | Redux Toolkit with RTK Query |
| Forms | react-hook-form with yup |
| Build and tests | Vite 8, TypeScript 6, Vitest 5 with Testing Library, ESLint 10, knip |

TypeScript stays at 6.0 until typescript-eslint supports 7.

## One origin

The app and its API are served from one origin.
In development the Vite dev server passes `/api` and `/images` to the API (`vite.config.ts`), and in production the web server does (`deploy/nginx/site.conf.example`).
So the refresh cookie is first-party, the API needs no CORS, and the Content Security Policy names no other host.

The app has no settings: the API is always at `/api/v1` (`src/config.ts`).
A `VITE_*` setting is compiled into the bundle for anyone to read, so `vite.config.ts` refuses any.

## The sample API

With no `API_URL` in `.env`, the dev server answers `/api` itself, from `mock/`.
It keeps made-up data in memory and follows the contract's rules: tokens expire, cookies work once, sign-in is throttled, passkey signatures are checked and roles are enforced.
The tests run the app against it too (`src/test/helpers.tsx`), so they cover the app's side of the contract rather than canned answers.
It is never part of the build.

## Layout

* `src/identity.ts` - the app's name, wherever it is shown.
* `src/records/specs.ts` - every kind of record the app shows, as data: its fields, who may do what, and the lists on its page (`spec.ts` says what a spec holds).
* `src/features/records/` - the list, view, edit and new pages that every spec drives.
* `src/features/auth/` - the session's state, the sign-in page, a forgotten password, and the user's own account page.
* `src/features/toasts/` - the messages in the corner.
* `src/services/session.ts` - everything about signing in, renewing and signing out.
* `src/services/api.ts` - the RTK Query API, which pages use through its hooks.
* `src/app/routes.tsx` - every page, with the lowest role that may open it; `src/components/menu.ts` - the top bar.
* `src/app/access.ts` - the roles.
* `mock/` - the sample API; `deploy/` - the security headers and the nginx site.

## How to

**Add a kind of record.**
Write its spec in `src/records/specs.ts`, add it to `allSpecs`, and add it to the menu.
Its pages, their routes and their role checks follow.
While there is no real API for it, add its table to `mock/data.ts`.

**Add a page of another sort.**
Write the component around `components/Page.tsx`, which gives it its heading and the tab's title, and add it to `appRoutes` with its role.

**Add an endpoint.**
Add it to `src/services/api.ts` with the tags it provides or invalidates.
If it fails, a toast says so; if its page says why itself, list it in `src/app/errorToasts.ts`.

**Remove the sample records.**
Delete their specs, menu items and `mock/data.ts` tables; the type check and the tests then name what still refers to them.

## Security

* The access token is held in memory only, and the refresh token in an HttpOnly cookie, so neither can be read from storage.
  One request at a time uses the cookie, across all the browser's tabs (Web Locks), because the API ends a session whose used cookie is sent again.
* Passkeys sign in beside passwords: from the username field's suggestions, or the button.
  They use the browser's own WebAuthn API, with no library, and work on HTTPS or `localhost` only (not `127.0.0.1`).
* The Content Security Policy allows only the app's own files, with no inline script or style, and Trusted Types refuse scripts and HTML made from strings.
  `npm run preview` serves the build with the same headers as nginx (`deploy/securityHeaders.ts`), so check a new library there.
* The token of a link to set a forgotten password comes after `#`, so no server sees it, and the app takes it out of the address bar and the history at once.
* Roles decide what the app offers; the API decides what is allowed.
* npm runs no package's install scripts and takes no version less than a week old (`.npmrc`).

## Versioning

`package.json` holds a semantic version (`version`).

* Record every change under `[Unreleased]` in `CHANGELOG.md`.
* Add user-facing notes for the next release to `release_notes/next.md`; the app shows each release's notes on its Release notes page.
* `bin/release check` verifies the version, changelog, release notes and tags agree.
* `bin/release patch|minor|major` bumps the version, dates the changelog, moves the notes to `release_notes/vX.Y.Z.md`, then commits and tags. It never pushes.
