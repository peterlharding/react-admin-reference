import {lazy, type ReactNode} from 'react';
import {matchPath} from 'react-router';

import type {RecordSpec} from '../records/spec';
import {allSpecs} from '../records/specs';
import {hasRole, type Role} from './access';

// ---------------------------------------------------------------------------
// Every page of the app, and the lowest role that may open it. Pages load when first opened, so the first load
// fetches only the code it shows. Tests check that every link and menu item leads to one of these paths.

interface AppRoute {
    path: string;
    role: Role;
    element: ReactNode;
}

const Home = lazy(() => import('../components/Home'));
const ReleaseNotes = lazy(() => import('../components/ReleaseNotes'));
const Account = lazy(() => import('../features/auth/Account'));
const ListRecords = lazy(() => import('../features/records/ListRecords'));
const ViewRecord = lazy(() => import('../features/records/ViewRecord'));
const EditRecord = lazy(() => import('../features/records/EditRecord').then((m) => ({default: m.EditRecord})));
const NewRecord = lazy(() => import('../features/records/EditRecord').then((m) => ({default: m.NewRecord})));

// A kind of record's pages. The key makes a new page for each kind, rather than one page carrying its state over
// from the last when the menu moves between them.
const recordRoutes = (spec: RecordSpec): AppRoute[] => {
    const {route, access} = spec;
    return [
        {path: `/${route}`, role: access.read, element: <ListRecords key={route} spec={spec}/>},
        {path: `/${route}/new`, role: access.write, element: <NewRecord key={route} spec={spec}/>},
        {path: `/${route}/:id`, role: access.read, element: <ViewRecord key={route} spec={spec}/>},
        {path: `/${route}/:id/edit`, role: access.write, element: <EditRecord key={route} spec={spec}/>},
    ];
};

export const appRoutes: AppRoute[] = [
    {path: '/', role: 'viewer', element: <Home/>},
    ...allSpecs.flatMap(recordRoutes),
    {path: '/account', role: 'viewer', element: <Account/>},
    {path: '/release-notes', role: 'viewer', element: <ReleaseNotes/>},
];

/** Whether a role may open the page at a path, e.g. '/books'; nobody may where there is no page. */
export const mayOpen = (role: Role | undefined, path: string): boolean =>
    hasRole(role, appRoutes.find((route) => matchPath(route.path, path))?.role ?? null);
