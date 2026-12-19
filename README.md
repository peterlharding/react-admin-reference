# React Admin Reference

A reference React admin app, to start new ones from.
It is a working app: sign-in with passwords and passkeys, roles, and pages to list, view, add, edit and delete records, all over a sample API with made-up data.

## Running it

```sh
npm install
npm run dev               # http://localhost:8200
```

Sign in as `admin`, `manager`, `editor` or `viewer`; the dev server prints the password.
The sample API keeps its data in memory, so a restart puts it back.

To use a real API, copy `.env.example` to `.env` and set `API_URL`.
`docs/API_CONTRACT.md` says what it must do.

`make check` runs everything that must pass before a change is done: the versioning check, types, lint, unused code, tests and the build.
`npm run preview` serves the build with production's security headers.

## Starting a new app from it

```sh
bin/new-app ../stock-admin "Stock Admin" "Administers the stock system"
```

This makes a new repository there with this app under its own name, at version 0.1.0.
Then:

1. Set `APP_PORT` in `.env`, and `API_URL` once there is an API.
2. Replace the sample records with the app's own (`docs/ARCHITECTURE.md`, "How to").
3. Fill in `deploy/nginx/site.conf.example` for its host.

## Reading further

* `docs/ARCHITECTURE.md` - how it is put together, how to extend it, its security and its versioning.
* `docs/API_CONTRACT.md` - what it expects of its API.
