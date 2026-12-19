import {createSlice, type PayloadAction} from '@reduxjs/toolkit';

import {highestRole, type Role} from '../../app/access';
import type {RootState} from '../../app/rootReducer';

// ---------------------------------------------------------------------------
// The session: the access token, held in memory only, and the user it was issued to. Changed only by
// services/session.ts, as sign-in, every refresh and sign-out go through it.

/** The user, as the API gives it alongside a token. */
export interface CurrentUser {
    guid: string;
    username: string;
    email: string | null;
    first_name: string | null;
    last_name: string | null;
    roles: string[];
}

/** What sign-in, refresh and a password change return. The refresh token itself is in the HttpOnly cookie. */
export interface SessionPayload {
    token: string;
    refresh_interval: number;       // the access token's lifetime, in seconds
    user: CurrentUser;
}

/**
 *   restoring    asking the API whether the refresh cookie is still signed in, as the page loads
 *   unreachable  the API could not say: an outage, which is not a sign-out
 */
type Status = 'restoring' | 'unreachable' | 'signedOut' | 'signedIn';

interface AuthState {
    status: Status;
    token: string | undefined;
    refreshInterval: number;
    user: CurrentUser | undefined;
    notice: string | undefined;     // for the sign-in page: why the user is there, when they did not ask to be
}

const initialState: AuthState = {
    status: 'restoring', token: undefined, refreshInterval: 0, user: undefined, notice: undefined,
};

const slice = createSlice({
    name: 'auth',
    initialState,
    reducers: {
        restoring: () => initialState,
        unreachable: () => ({...initialState, status: 'unreachable' as const}),
        signedIn: (_state, {payload}: PayloadAction<SessionPayload>) => ({
            status: 'signedIn' as const,
            token: payload.token,
            refreshInterval: payload.refresh_interval,
            user: payload.user,
            notice: undefined,
        }),
        signedOut: (_state, {payload: notice}: PayloadAction<string | undefined>) =>
            ({...initialState, status: 'signedOut' as const, notice}),
    },
});

export const {restoring, unreachable, signedIn, signedOut} = slice.actions;

export const selectAuth = (state: RootState) => state.auth;
export const selectCurrentUser = (state: RootState) => state.auth.user;
export const selectRole = (state: RootState): Role | undefined => highestRole(state.auth.user?.roles ?? []);

/** The user's name as the app shows it: their full name, or else their username. */
export const displayName = (user: CurrentUser | undefined): string =>
    [user?.first_name, user?.last_name].filter(Boolean).join(' ') || user?.username || '';

export default slice.reducer;
