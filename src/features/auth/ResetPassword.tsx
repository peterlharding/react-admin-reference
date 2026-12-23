import {useEffect, useState} from 'react';
import {useForm} from 'react-hook-form';
import {yupResolver} from '@hookform/resolvers/yup';
import * as yup from 'yup';

import Alert from 'react-bootstrap/Alert';
import Button from 'react-bootstrap/Button';
import Form from 'react-bootstrap/Form';

import Loading from '../../components/Loading';
import {passwordHint, passwordSchema} from '../../records/form';
import {checkPasswordReset, completePasswordReset} from '../../services/session';
import {fieldProblems, signInErrorMessage} from '../../util/apiError';
import SignInCard from './SignInCard';

const schema = yup.object(passwordSchema(true));

type State =
    | {step: 'checking'}
    | {step: 'refused', message: string}
    | {step: 'ready', username: string}
    | {step: 'done'};

/**
 * Sets a new password from the link in the email, whose token the app took from the address. `onDone` goes on to
 * signing in, and `onAskAgain` to asking for a new link.
 */
const ResetPassword = ({token, onDone, onAskAgain}: {token: string, onDone: () => void, onAskAgain: () => void}) => {

    const [state, setState] = useState<State>({step: 'checking'});
    const {register, handleSubmit, setError, formState: {errors, isSubmitting}} = useForm({
        defaultValues: {password: '', confirm: ''}, resolver: yupResolver(schema),
    });

    useEffect(() => {
        let current = true;
        const check = async () => {
            const {data, failure} = (token) ? await checkPasswordReset(token) : {failure: undefined, data: undefined};
            if (current) {
                setState((data) ? {step: 'ready', username: data.username} : {
                    step: 'refused',
                    message: (failure) ? signInErrorMessage(failure) : 'This page needs the whole link from the email.',
                });
            }
        };
        check().catch(console.error);
        return () => { current = false; };
    }, [token]);

    const onSubmit = async ({password}: {password?: string}) => {
        const failure = await completePasswordReset(token, password ?? '');
        const problem = (failure) ? fieldProblems(failure).new_password : undefined;
        if (problem) {
            setError('password', {message: problem}, {shouldFocus: true});
        } else if (failure) {
            setState({step: 'refused', message: signInErrorMessage(failure)});
        } else {
            setState({step: 'done'});
        }
    };

    const row = (name: 'password' | 'confirm', label: string, hint?: string) => (
        <Form.Group className='mb-3' controlId={`reset-${name}`}>
            <Form.Label>{label}</Form.Label>
            <Form.Control type='password' autoComplete='new-password'
                          {...register(name)} isInvalid={Boolean(errors[name])}/>
            <Form.Control.Feedback type='invalid'>{errors[name]?.message}</Form.Control.Feedback>
            {(hint) && <Form.Text>{hint}</Form.Text>}
        </Form.Group>
    );

    return (
        <SignInCard title='Set a new password'>
            {(state.step === 'checking') && <Loading what='the link'/>}
            {(state.step === 'refused') && (
                <>
                    <Alert variant='danger' className='py-2'>{state.message}</Alert>
                    <Button className='w-100' onClick={onAskAgain}>Ask for a New Link</Button>
                </>
            )}
            {(state.step === 'ready') && (
                <Form noValidate onSubmit={handleSubmit(onSubmit)}>
                    <p>For <strong>{state.username}</strong>. Setting it signs you out everywhere.</p>
                    {/* For password managers, which save the new password under this name. */}
                    <input type='text' name='username' value={state.username} autoComplete='username' readOnly hidden/>
                    {row('password', 'New password', passwordHint)}
                    {row('confirm', 'New password again')}
                    <Button type='submit' className='w-100 mt-2' disabled={isSubmitting}>Set Password</Button>
                </Form>
            )}
            {(state.step === 'done') && (
                <>
                    <Alert variant='success' className='py-2'>Your new password is set. Sign in with it.</Alert>
                    <Button className='w-100' onClick={onDone}>Sign In</Button>
                </>
            )}
        </SignInCard>
    );
};

export default ResetPassword;
