import {configureStore, type Middleware} from '@reduxjs/toolkit';
import {setupListeners} from '@reduxjs/toolkit/query';
import {useDispatch, useSelector} from 'react-redux';

import {api} from '../services/api';
import {errorToasts} from './errorToasts';
import {rootReducer, type RootState} from './rootReducer';

// Forgets everything the API returned when the user signs out or changes, so nothing one user could see is left for
// the next. (The user changes without a sign-out when another tab signs in as someone else: the tabs share a cookie.)
const clearCacheWithUser: Middleware<object, RootState> = ({dispatch, getState}) => (next) => (action) => {
    const before = getState().auth.user?.guid;
    const result = next(action);
    if (before !== undefined && before !== getState().auth.user?.guid) {
        dispatch(api.util.resetApiState());
    }
    return result;
};

/** A store of its own, so that each test starts with no session and an empty cache. */
export const makeStore = () => configureStore({
    reducer: rootReducer,
    middleware: (getDefaultMiddleware) =>
        getDefaultMiddleware().concat(api.middleware, errorToasts, clearCacheWithUser),
});

type AppStore = ReturnType<typeof makeStore>;
export type AppDispatch = AppStore['dispatch'];

export const store = makeStore();

// For refetchOnReconnect and refetchOnFocus (services/api.ts).
setupListeners(store.dispatch);

export const useAppDispatch = useDispatch.withTypes<AppDispatch>();
export const useAppSelector = useSelector.withTypes<RootState>();
