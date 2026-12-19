import {isRejectedWithValue, type Middleware} from '@reduxjs/toolkit';

import {addToast} from '../features/toasts/toastsSlice';
import {apiErrorMessage} from '../util/apiError';

// Endpoints whose failures are shown where they happen: the page, the form or the confirmation says why.
const reportedByUi = ['listRecords', 'getRecord', 'listRelated', 'insertRecord', 'updateRecord', 'deleteRecord',
    'getInstanceMetadata', 'listPasskeys', 'deletePasskey'];

/** Shows a toast for a failed request that nothing else reports, so that no endpoint fails silently. */
export const errorToasts: Middleware = ({dispatch}) => (next) => (action) => {
    if (isRejectedWithValue(action)) {
        const {status} = (action.payload ?? {}) as {status?: number | string};
        const {endpointName = ''} = (action.meta.arg ?? {}) as {endpointName?: string};
        // A 401 here means the session could not be renewed, which services/session.ts has already said.
        if (status !== 401 && !reportedByUi.includes(endpointName)) {
            dispatch(addToast({
                kind: 'danger',
                heading: (status === 403) ? 'Not allowed' : 'The request failed',
                body: apiErrorMessage(action.payload),
            }));
        }
    }
    return next(action);
};
