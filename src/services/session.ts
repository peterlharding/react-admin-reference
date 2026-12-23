// The session, as PLH's standard token auth has it (docs/API_CONTRACT.md):
//   - each request carries the access token (15 minutes, in memory only) as `Authorization: Bearer`;
//   - the refresh token lives only in an HttpOnly cookie, so no script can read it. Every refresh replaces it, and
//     the API treats a replaced one sent again as stolen and ends the session;
//   - so every request that sends or sets the cookie goes through withCookieLock below, one at a time.

import {type BaseQueryFn, type FetchArgs, fetchBaseQuery, type FetchBaseQueryError} from '@reduxjs/toolkit/query/react';
import type {ThunkAction, UnknownAction} from '@reduxjs/toolkit';
import {Mutex} from 'async-mutex';

import type {RootState} from '../app/rootReducer';
import {apiRoot} from '../config';
import {restoring, type SessionPayload, signedIn, signedOut, unreachable} from '../features/auth/authSlice';
import {addToast} from '../features/toasts/toastsSlice';
import {apiErrorMessage} from '../util/apiError';
import {createPasskey, requestPasskey} from './passkeys';

type SessionThunk<Result> = ThunkAction<Promise<Result>, RootState, unknown, UnknownAction>;

/** Why the API refused, or could not be asked (status 'FETCH_ERROR'). The shape apiErrorMessage reads. */
export interface Failure {
    status: number | 'FETCH_ERROR';
    data?: unknown;
    error?: string;
    retryAfter?: string;
}

type Answer<T> = {data: T, failure?: undefined} | {data?: undefined, failure: Failure};

// ---------------------------------------------------------------------------

// The Web Locks API holds the lock across the browser's tabs, which share the cookie. It needs a secure context
// (HTTPS or localhost); elsewhere a lock within this tab is the best there is.
const tabMutex = new Mutex();
const withCookieLock = <T>(send: () => Promise<T>): Promise<T> =>
    (navigator.locks) ? navigator.locks.request('session-cookie', send) as Promise<T> : tabMutex.runExclusive(send);

// A request to the auth endpoints that the cookie goes with. X-Requested-With, which no cross-site form can send,
// shows the API it came from a script on this origin.
const post = async <T>(path: string, {body, token, cookie = true}: {body?: unknown, token?: string, cookie?: boolean} = {},
): Promise<Answer<T>> => {
    try {
        const response = await fetch(`${apiRoot}/auth${path}`, {
            method: 'POST',
            credentials: (cookie) ? 'same-origin' : 'omit',
            headers: {
                'X-Requested-With': 'XMLHttpRequest',
                ...((token) ? {Authorization: `Bearer ${token}`} : {}),
                ...((body !== undefined) ? {'Content-Type': 'application/json'} : {}),
            },
            body: (body !== undefined) ? JSON.stringify(body) : undefined,
        });
        const data = await response.json().catch(() => undefined);
        return (response.ok) ? {data} : {failure: {
            status: response.status, data, retryAfter: response.headers.get('Retry-After') ?? undefined,
        }};
    } catch (error) {
        return {failure: {status: 'FETCH_ERROR', error: String(error)}};
    }
};

// ----- Starting and ending a session

// Sends a request that answers with a new session, and starts it.
const startSession = (path: string, body: object, token?: string): SessionThunk<Failure | undefined> =>
    async (dispatch) => {
        const {data, failure} = await withCookieLock(() => post<SessionPayload>(path, {body, token}));
        if (data) {
            dispatch(signedIn(data));
        }
        return failure;
    };

/** Signs in with a password; gives the failure, or undefined when signed in. */
export const signIn = (username: string, password: string): SessionThunk<Failure | undefined> =>
    startSession('/authenticate', {username, password, refresh_cookie: true});

/**
 * Signs in with a passkey; gives the failure, or undefined when signed in or the user gave up. With `autofill` it
 * waits, until `signal` is aborted, for the user to pick a passkey from the username field's suggestions.
 */
export const signInWithPasskey = (signal: AbortSignal, autofill = false): SessionThunk<Failure | undefined> =>
    async (dispatch) => {
        const {data, failure} = await post<{challenge_id: string, options: PublicKeyCredentialRequestOptionsJSON}>(
            '/passkey/options');
        if (failure) {
            return failure;
        }
        const credential = await requestPasskey(data.options, signal, autofill);
        return (credential)
            ? dispatch(startSession('/passkey/authenticate',
                {challenge_id: data.challenge_id, credential, refresh_cookie: true}))
            : undefined;
    };

/**
 * Ends the session on the API, and here whatever the API says. Clearing the page alone would not do: the cookie would
 * sign the user back in on the next load, so they are told if the API could not be asked. `everywhere` ends the
 * user's sessions on every device too.
 */
export const signOut = (everywhere = false): SessionThunk<void> => async (dispatch, getState) => {
    const {token} = getState().auth;
    const {failure} = (everywhere)
        ? await dispatch(postSignedIn('/revoke-all'))
        : await withCookieLock(() => post('/logout', {token}));
    if (everywhere && failure) {
        dispatch(addToast({kind: 'danger', heading: 'Not signed out', body: apiErrorMessage(failure)}));
        return;
    }
    dispatch(signedOut((failure)
        ? 'The server could not be reached to end your session, so reloading this page may sign you back in. Sign in and out again to be sure.'
        : undefined));
};

// ----- Renewing it

/**
 * Exchanges the cookie for a new access token, unless another request has already replaced `stale`, the token that was
 * refused or is about to expire. Says whether there is a live token now. Only a 401 ends the session: anything else
 * is an outage, which must not sign the user out.
 */
export const refreshSession = (stale: string | undefined): SessionThunk<boolean> => (dispatch, getState) =>
    withCookieLock(async () => {
        if (getState().auth.token !== stale) {
            return getState().auth.token !== undefined;
        }
        const {data, failure} = await post<SessionPayload>('/refresh-token');
        if (data) {
            dispatch(signedIn(data));
            return true;
        }
        if (failure.status === 401) {
            dispatch(signedOut((stale) ? 'Your session has ended. Please sign in again.' : undefined));
        } else if (stale) {
            dispatch(addToast({
                kind: 'danger', heading: 'Your session could not be renewed', body: apiErrorMessage(failure),
            }));
        } else {
            dispatch(unreachable());
        }
        return false;
    });

/** Picks up the session the cookie holds, when the page loads or the user tries again after an outage. */
export const restoreSession = (): SessionThunk<void> => async (dispatch) => {
    dispatch(restoring());
    await dispatch(refreshSession(undefined));
};

// Sends a request as the signed-in user, renewing the session and retrying once if the token has expired.
const postSignedIn = <T>(path: string, body?: object): SessionThunk<Answer<T>> => async (dispatch, getState) => {
    const send = () => withCookieLock(() => post<T>(path, {body, token: getState().auth.token}));
    const {token} = getState().auth;
    const answer = await send();
    return (answer.failure?.status === 401 && await dispatch(refreshSession(token))) ? send() : answer;
};

// ----- The user's own sign-in details

/** Changes the user's password, which ends their other sessions; this one carries on with the new tokens. */
export const changePassword = (current: string, next: string): SessionThunk<Failure | undefined> =>
    async (dispatch) => {
        const {data, failure} = await dispatch(postSignedIn<SessionPayload>('/change-password',
            {current_password: current, new_password: next}));
        if (data) {
            dispatch(signedIn(data));
        }
        return failure;
    };

/**
 * Adds a passkey for this device. The password is asked for again, so that a session left unattended cannot be turned
 * into a way in for good. Gives the failure, or whether one was added: the user may give up at the browser's prompt.
 */
export const addPasskey = (name: string, password: string): SessionThunk<Answer<boolean>> => async (dispatch) => {
    const {data, failure} = await dispatch(postSignedIn<{
        challenge_id: string, options: PublicKeyCredentialCreationOptionsJSON,
    }>('/passkeys/options', {current_password: password}));
    if (failure) {
        return {failure};
    }
    const credential = await createPasskey(data.options);
    if (!credential) {
        return {data: false};
    }
    const added = await dispatch(postSignedIn('/passkeys', {challenge_id: data.challenge_id, name, credential}));
    return (added.failure) ? {failure: added.failure} : {data: true};
};

// ----- A forgotten password. None of these needs the cookie, so they go without it, and without the lock.

/** Asks for a link by email to set a new password. The answer is the same whether or not the address is known. */
export const requestPasswordReset = async (email: string): Promise<Failure | undefined> =>
    (await post('/password-reset', {body: {email}, cookie: false})).failure;

/** Whom a link from the email is for, if it still works. */
export const checkPasswordReset = (token: string) =>
    post<{username: string}>('/password-reset/check', {body: {token}, cookie: false});

/** Sets the new password, which ends every session of the user's. They then sign in with it. */
export const completePasswordReset = async (token: string, password: string): Promise<Failure | undefined> =>
    (await post('/password-reset/complete', {body: {token, new_password: password}, cookie: false})).failure;

// ----- The API's requests

/** A base query that sends the access token, and on a 401 renews the session and retries once. */
export const sessionBaseQuery = (): BaseQueryFn<string | FetchArgs, unknown, FetchBaseQueryError> => {
    const query = fetchBaseQuery({
        baseUrl: apiRoot,
        credentials: 'omit',            // the cookie is for the auth endpoints alone
        prepareHeaders: (headers, {getState}) => {
            const {token} = (getState() as RootState).auth;
            if (token) {
                headers.set('Authorization', `Bearer ${token}`);
            }
        },
    });
    return async (args, store, extra) => {
        const {token} = (store.getState() as RootState).auth;
        const result = await query(args, store, extra);
        return (result.error?.status === 401 && token && await store.dispatch(refreshSession(token)))
            ? query(args, store, extra)
            : result;
    };
};
