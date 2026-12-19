// The headers every response of the built app carries. `npm run preview` sends them (vite.config.ts), and a test
// checks that the nginx site (deploy/nginx) has the same ones.

const contentSecurityPolicy = {
    'default-src': '\'none\'',
    'script-src': '\'self\'',
    'style-src': '\'self\'',                    // no inline styles; those React sets go through the DOM, which is allowed
    'img-src': '\'self\' data:',                // data: for the icons in Bootstrap's stylesheet
    'font-src': '\'self\'',
    'connect-src': '\'self\'',                  // the API is on the app's own origin
    'base-uri': '\'none\'',
    'form-action': '\'self\'',
    'frame-ancestors': '\'none\'',
    // Trusted Types: the browser refuses any script or HTML made from a string, which is how most cross-site
    // scripting gets in. Neither the app nor its libraries make any.
    'require-trusted-types-for': '\'script\'',
    'trusted-types': '\'none\'',
};

export const securityHeaders: Record<string, string> = {
    'Content-Security-Policy': Object.entries(contentSecurityPolicy).map((rule) => rule.join(' ')).join('; '),
    // The page shares no process or window with another site's.
    'Cross-Origin-Opener-Policy': 'same-origin',
    'Cross-Origin-Embedder-Policy': 'require-corp',
    'Cross-Origin-Resource-Policy': 'same-origin',
    'Permissions-Policy': 'camera=(), geolocation=(), microphone=(), payment=(), usb=(), '
        + 'publickey-credentials-create=(self), publickey-credentials-get=(self)',
    'Referrer-Policy': 'same-origin',
    'X-Content-Type-Options': 'nosniff',
};
