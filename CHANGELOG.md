# Changelog

All notable changes to React Admin Reference.
The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and versions follow [Semantic Versioning](https://semver.org/).
Record every change under [Unreleased]; `bin/release` turns it into a dated release.
User-facing notes for each release are in `release_notes/`.

## [Unreleased]

### Changed

- The nginx example says to give the upstream a name of its own for each site, and where to add a site's own listen address.

## [0.2.0] - 2026-12-23

### Added

- "Forgotten your password?" on the sign-in page, which asks for a link by email, and the page the link opens to set a new password.
  The link's token is taken out of the address bar and the history as soon as it is read.
- The API contract's endpoints for it, and the sample API's, which shows what it would have emailed in the terminal.

### Fixed

- The API contract says plainly that a field with no value is `null`; it could be read as the opposite.

## [0.1.0] - 2026-12-19

### Added

- Pages to list, view, add, edit and delete records, driven by a spec for each kind of record.
- Sign-in with a password or a passkey, sessions that renew themselves, and an account page to change the password, manage passkeys and sign out everywhere.
- Roles, which decide the pages, menus and buttons a user is offered.
- A sample API inside the dev server, which the tests run against too, and `docs/API_CONTRACT.md`, the contract it follows.
- A strict Content Security Policy with Trusted Types and cross-origin isolation, sent by `npm run preview` and the nginx site in `deploy/nginx`.
- `bin/new-app`, which starts a new app from this one.
- Versioning with `CHANGELOG.md`, `release_notes/` and `bin/release`, and a Release notes page in the app.

## [0.0.0] - 2026-12-12

### Added

- The empty repository.

[Unreleased]: https://github.com/peterlharding/react-admin-reference/compare/v0.2.0...HEAD
[0.2.0]: https://github.com/peterlharding/react-admin-reference/compare/v0.1.0...v0.2.0
[0.1.0]: https://github.com/peterlharding/react-admin-reference/compare/v0.0.0...v0.1.0
[0.0.0]: https://github.com/peterlharding/react-admin-reference/releases/tag/v0.0.0
