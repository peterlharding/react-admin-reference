import {type ComponentProps, useEffect} from 'react';
import {RouterProvider} from 'react-router/dom';

import Alert from 'react-bootstrap/Alert';
import Button from 'react-bootstrap/Button';
import Container from 'react-bootstrap/Container';

import Loading from '../components/Loading';
import {selectAuth} from '../features/auth/authSlice';
import SignInForm from '../features/auth/SignInForm';
import {refreshSession, restoreSession} from '../services/session';
import {useAppDispatch, useAppSelector} from './store';

// Renews the access token a minute before it expires (or half way, if it lives less than two), so that requests do
// not have to fail first. Those sent after the computer has been asleep still do, and are retried.
const useRenewal = () => {
    const dispatch = useAppDispatch();
    const {token, refreshInterval} = useAppSelector(selectAuth);
    useEffect(() => {
        if (!token) {
            return undefined;
        }
        const seconds = Math.max(refreshInterval - 60, refreshInterval / 2);
        const timer = setTimeout(() => dispatch(refreshSession(token)), seconds * 1000);
        return () => clearTimeout(timer);
    }, [dispatch, token, refreshInterval]);
};

/** The app for a signed-in user, or the sign-in page. */
const App = ({router}: {router: ComponentProps<typeof RouterProvider>['router']}) => {

    const dispatch = useAppDispatch();
    const {status} = useAppSelector(selectAuth);

    useRenewal();

    useEffect(() => {
        dispatch(restoreSession());
    }, [dispatch]);

    switch (status) {
        case 'signedIn':
            return <RouterProvider router={router}/>;
        case 'signedOut':
            return <SignInForm/>;
        case 'unreachable':
            return (
                <Container as='main' className='page py-5'>
                    <Alert variant='warning'>
                        <p>The server could not be reached, so it is not known whether you are signed in.</p>
                        <Button variant='warning' onClick={() => dispatch(restoreSession())}>Try Again</Button>
                    </Alert>
                </Container>
            );
        case 'restoring':
            // Not the sign-in page yet: it would flash before a reload with a live session signs straight back in.
            return <Loading what='your session'/>;
    }
};

export default App;
