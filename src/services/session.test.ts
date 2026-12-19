import {samplePassword} from '../../mock/data.ts';
import {makeStore} from '../app/store';
import {json, pathOf, startApi} from '../test/helpers';
import {api as appApi} from './api';
import {changePassword, refreshSession, restoreSession, signIn, signOut} from './session';

const {listRecords} = appApi.endpoints;

const signedInStore = async () => {
    const store = makeStore();
    await store.dispatch(signIn('editor', samplePassword));
    return store;
};

const list = (store: ReturnType<typeof makeStore>, route = 'books') =>
    store.dispatch(listRecords.initiate({route, limit: 10}, {forceRefetch: true}));

const toast = (store: ReturnType<typeof makeStore>) => store.getState().toasts.at(-1)?.heading;

describe('the session', () => {
    test('signs in with the refresh token as a cookie, and sends only the access token with requests', async () => {
        const {requestsTo} = startApi();
        const store = await signedInStore();

        expect(await requestsTo('/auth/authenticate')[0].json())
            .toEqual({username: 'editor', password: samplePassword, refresh_cookie: true});

        await list(store);
        const [request] = requestsTo('/books');
        expect(request.headers.get('Authorization')).toBe(`Bearer ${store.getState().auth.token}`);
        expect(request.credentials).toBe('omit');
    });

    test('an expired access token is renewed once, however many requests it fails, and they are retried', async () => {
        const {requestsTo, expireAccessTokens} = startApi();
        const store = await signedInStore();
        expireAccessTokens();

        const [books, authors] = await Promise.all([list(store), list(store, 'authors')]);

        expect(books.data).toHaveLength(8);
        expect(authors.data).toHaveLength(4);
        const refreshes = requestsTo('/auth/refresh-token');
        expect(refreshes).toHaveLength(1);
        expect(refreshes[0].headers.get('X-Requested-With')).toBe('XMLHttpRequest');
        expect(refreshes[0].headers.get('Authorization')).toBeNull();
    });

    test('a refused renewal ends the session and forgets what was loaded', async () => {
        const {intercept, expireAccessTokens} = startApi();
        const store = await signedInStore();
        await list(store);
        expireAccessTokens();
        intercept((r) => (pathOf(r) === '/auth/refresh-token') ? json({detail: 'Refresh token has expired'}, 401) : undefined);

        await list(store, 'authors');

        expect(store.getState().auth).toMatchObject({status: 'signedOut', notice: 'Your session has ended. Please sign in again.'});
        expect(listRecords.select({route: 'books', limit: 10})(store.getState()).data).toBeUndefined();
    });

    test.each([
        ['an API error', () => json({detail: 'Database unavailable'}, 503)],
        ['a network failure', () => Promise.reject(new TypeError('Failed to fetch'))],
    ])('%s during a renewal keeps the session, and says so', async (_what, answer) => {
        const {intercept, expireAccessTokens} = startApi();
        const store = await signedInStore();
        expireAccessTokens();
        intercept((r) => (pathOf(r) === '/auth/refresh-token') ? answer() : undefined);

        await list(store);

        expect(store.getState().auth.status).toBe('signedIn');
        expect(toast(store)).toBe('Your session could not be renewed');
    });

    test('a renewal waits for one under way, and uses its token rather than spending the cookie again', async () => {
        const {requestsTo} = startApi();
        const store = await signedInStore();
        const {token} = store.getState().auth;

        expect(await Promise.all([store.dispatch(refreshSession(token)), store.dispatch(refreshSession(token))]))
            .toEqual([true, true]);
        expect(requestsTo('/auth/refresh-token')).toHaveLength(1);
    });

    test('a 403 is never renewed or retried', async () => {
        const {requestsTo} = startApi();
        const store = await signedInStore();

        expect((await list(store, 'users')).error).toMatchObject({status: 403});

        expect(requestsTo('/users')).toHaveLength(1);
        expect(requestsTo('/auth/refresh-token')).toHaveLength(0);
    });

    test('signing out ends the session on the API, even with an expired token, so a reload stays signed out', async () => {
        const {expireAccessTokens} = startApi();
        const store = await signedInStore();
        expireAccessTokens();

        await store.dispatch(signOut());
        expect(store.getState().auth).toMatchObject({status: 'signedOut', notice: undefined});

        const reloaded = makeStore();
        await reloaded.dispatch(restoreSession());
        expect(reloaded.getState().auth.status).toBe('signedOut');
    });

    test('signing out when the API cannot be reached warns that the session may live on', async () => {
        const {intercept} = startApi();
        const store = await signedInStore();
        intercept(() => Promise.reject(new TypeError('Failed to fetch')));

        await store.dispatch(signOut());

        expect(store.getState().auth.status).toBe('signedOut');
        expect(store.getState().auth.notice).toMatch(/could not be reached/);
    });

    test('a new password keeps this session and ends the others', async () => {
        const {expireAccessTokens} = startApi();
        const store = await signedInStore();
        const before = store.getState().auth.token;

        expect(await store.dispatch(changePassword('wrong', 'a brand new password'))).toMatchObject({status: 403});
        expireAccessTokens();       // and it renews an expired token like any other request
        expect(await store.dispatch(changePassword(samplePassword, 'a brand new password'))).toBeUndefined();

        expect(store.getState().auth.token).not.toBe(before);
        expect((await list(store)).data).toHaveLength(8);
        expect(await makeStore().dispatch(signIn('editor', samplePassword))).toMatchObject({status: 401});
    });

    test('a failure nothing else reports shows as a toast', async () => {
        const {intercept} = startApi();
        const store = await signedInStore();
        const unreported = appApi.injectEndpoints({endpoints: (builder) => ({
            unreported: builder.query<unknown, void>({query: () => '/unreported'}),
        })});
        intercept((r) => (pathOf(r) === '/unreported') ? json({detail: 'Broken'}, 500) : undefined);

        await store.dispatch(unreported.endpoints.unreported.initiate());

        expect(store.getState().toasts.at(-1)).toMatchObject({heading: 'The request failed', body: 'Broken'});
    });
});
