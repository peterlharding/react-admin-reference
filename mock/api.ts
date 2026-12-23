import {createHash, createPublicKey, randomBytes, randomUUID, timingSafeEqual, verify} from 'node:crypto';

import {hasRole, type Role} from '../src/app/access.ts';
import {related, type Row, samplePassword, sampleTables, type Table} from './data.ts';

// ---------------------------------------------------------------------------
// The sample API, which answers when no API_URL is set: the contract of docs/API_CONTRACT.md, over made-up data kept
// in memory. It follows a real API's rules closely enough to develop and test the app against (tokens that expire,
// cookies that work once, throttled sign-in, verified passkeys, roles), but it is not one: passwords are in plain
// text, and tokens are not signed. It is never part of the built app.

const ACCESS_SECONDS = 900;
const REFRESH_SECONDS = 90 * 24 * 3600;
const CHALLENGE_MS = 5 * 60 * 1000;
const FREE_ATTEMPTS = 5;
const PASSWORD_MIN = 12;
const RESET_MS = 30 * 60 * 1000;

// Not the plain 'refresh_token' of the contract: cookies ignore the port, so it would clash with another app being
// developed on this machine.
const COOKIE = 'sample_refresh_token';

const json = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
    new Response(JSON.stringify(body), {status, headers: {
        'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...headers,
    }});

const noContent = (headers: Record<string, string> = {}) => new Response(null, {status: 204, headers});

/** A refusal, thrown from anywhere in a request and answered as FastAPI does. */
class Refused extends Error {
    readonly status: number;
    readonly detail: unknown;
    readonly headers: Record<string, string>;

    constructor(status: number, detail: unknown, headers: Record<string, string> = {}) {
        super(String(detail));
        this.status = status;
        this.detail = detail;
        this.headers = headers;
    }
}

const base64url = (data: string | Buffer) => Buffer.from(data).toString('base64url');
const sha256 = (data: Buffer) => createHash('sha256').update(data).digest();

type Body = Record<string, unknown>;

interface RefreshToken {
    family: string;
    userId: number;
    used: boolean;
}

interface Passkey {
    id: string;                 // the credential's id, which is how sign-in finds it
    userId: number;
    name: string;
    created: string;
    lastUsed: string | null;
    publicKey: string;          // SPKI, base64url
}

interface ResetLink {
    userId: number;
    expires: number;
}

/** An email the sample API would have sent. */
export interface SentMail {
    to: string;
    subject: string;
    body: string;
}

interface Challenge {
    value: string;
    userId: number | null;      // the user adding a passkey; null for a sign-in
    expires: number;
}

// The parts of a credential's JSON form that are checked (WebAuthn Level 3, RegistrationResponseJSON and
// AuthenticationResponseJSON).
interface CredentialJson {
    id: string;
    response: {
        clientDataJSON: string;
        authenticatorData?: string;
        signature?: string;
        publicKey?: string;
        publicKeyAlgorithm?: number;
    };
}

// ---------------------------------------------------------------------------

export const createMockApi = ({onMail = (_mail: SentMail) => {}} = {}) => {

    const tables = sampleTables();
    const passwords = new Map(tables.users.rows.map((user) => [user.id, samplePassword]));
    const accessTokens = new Map<string, {userId: number, expires: number, family: string}>();
    const refreshTokens = new Map<string, RefreshToken>();
    const passkeys: Passkey[] = [];
    const challenges = new Map<string, Challenge>();
    const resetLinks = new Map<string, ResetLink>();
    const resetsAsked = new Map<string, number>();
    const outbox: SentMail[] = [];
    let failures = {count: 0, lockedUntil: 0};

    const userById = (id: number): Row | undefined => tables.users.rows.find((user) => user.id === id && user.is_active);

    // ----- Sessions

    const endSessions = (gone: (session: {userId: number, family: string}) => boolean) => {
        for (const store of [accessTokens, refreshTokens]) {
            for (const [token, session] of store) {
                if (gone(session)) {
                    store.delete(token);
                }
            }
        }
    };

    const cookieHeader = (value: string, maxAge: number) => ({
        'Set-Cookie': `${COOKIE}=${value}; Path=/api/v1/auth; HttpOnly; SameSite=Strict; Max-Age=${maxAge}`,
    });

    const startSession = (user: Row, family: string = randomUUID()) => {
        const token = [{alg: 'none', typ: 'JWT'}, {sub: user.guid, jti: randomUUID()}]
            .map((part) => base64url(JSON.stringify(part))).join('.') + '.';
        const refresh = randomBytes(32).toString('base64url');
        accessTokens.set(token, {userId: user.id, family, expires: Date.now() + ACCESS_SECONDS * 1000});
        refreshTokens.set(refresh, {userId: user.id, family, used: false});
        const {guid, username, email, first_name, last_name, role} = user;
        return json({
            token, token_type: 'bearer', refresh_interval: ACCESS_SECONDS, refresh_token: null,
            user: {guid, username, email, first_name, last_name, roles: [role]},
        }, 200, cookieHeader(refresh, REFRESH_SECONDS));
    };

    const session = (request: Request) => {
        const token = /^Bearer (.+)$/.exec(request.headers.get('Authorization') ?? '')?.[1] ?? '';
        const live = accessTokens.get(token);
        const user = (live && live.expires > Date.now()) ? userById(live.userId) : undefined;
        if (!user || !live) {
            throw new Refused(401, 'Not signed in, or the token has expired', {'WWW-Authenticate': 'Bearer'});
        }
        return {user, family: live.family};
    };

    const requireRole = (request: Request, minimum: Role): Row => {
        const {user} = session(request);
        if (!hasRole(user.role as Role, minimum)) {
            throw new Refused(403, `This needs the ${minimum} role`);
        }
        return user;
    };

    // Requests that use the cookie must come from a script on this origin: X-Requested-With cannot be sent by another
    // site's form, and browsers say in Sec-Fetch-Site where a request came from.
    const requireSameOrigin = (request: Request) => {
        if (!request.headers.get('X-Requested-With')) {
            throw new Refused(403, 'Missing X-Requested-With header');
        }
        if (!['same-origin', null].includes(request.headers.get('Sec-Fetch-Site'))) {
            throw new Refused(403, 'Cross-site request');
        }
    };

    // ----- Sign-in

    const throttled = <T>(attempt: () => T): T => {
        const wait = Math.ceil((failures.lockedUntil - Date.now()) / 1000);
        if (wait > 0) {
            throw new Refused(429, 'Too many attempts', {'Retry-After': String(wait)});
        }
        try {
            const result = attempt();
            failures = {count: 0, lockedUntil: 0};
            return result;
        } catch (error) {
            const count = failures.count + 1;
            const seconds = Math.min(2 ** (count - FREE_ATTEMPTS - 1), 900);
            failures = {count, lockedUntil: (count > FREE_ATTEMPTS) ? Date.now() + seconds * 1000 : 0};
            throw error;
        }
    };

    const signedInNow = (user: Row) => {
        user.last_login_date = new Date().toISOString();
        return startSession(user);
    };

    const checkPassword = (user: Row, password: unknown) => {
        if (passwords.get(user.id) !== password) {
            throw new Refused(403, 'That is not your current password');
        }
    };

    const checkNewPassword = (password: unknown, field: string) => {
        if (String(password ?? '').length < PASSWORD_MIN) {
            throw new Refused(422, [{loc: ['body', field], msg: `Use at least ${PASSWORD_MIN} characters`}]);
        }
    };

    // ----- A forgotten password

    const forgetResetLinks = (userId: number) => {
        for (const [token, link] of resetLinks) {
            if (link.userId === userId) {
                resetLinks.delete(token);
            }
        }
    };

    const resetLinkUser = (token: unknown): Row => {
        const link = resetLinks.get(String(token));
        const user = (link && link.expires > Date.now()) ? userById(link.userId) : undefined;
        if (!user) {
            throw new Refused(400, 'This link has expired or been used. Ask for a new one');
        }
        return user;
    };

    // ----- Passkeys

    const newChallenge = (userId: number | null) => {
        const id = randomUUID();
        const value = randomBytes(32).toString('base64url');
        challenges.set(id, {value, userId, expires: Date.now() + CHALLENGE_MS});
        return {id, value};
    };

    // A challenge works once, and the credential must have been made for it, on this origin.
    const checkClientData = (request: Request, body: Body, type: string, userId: number | null): CredentialJson => {
        const challenge = challenges.get(String(body.challenge_id));
        challenges.delete(String(body.challenge_id));
        if (!challenge || challenge.expires < Date.now() || challenge.userId !== userId) {
            throw new Refused(401, 'That took too long. Please try again');
        }
        const credential = body.credential as CredentialJson;
        const clientData = JSON.parse(Buffer.from(credential.response.clientDataJSON, 'base64url').toString());
        if (clientData.type !== type || clientData.challenge !== challenge.value
            || clientData.origin !== new URL(request.url).origin) {
            throw new Refused(401, 'The passkey was not accepted');
        }
        return credential;
    };

    // The signature over the authenticator's data and the request, the site it was made for, and that the user was
    // there (bit 0) and verified by the device (bit 2).
    const verifySignature = (request: Request, {response}: CredentialJson, passkey: Passkey) => {
        const data = Buffer.from(response.authenticatorData ?? '', 'base64url');
        const signed = Buffer.concat([data, sha256(Buffer.from(response.clientDataJSON, 'base64url'))]);
        const key = createPublicKey({key: Buffer.from(passkey.publicKey, 'base64url'), format: 'der', type: 'spki'});
        const site = sha256(Buffer.from(new URL(request.url).hostname));
        return data.length >= 37 && timingSafeEqual(data.subarray(0, 32), site) && (data[32] & 0b101) === 0b101
            && verify('sha256', signed, key, Buffer.from(response.signature ?? '', 'base64url'));
    };

    const passkeyJson = ({id, name, created, lastUsed}: Passkey) => ({id, name, created, last_used: lastUsed});

    // ----- /auth

    const auth: Record<string, (request: Request, body: Body, cookie: string | undefined) => Response> = {

        'POST authenticate': (request, body) => {
            requireSameOrigin(request);
            return throttled(() => {
                const name = String(body.username).toLowerCase();
                const user = tables.users.rows.find((u) => String(u.username).toLowerCase() === name && u.is_active);
                if (!user || passwords.get(user.id) !== body.password) {
                    throw new Refused(401, 'Invalid username or password');
                }
                return signedInNow(user);
            });
        },

        'POST refresh-token': (request, _body, cookie) => {
            requireSameOrigin(request);
            const held = (cookie) ? refreshTokens.get(cookie) : undefined;
            const user = (held) ? userById(held.userId) : undefined;
            if (held?.used) {
                endSessions(({family}) => family === held.family);
            }
            if (!held || held.used || !user) {
                throw new Refused(401, (held?.used) ? 'Refresh token was already used; sign in again' : 'Not signed in',
                    {'WWW-Authenticate': 'Bearer', ...cookieHeader('', 0)});
            }
            held.used = true;
            return startSession(user, held.family);
        },

        'POST logout': (request, _body, cookie) => {
            requireSameOrigin(request);
            const held = (cookie) ? refreshTokens.get(cookie) : undefined;
            if (held) {
                endSessions(({family}) => family === held.family);
            }
            return noContent(cookieHeader('', 0));
        },

        'POST revoke-all': (request) => {
            const {user} = session(request);
            endSessions(({userId}) => userId === user.id);
            return json({revoked_before: new Date().toISOString()}, 200, cookieHeader('', 0));
        },

        'POST change-password': (request, body) => {
            requireSameOrigin(request);
            const {user} = session(request);
            checkPassword(user, body.current_password);
            checkNewPassword(body.new_password, 'new_password');
            passwords.set(user.id, String(body.new_password));
            forgetResetLinks(user.id);
            endSessions(({userId}) => userId === user.id);
            return startSession(user);
        },

        'POST password-reset': (request, body) => {
            const email = String(body.email ?? '').trim().toLowerCase();
            if (!/^[^@\s]+@[^@\s]+$/.test(email)) {
                throw new Refused(422, [{loc: ['body', 'email'], msg: 'Enter an email address'}]);
            }
            // Every request counts, found or not, so that nobody can fill someone's inbox.
            const asked = (resetsAsked.get(email) ?? 0) + 1;
            resetsAsked.set(email, asked);
            if (asked > FREE_ATTEMPTS) {
                throw new Refused(429, 'Too many attempts', {'Retry-After': '60'});
            }
            for (const user of tables.users.rows.filter((u) => String(u.email).toLowerCase() === email && u.is_active)) {
                forgetResetLinks(user.id);
                const token = randomBytes(32).toString('base64url');
                resetLinks.set(token, {userId: user.id, expires: Date.now() + RESET_MS});
                const mail = {
                    to: String(user.email), subject: 'Set a new password',
                    body: `To set a new password for ${user.username}, open ${new URL(request.url).origin}/reset-password#token=${token} within 30 minutes.`,
                };
                outbox.push(mail);
                onMail(mail);
            }
            return json(null, 202);
        },

        'POST password-reset/check': (_request, body) => json({username: resetLinkUser(body.token).username}),

        'POST password-reset/complete': (_request, body) => {
            const user = resetLinkUser(body.token);
            checkNewPassword(body.new_password, 'new_password');
            passwords.set(user.id, String(body.new_password));
            forgetResetLinks(user.id);
            endSessions(({userId}) => userId === user.id);
            return noContent();
        },

        'POST passkey/options': (request) => {
            const {id, value} = newChallenge(null);
            return json({challenge_id: id, options: {
                challenge: value, rpId: new URL(request.url).hostname, userVerification: 'required',
                timeout: CHALLENGE_MS,
            }});
        },

        'POST passkey/authenticate': (request, body) => {
            requireSameOrigin(request);
            return throttled(() => {
                const credential = checkClientData(request, body, 'webauthn.get', null);
                const passkey = passkeys.find(({id}) => id === credential.id);
                const user = (passkey) ? userById(passkey.userId) : undefined;
                if (!passkey || !user || !verifySignature(request, credential, passkey)) {
                    throw new Refused(401, 'The passkey was not accepted');
                }
                passkey.lastUsed = new Date().toISOString();
                return signedInNow(user);
            });
        },

        'GET passkeys': (request) => {
            const {user} = session(request);
            return json(passkeys.filter(({userId}) => userId === user.id).map(passkeyJson));
        },

        'POST passkeys/options': (request, body) => {
            const {user} = session(request);
            checkPassword(user, body.current_password);
            const {id, value} = newChallenge(user.id);
            return json({challenge_id: id, options: {
                challenge: value,
                rp: {id: new URL(request.url).hostname, name: 'Sample API'},
                user: {id: base64url(String(user.guid)), name: user.username, displayName: user.username},
                pubKeyCredParams: [{type: 'public-key', alg: -7}, {type: 'public-key', alg: -257}],
                authenticatorSelection: {residentKey: 'required', userVerification: 'required'},
                excludeCredentials: passkeys.filter(({userId}) => userId === user.id)
                    .map((passkey) => ({type: 'public-key', id: passkey.id})),
                timeout: CHALLENGE_MS,
            }});
        },

        'POST passkeys': (request, body) => {
            const {user} = session(request);
            const {id, response} = checkClientData(request, body, 'webauthn.create', user.id);
            const name = String(body.name ?? '').trim();
            if (!name || !response.publicKey || passkeys.some((passkey) => passkey.id === id)) {
                throw new Refused(409, 'The passkey could not be added');
            }
            const passkey = {id, userId: user.id, name, created: new Date().toISOString(), lastUsed: null,
                publicKey: response.publicKey};
            passkeys.push(passkey);
            return json(passkeyJson(passkey), 201);
        },
    };

    const deletePasskey = (request: Request, id: string) => {
        const {user} = session(request);
        const index = passkeys.findIndex((passkey) => passkey.id === id && passkey.userId === user.id);
        if (index < 0) {
            throw new Refused(404, 'There is no such passkey');
        }
        passkeys.splice(index, 1);
        return noContent();
    };

    // ----- Records

    const problemWith = (table: Table, name: string, value: unknown, id?: number): string | undefined => {
        const column = table.columns[name];
        if (!column) {
            return 'Extra inputs are not permitted';
        }
        if (value === null || value === undefined || value === '') {
            return (column.required) ? 'Field required' : undefined;
        }
        const {type} = column;
        const right = (type === 'integer') ? Number.isInteger(value)
            : (type === 'date') ? /^\d{4}-\d{2}-\d{2}$/.test(String(value)) && !Number.isNaN(Date.parse(String(value)))
            : typeof value === type;
        if (!right) {
            return `Input should be a valid ${type}`;
        }
        if (column.max !== undefined && String(value).length > column.max) {
            return `Use at most ${column.max} characters`;
        }
        if (column.oneOf && !column.oneOf.includes(String(value))) {
            return `Input should be one of ${column.oneOf.join(', ')}`;
        }
        if (column.references && !tables[column.references].rows.some((row) => row.id === value)) {
            return `There is no ${tables[column.references].noun} ${value}`;
        }
        if (column.unique && table.rows.some((row) => row.id !== id
            && String(row[name]).toLowerCase() === String(value).toLowerCase())) {
            return `Another ${table.noun} has this already`;
        }
        return undefined;
    };

    const checkBody = (table: Table, body: Body, id?: number) => {
        const names = new Set([...Object.keys(table.columns), ...Object.keys(body)]);
        const problems = [...names].flatMap((name) => {
            const msg = problemWith(table, name, body[name], id);
            return (msg) ? [{loc: ['body', name], msg}] : [];
        });
        if (problems.length > 0) {
            throw new Refused(422, problems);
        }
    };

    const save = (table: Table, {password, ...fields}: Body, row: Row) => {
        if (table === tables.users && (password || !passwords.has(row.id))) {
            checkNewPassword(password, 'password');
            passwords.set(row.id, String(password));
            endSessions(({userId}) => userId === row.id);
        }
        Object.assign(row, fields, ('updated_at' in row) ? {updated_at: new Date().toISOString()} : {});
    };

    const remove = (route: string, table: Table, row: Row, me: Row) => {
        for (const [otherRoute, other] of Object.entries(tables)) {
            const column = Object.keys(other.columns).find((name) => other.columns[name].references === route);
            const count = (column) ? other.rows.filter((r) => r[column] === row.id).length : 0;
            if (count > 0) {
                throw new Refused(409, `The ${table.noun} has ${count} ${(count === 1) ? other.noun : otherRoute}`);
            }
        }
        if (row === me) {
            throw new Refused(409, 'You cannot delete your own account');
        }
        table.rows.splice(table.rows.indexOf(row), 1);
    };

    const records = (request: Request, [route, idText, child]: string[], body: Body, limit: number): Response => {
        const table = (Object.hasOwn(tables, route)) ? tables[route] : undefined;
        if (!table) {
            throw new Refused(404, 'Not Found');
        }
        const {method} = request;
        const operation = (method === 'GET') ? 'read' : (method === 'DELETE') ? 'delete' : 'write';
        const me = requireRole(request, table.access[operation]);
        if (idText === undefined) {
            if (method === 'POST') {
                checkBody(table, body);
                const row: Row = {id: Math.max(0, ...table.rows.map(({id}) => id)) + 1};
                if (table === tables.users) {
                    Object.assign(row, {guid: randomUUID(), last_login_date: null});
                } else if (route === 'books') {
                    Object.assign(row, {cover_url: null, updated_at: null});
                }
                save(table, body, row);
                table.rows.push(row);
                return json(row, 201);
            }
            return json(table.rows.slice(0, limit));
        }
        const row = table.rows.find(({id}) => String(id) === idText);
        if (!row) {
            throw new Refused(404, `There is no ${table.noun} ${idText}`);
        }
        if (child !== undefined) {
            const list = related[`${route}/${child}`];
            if (!list) {
                throw new Refused(404, 'Not Found');
            }
            return json(tables[list.table].rows.filter((r) => r[list.column] === row.id));
        }
        switch (method) {
            case 'GET':
                return json(row);
            case 'PUT':
                checkBody(table, body, row.id);
                save(table, body, row);
                return json(row);
            case 'DELETE':
                remove(route, table, row, me);
                return noContent();
            default:
                throw new Refused(405, 'Method Not Allowed');
        }
    };

    // ----- Every request

    const route = async (request: Request, cookies: string): Promise<Response> => {
        const url = new URL(request.url);
        const cover = /^\/images\/covers\/(\d+)\.svg$/.exec(url.pathname);
        if (cover) {
            const hue = Number(cover[1]) * 47 % 360;
            return new Response(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 180"><rect width="120" height="180" fill="hsl(${hue} 45% 38%)"/><path d="M14 0v180" stroke="hsl(${hue} 45% 28%)" stroke-width="6"/><path d="M36 50h60M36 66h44" stroke="#fff" stroke-width="6" stroke-linecap="round"/></svg>`,
                {headers: {'Content-Type': 'image/svg+xml'}});
        }
        const path = url.pathname.replace(/^\/api\/v1\//, '').split('/').map(decodeURIComponent);
        const body: Body = (request.method === 'POST' || request.method === 'PUT')
            ? await request.json().catch(() => ({})) : {};
        if (path[0] === 'auth') {
            if (request.method === 'DELETE' && path[1] === 'passkeys' && path[2]) {
                return deletePasskey(request, path[2]);
            }
            const endpoint = `${request.method} ${path.slice(1).join('/')}`;
            if (Object.hasOwn(auth, endpoint)) {
                return auth[endpoint](request, body, new RegExp(`(?:^|; )${COOKIE}=([^;]+)`).exec(cookies)?.[1]);
            }
            throw new Refused(404, 'Not Found');
        }
        if (path[0] === 'instance-metadata') {
            session(request);
            return json({app_version: 'sample', db_version: 'sample'});
        }
        return records(request, path, body, Number(url.searchParams.get('limit') ?? 100));
    };

    /** Answers a request. The cookies come separately, as the fetch standard hides them from a Request. */
    const handle = async (request: Request, cookies = ''): Promise<Response> => {
        try {
            return await route(request, cookies);
        } catch (error) {
            if (error instanceof Refused) {
                return json({detail: error.detail}, error.status, error.headers);
            }
            throw error;
        }
    };

    return {
        handle,
        /** For tests: every access token stops working now, as if its 15 minutes were up. */
        expireAccessTokens: () => accessTokens.clear(),
        /** For tests: the emails sent since the last call. */
        sentMail: () => outbox.splice(0),
    };
};
