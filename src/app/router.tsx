import type {RouteObject} from 'react-router';

import Layout from '../components/Layout';
import NotFound from '../components/NotFound';
import PageError from '../components/PageError';
import RequireRole from '../components/RequireRole';
import {appRoutes} from './routes';

/** The table as React Router takes it. An error in a page shows in its place, with the top bar still there. */
export const routeObjects: RouteObject[] = [{
    element: <Layout/>,
    errorElement: <PageError/>,
    children: [{
        errorElement: <PageError/>,
        children: [
            ...appRoutes.map(({path, role, element}) => ({path, element: <RequireRole role={role}>{element}</RequireRole>})),
            {path: '*', element: <NotFound/>},
        ],
    }],
}];
