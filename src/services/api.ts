import {createApi} from '@reduxjs/toolkit/query/react';

import {sessionBaseQuery} from './session';

// ---------------------------------------------------------------------------
// The API (docs/API_CONTRACT.md). The record pages share the generic endpoints below, keyed by the records' route,
// e.g. 'books', as each kind of record is served the same way. An endpoint of its own is added here as well; its
// failures show as a toast unless its page reports them (app/errorToasts.ts).

/** A record as the API returns it: every one has a numeric id. */
export interface ApiRecord {
    id: number;
    [field: string]: unknown;
}

/** The versions the app runs against. */
interface InstanceMetadata {
    app_version: string;
    db_version: string;
}

export interface Passkey {
    id: string;
    name: string;
    created: string;
    last_used: string | null;
}

// Cached per route: a write to a route refreshes every list and record of it.
const routeTag = (route: string) => ({type: 'Record' as const, id: route});

export const api = createApi({
    reducerPath: 'api',
    baseQuery: sessionBaseQuery(),
    refetchOnReconnect: true,
    tagTypes: ['Record', 'Passkey'],
    endpoints: (builder) => ({

        getInstanceMetadata: builder.query<InstanceMetadata, void>({
            query: () => '/instance-metadata',
        }),

        // ----- Records

        listRecords: builder.query<ApiRecord[], {route: string, limit: number}>({
            query: ({route, limit}) => ({url: `/${route}`, params: {limit}}),
            providesTags: (_result, _error, {route}) => [routeTag(route)],
        }),

        getRecord: builder.query<ApiRecord, {route: string, id: number | string}>({
            query: ({route, id}) => `/${route}/${encodeURIComponent(id)}`,
            providesTags: (_result, _error, {route}) => [routeTag(route)],
        }),

        // A record's own list of another kind, e.g. /authors/7/books, cached with that kind's route.
        listRelated: builder.query<ApiRecord[], {path: string, route: string}>({
            query: ({path}) => path,
            providesTags: (_result, _error, {route}) => [routeTag(route)],
        }),

        insertRecord: builder.mutation<ApiRecord, {route: string, body: Record<string, unknown>}>({
            query: ({route, body}) => ({url: `/${route}`, method: 'POST', body}),
            invalidatesTags: (_result, error, {route}) => (error) ? [] : [routeTag(route)],
        }),

        updateRecord: builder.mutation<ApiRecord, {route: string, id: number, body: Record<string, unknown>}>({
            query: ({route, id, body}) => ({url: `/${route}/${id}`, method: 'PUT', body}),
            invalidatesTags: (_result, error, {route}) => (error) ? [] : [routeTag(route)],
        }),

        deleteRecord: builder.mutation<void, {route: string, id: number}>({
            query: ({route, id}) => ({url: `/${route}/${id}`, method: 'DELETE'}),
            invalidatesTags: (_result, error, {route}) => (error) ? [] : [routeTag(route)],
        }),

        // ----- The user's own passkeys; services/session.ts adds one

        listPasskeys: builder.query<Passkey[], void>({
            query: () => '/auth/passkeys',
            providesTags: ['Passkey'],
        }),

        deletePasskey: builder.mutation<void, string>({
            query: (id) => ({url: `/auth/passkeys/${encodeURIComponent(id)}`, method: 'DELETE'}),
            invalidatesTags: ['Passkey'],
        }),
    }),
});

export const {
    useGetInstanceMetadataQuery,
    useListRecordsQuery,
    useGetRecordQuery,
    useListRelatedQuery,
    useInsertRecordMutation,
    useUpdateRecordMutation,
    useDeleteRecordMutation,
    useListPasskeysQuery,
    useDeletePasskeyMutation,
} = api;
