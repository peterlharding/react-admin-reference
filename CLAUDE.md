# CLAUDE.md

## About this repository

The reference React admin app that new ones are started from with `bin/new-app`.
This repository is public: nothing in it may name, describe or come from a client's system; its data is made up.
Improve a pattern here first, then carry it to the apps made from it.
Keep it small: what only one app needs belongs in that app.

## Commands

```sh
npm run dev       # http://localhost:8200, with the sample API in mock/ unless API_URL is set in .env
make check        # versioning, types, lint, unused code, tests, build: must all pass before a change is done
npx vitest run src/records/form.test.ts   # one test file
npm run preview   # the build, under production's security headers
```

Read `docs/ARCHITECTURE.md` before changing how the app is put together, and `docs/API_CONTRACT.md` before changing what it asks of its API.

## Rules

* A kind of record is a spec in `src/records/specs.ts`, not pages of its own, unless it needs something the generic pages cannot do.
* When a page needs something the API lacks, change the API and its contract first, rather than working around it here.
* Never add a `VITE_*` setting (the build refuses them), keep a token anywhere but memory, or load anything from another host.
* Every request that sends or sets the refresh cookie goes through `src/services/session.ts`, under its lock.
* No `useMemo` or `useCallback`: the React Compiler does it.
* Test through the app and the sample API (`src/test/helpers.tsx`); use `intercept` only for what the sample API cannot do, such as fail.
* Check a change in the browser too, and a new library under `npm run preview`, where the Content Security Policy applies.
* Record every change under `[Unreleased]` in `CHANGELOG.md`, and what users would notice in `release_notes/next.md`.
  Never edit the version by hand: `bin/release` sets it.
