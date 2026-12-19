// Where the app finds its API, and how it writes amounts.
//
// The app is served from the API's own origin: in development the Vite dev server passes /api to it (vite.config.ts),
// and in production the web server does (deploy/nginx). So the browser sees one site: the refresh cookie (HttpOnly,
// SameSite=Strict) is first-party, the API needs no CORS, and the Content Security Policy allows no other host.

/** The root of the API's routes. Absolute, so that tests can make requests for it too. */
export const apiRoot = `${window.location.origin}/api/v1`;

export const locale = 'en-AU';
