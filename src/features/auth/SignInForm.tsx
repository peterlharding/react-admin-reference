import {useEffect, useState} from 'react';
import {useForm} from 'react-hook-form';
import {yupResolver} from '@hookform/resolvers/yup';
import * as yup from 'yup';

import Alert from 'react-bootstrap/Alert';
import Button from 'react-bootstrap/Button';
import Card from 'react-bootstrap/Card';
import Container from 'react-bootstrap/Container';
import Form from 'react-bootstrap/Form';

import {useAppDispatch, useAppSelector} from '../../app/store';
import {appName} from '../../identity';
import {passkeyAutofillSupported, passkeysSupported} from '../../services/passkeys';
import {type Failure, signIn, signInWithPasskey} from '../../services/session';
import {signInErrorMessage} from '../../util/apiError';
import {appVersion} from '../../version';
import {selectAuth} from './authSlice';

const schema = yup.object({
    username: yup.string().trim().required('Enter your username'),
    password: yup.string().required('Enter your password'),
});

/** The sign-in page, shown in place of any page while there is no session; the address is kept for after. */
const SignInForm = () => {

    const dispatch = useAppDispatch();
    const {notice} = useAppSelector(selectAuth);
    const [message, setMessage] = useState<string | undefined>();
    const [askingForPasskey, setAskingForPasskey] = useState(false);

    const {register, handleSubmit, formState: {errors, isSubmitting}} = useForm({
        defaultValues: {username: '', password: ''},
        resolver: yupResolver(schema),
    });

    const show = (failure: Failure | undefined) => setMessage((failure) ? signInErrorMessage(failure) : undefined);

    // Offers the user's passkeys among the username field's suggestions, waiting until one is picked. The browser
    // takes one request at a time, so it stops while the button's is open, and starts again if that comes to nothing.
    useEffect(() => {
        if (askingForPasskey) {
            return undefined;
        }
        const waiting = new AbortController();
        passkeyAutofillSupported().then(async (supported) => {
            if (supported && !waiting.signal.aborted) {
                const failure = await dispatch(signInWithPasskey(waiting.signal, true));
                // Only what the user did is answered: not being able to offer passkeys is no news to them.
                if (failure?.status === 401) {
                    show(failure);
                }
            }
        }).catch(console.error);
        return () => waiting.abort();
    }, [askingForPasskey, dispatch]);

    const onPasskey = async () => {
        setAskingForPasskey(true);
        try {
            show(await dispatch(signInWithPasskey(new AbortController().signal)));
        } catch (error) {
            setMessage(`The passkey could not be used: ${(error as Error).message}`);
        }
        setAskingForPasskey(false);
    };

    return (
        <Container as='main' className='sign-in'>
            <title>{`Sign in - ${appName}`}</title>
            <Card className='mx-auto shadow-sm'>
                <Card.Body className='p-4'>
                    <h1 className='h3 mb-4'>{appName}</h1>

                    {(notice && !message) && <Alert variant='info' className='py-2'>{notice}</Alert>}
                    {(message) && <Alert variant='danger' className='py-2'>{message}</Alert>}

                    <Form noValidate onSubmit={handleSubmit(async ({username, password}) =>
                        show(await dispatch(signIn(username, password))))}>
                        <Form.Group className='mb-3' controlId='username'>
                            <Form.Label>Username</Form.Label>
                            <Form.Control {...register('username')} autoComplete='username webauthn' autoCapitalize='none'
                                          spellCheck={false} isInvalid={Boolean(errors.username)}/>
                            <Form.Control.Feedback type='invalid'>{errors.username?.message}</Form.Control.Feedback>
                        </Form.Group>
                        <Form.Group className='mb-4' controlId='password'>
                            <Form.Label>Password</Form.Label>
                            <Form.Control {...register('password')} type='password' autoComplete='current-password'
                                          isInvalid={Boolean(errors.password)}/>
                            <Form.Control.Feedback type='invalid'>{errors.password?.message}</Form.Control.Feedback>
                        </Form.Group>
                        <Button type='submit' className='w-100' disabled={isSubmitting || askingForPasskey}>Sign In</Button>
                    </Form>

                    {(passkeysSupported()) && (
                        <Button variant='outline-primary' className='w-100 mt-2' onClick={onPasskey}
                                disabled={isSubmitting || askingForPasskey}>
                            Sign In with a Passkey
                        </Button>
                    )}
                </Card.Body>
                <Card.Footer className='px-4 small text-body-secondary'>{appVersion}</Card.Footer>
            </Card>
        </Container>
    );
};

export default SignInForm;
