import {createSlice, nanoid, type PayloadAction} from '@reduxjs/toolkit';

import type {RootState} from '../../app/rootReducer';
import {signedOut} from '../auth/authSlice';

export interface Toast {
    id: string;
    kind: 'success' | 'info' | 'warning' | 'danger';
    heading: string;
    body: string;
}

const slice = createSlice({
    name: 'toasts',
    initialState: [] as Toast[],
    reducers: {
        addToast: {
            prepare: (toast: Omit<Toast, 'id'>) => ({payload: {...toast, id: nanoid()}}),
            reducer: (state, {payload}: PayloadAction<Toast>) => { state.push(payload); },
        },
        removeToast: (state, {payload: id}: PayloadAction<string>) => state.filter((toast) => toast.id !== id),
    },
    // They may name records the next user may not see.
    extraReducers: (builder) => builder.addCase(signedOut, () => []),
});

export const {addToast, removeToast} = slice.actions;

export const selectToasts = (state: RootState) => state.toasts;

export default slice.reducer;
