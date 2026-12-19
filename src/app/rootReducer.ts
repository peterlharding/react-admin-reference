import {combineReducers} from '@reduxjs/toolkit';

import authReducer from '../features/auth/authSlice';
import toastsReducer from '../features/toasts/toastsSlice';
import {api} from '../services/api';

// The store's state: the session, the toasts, and the API's cache, which pages read through the generated hooks; do
// not copy query results into a slice. Kept apart from the store so that RootState derives from the reducers alone:
// the slices import it for their selectors, and deriving it from the store would make its type depend on itself.
export const rootReducer = combineReducers({
    auth: authReducer,
    toasts: toastsReducer,
    [api.reducerPath]: api.reducer,
});

export type RootState = ReturnType<typeof rootReducer>;
