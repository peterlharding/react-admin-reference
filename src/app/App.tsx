import {type ComponentProps, useEffect, useState} from 'react';
import {RouterProvider} from 'react-router/dom';

import Alert from 'react-bootstrap/Alert';
import Button from 'react-bootstrap/Button';
import Container from 'react-bootstrap/Container';

import Loading from '../components/Loading';
import {selectAuth} from '../features/auth/authSlice';
import ForgotPassword from '../features/auth/ForgotPassword';
import ResetPassword from '../features/auth/ResetPassword';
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

type Router = ComponentProps<typeof RouterProvider>['router'];

// Asking for a link by email to set a forgotten password, or using one: shown whether or not anyone is signed in.
type Recovery = {step: 'ask'} | {step: 'reset', token: string} | undefined;

// The link in the email opens /reset-password, with its token after #, which no server sees.
const linkFrom = ({state: {location}}: Router): Recovery => (location.pathname === '/reset-password')
    ? {step: 'reset', token: new URLSearchParams(location.hash.slice(1)).get('token') ?? ''}
    : undefined;

/** The app for a signed-in user, or the sign-in page. */
const App = ({router}: {router: Router}) => {

    const dispatch = useAppDispatch();
    const {status} = useAppSelector(selectAuth);
    const [recovery, setRecovery] = useState<Recovery>(() => linkFrom(router));

    useRenewal();

    useEffect(() => {
        dispatch(restoreSession());
    }, [dispatch]);

    // The token is out of the address bar and the history as soon as it has been read.
    useEffect(() => {
        if (router.state.location.hash) {
            router.navigate(router.state.location.pathname, {replace: true}).catch(console.error);
        }
    }, [router]);

    // Whoever is signed in here may not be who the link was for, so the session is looked for again.
    const recovered = () => {
        setRecovery(undefined);
        router.navigate('/', {replace: true}).catch(console.error);
        dispatch(restoreSession());
    };

    if (recovery?.step === 'reset') {
        return <ResetPassword token={recovery.token} onDone={recovered} onAskAgain={() => setRecovery({step: 'ask'})}/>;
    }
    if (recovery?.step === 'ask') {
        return <ForgotPassword onBack={recovered}/>;
    }

    switch (status) {
        case 'signedIn':
            return <RouterProvider router={router}/>;
        case 'signedOut':
            return <SignInForm onForgotten={() => setRecovery({step: 'ask'})}/>;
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
