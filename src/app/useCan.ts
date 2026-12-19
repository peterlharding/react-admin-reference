import {selectRole} from '../features/auth/authSlice';
import {type Access, hasRole} from './access';
import {useAppSelector} from './store';

/** What the signed-in user may do with a kind of record, from its spec's `access`. */
export const useCan = (access: Access) => {
    const role = useAppSelector(selectRole);
    return {write: hasRole(role, access.write), delete: hasRole(role, access.delete)};
};
