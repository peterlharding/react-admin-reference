import type {ReactNode} from 'react';
import {Link} from 'react-router';

import {hasRole, type Role} from '../app/access';
import {useAppSelector} from '../app/store';
import {selectRole} from '../features/auth/authSlice';
import Page from './Page';

/** Shows a page only to a user whose role may open it. Anyone else is told why, and the page is never mounted, so it
 *  makes no requests the API would refuse. */
const RequireRole = ({role, children}: {role: Role, children: ReactNode}) => {
    const yours = useAppSelector(selectRole);
    return (hasRole(yours, role)) ? children : (
        <Page title='Not allowed'>
            <p>This page needs the {role} role{(yours) && `, and yours is ${yours}`}. Ask an admin if you need it.</p>
            <p><Link to='/'>Go to the home page</Link></p>
        </Page>
    );
};

export default RequireRole;
