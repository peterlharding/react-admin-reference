# API contract

What the app expects of its API, and what the sample API in `mock/api.ts` does.
Everything is under `/api/v1`, on the app's own origin.
Bodies are JSON with snake_case names.

## Errors

* A refusal is `{"detail": "<reason>"}`, shown to the user as it is, so write it as a sentence without its full stop.
* A request that fails validation is 422 with FastAPI's list, `{"detail": [{"loc": ["body", "<field>"], "msg": "<reason>"}]}`, and the form shows each reason beside its field.
* 401 means not signed in, or an expired token: the app renews the session once and retries.
  403 means signed in but not allowed: the app never retries.
* 429 carries `Retry-After` in seconds.
* 404 is for a record that does not exist, and 409 for a change that conflicts with other data, such as deleting an author who has books.

Every answer carries `Cache-Control: no-store`.

## Sessions

Endpoints are under `/auth`.
Those marked *cookie* read or set the refresh cookie: they must refuse a request with no `X-Requested-With` header, or whose `Sec-Fetch-Site` is present and not `same-origin`, with a 403.

| Endpoint | Body | Answer |
| --- | --- | --- |
| `POST /authenticate` (*cookie*) | `username`, `password`, `refresh_cookie: true` | a session |
| `POST /refresh-token` (*cookie*) | none | a session |
| `POST /logout` (*cookie*) | none; the bearer token is optional | 204, always |
| `POST /revoke-all` | none | 200; every session of the user's is over |
| `POST /change-password` (*cookie*) | `current_password`, `new_password` | a session; the user's others are over |

A session is:

```json
{"token": "<access token>", "refresh_interval": 900,
 "user": {"guid": "...", "username": "...", "email": null, "first_name": null, "last_name": null, "roles": ["editor"]}}
```

* `refresh_interval` is the access token's life in seconds; the app renews it a minute before the end.
* The refresh token is a cookie: `HttpOnly; Secure; SameSite=Strict; Path=/api/v1/auth`, with no `Domain`.
  Each works once, and one sent again ends the session.
* A 401 from `/refresh-token` is the only thing that signs the user out, so never answer 401 for an outage.
* A wrong current password is 403, not 401.
* The roles are `viewer`, `editor`, `manager` and `admin`, each able to do what the ones before it can.

## A forgotten password

None of these needs a session or the cookie.

| Endpoint | Body | Answer |
| --- | --- | --- |
| `POST /password-reset` | `email` | 202, whether or not the address is known; the email goes after the answer |
| `POST /password-reset/check` | `token` | `username`, if the link still works |
| `POST /password-reset/complete` | `token`, `new_password` | 204; every session of the user's is over |

* The email links to `/reset-password#token=<token>` on the app's own origin.
  After `#`, the token is in no server's log or `Referer` header, and the app takes it out of the address bar.
* A link works once, for at most 30 minutes, and stops working when the password changes or a newer link is asked for.
* A link that does not work is 400 with a `detail` saying so, and a new password that is too short is a 422 on `new_password`.
* Asking is throttled by address and by email address, and every request counts, found or not; answer with 429.
* An API that cannot send email answers `/password-reset` with 503 and a `detail` saying whom to ask.
* Setting a new password signs nobody in.

## Passkeys

WebAuthn Level 3, with the options and credentials in its standard JSON forms.

| Endpoint | Body | Answer |
| --- | --- | --- |
| `POST /passkey/options` | none | `challenge_id`, `options` to sign in with |
| `POST /passkey/authenticate` (*cookie*) | `challenge_id`, `credential`, `refresh_cookie: true` | a session |
| `GET /passkeys` | | the user's: `id`, `name`, `created`, `last_used` |
| `POST /passkeys/options` | `current_password` | `challenge_id`, `options` to make one with |
| `POST /passkeys` | `challenge_id`, `name`, `credential` | 201, the passkey |
| `DELETE /passkeys/{id}` | | 204 |

* A challenge works once, for at most five minutes, and only for what it was made for: signing in, or that user adding a passkey.
  The sign-in page asks for one whenever it opens, so keep them cheaply.
* Ask for discoverable credentials and user verification: `residentKey` and `userVerification` both `required`.
* Check with a WebAuthn library (the sample API's checks are a sketch): the challenge, the origin, the relying party, the signature, the user-verified flag and the signature counter.
* Throttle failures as for passwords, and answer them all with one 401.
* Adding one needs the current password, so that an unattended session cannot be turned into a lasting way in.

## Records

Each kind of record is served the same way, e.g. at `/books`.

| Endpoint | Answer |
| --- | --- |
| `GET /books?limit=1000` | a list of them |
| `POST /books` | 201, the new one |
| `GET /books/7` | one |
| `PUT /books/7` | it, with every editable field replaced |
| `DELETE /books/7` | 204 |
| `GET /authors/7/books` | an author's books |

Every record has a numeric `id`.
Dates are `YYYY-MM-DD`, moments are ISO 8601 with a time zone, and a field with no value is `null`.
A user is a record too, at `/users`, and takes a `password` when added, and when edited if it is to change.

`GET /instance-metadata` gives `app_version` and `db_version`, for the foot of each page.
