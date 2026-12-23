import {render} from '@testing-library/react';
import {Provider} from 'react-redux';
import {createMemoryRouter} from 'react-router';

import {createMockApi} from '../../mock/api.ts';
import {samplePassword} from '../../mock/data.ts';
import App from '../app/App';
import {routeObjects} from '../app/router';
import {makeStore} from '../app/store';
import {signIn} from '../services/session';

// ---------------------------------------------------------------------------
// Tests run the app against the sample API (mock/), as it runs in development, with this standing in for the browser:
// it sends the requests and keeps the cookies.

export const json = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
    new Response(JSON.stringify(body), {status, headers: {'Content-Type': 'application/json', ...headers}});

/** The path of a request under the API's root, e.g. '/books/1'. */
export const pathOf = (request: Request) => new URL(request.url).pathname.replace('/api/v1', '');

type Responder = (request: Request) => Response | Promise<Response> | undefined;

/** A sample API of the test's own. `intercept` answers the requests it wants to in its place; `requests` has all. */
export const startApi = () => {
    const api = createMockApi();
    const requests: Request[] = [];
    const state = {cookies: '', intercept: (() => undefined) as Responder};
    vi.stubGlobal('fetch', async (input: RequestInfo | URL, init?: RequestInit) => {
        const request = new Request(input, init);
        requests.push(request.clone());
        const intercepted = await state.intercept(request);
        if (intercepted) {
            return intercepted;
        }
        const response = await api.handle(request, (request.credentials === 'omit') ? '' : state.cookies);
        const cookie = response.headers.get('Set-Cookie');
        if (cookie) {
            state.cookies = (cookie.includes('Max-Age=0')) ? '' : cookie.split(';')[0];
        }
        return response;
    });
    return {
        requests,
        expireAccessTokens: api.expireAccessTokens,
        sentMail: api.sentMail,
        intercept: (responder: Responder) => { state.intercept = responder; },
        requestsTo: (path: string) => requests.filter((request) => pathOf(request) === path),
    };
};

/** The app at an address, with a store of its own. */
export const renderApp = (path = '/') => {
    const store = makeStore();
    const router = createMemoryRouter(routeObjects, {initialEntries: [path]});
    render(<Provider store={store}><App router={router}/></Provider>);
    return {store, router};
};

/** Signs in to the sample API as one of its users, as an earlier visit would have: the app finds the session. */
export const signedInAs = async (username: 'admin' | 'manager' | 'editor' | 'viewer') => {
    const failure = await makeStore().dispatch(signIn(username, samplePassword));
    expect(failure).toBeUndefined();
};
