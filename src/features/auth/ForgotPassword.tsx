import {useState} from 'react';
import {useForm} from 'react-hook-form';
import {yupResolver} from '@hookform/resolvers/yup';
import * as yup from 'yup';

import Alert from 'react-bootstrap/Alert';
import Button from 'react-bootstrap/Button';
import Form from 'react-bootstrap/Form';

import {requestPasswordReset} from '../../services/session';
import {fieldProblems, signInErrorMessage} from '../../util/apiError';
import SignInCard from './SignInCard';

const schema = yup.object({
    email: yup.string().trim().required('Enter your email address').email('Enter an email address'),
});

/** Asks for a link by email to set a new password. `onBack` goes back to signing in. */
const ForgotPassword = ({onBack}: {onBack: () => void}) => {

    const [sentTo, setSentTo] = useState<string | undefined>();
    const [message, setMessage] = useState<string | undefined>();
    const {register, handleSubmit, setError, formState: {errors, isSubmitting}} = useForm({
        defaultValues: {email: ''}, resolver: yupResolver(schema),
    });

    const onSubmit = async ({email}: {email: string}) => {
        const failure = await requestPasswordReset(email);
        const problem = (failure) ? fieldProblems(failure).email : undefined;
        if (problem) {
            setError('email', {message: problem}, {shouldFocus: true});
        } else if (failure) {
            setMessage(signInErrorMessage(failure));
        } else {
            setSentTo(email);
        }
    };

    return (
        <SignInCard title='Forgotten password'>
            {(sentTo) ? (
                <>
                    <Alert variant='success' className='py-2'>
                        If <strong>{sentTo}</strong> is the address of an account here, an email is on its way with a
                        link to set a new password.
                    </Alert>
                    <p className='small text-body-secondary'>It can take a few minutes. Look in your spam folder too.</p>
                </>
            ) : (
                <Form noValidate onSubmit={handleSubmit(onSubmit)}>
                    {(message) && <Alert variant='danger' className='py-2'>{message}</Alert>}
                    <p className='text-body-secondary'>
                        Enter the email address of your account, and we will send you a link to set a new password.
                    </p>
                    <Form.Group className='mb-4' controlId='email'>
                        <Form.Label>Email address</Form.Label>
                        <Form.Control {...register('email')} type='email' autoComplete='email'
                                      isInvalid={Boolean(errors.email)}/>
                        <Form.Control.Feedback type='invalid'>{errors.email?.message}</Form.Control.Feedback>
                    </Form.Group>
                    <Button type='submit' className='w-100' disabled={isSubmitting}>Send the Link</Button>
                </Form>
            )}
            <Button variant='link' className='w-100 mt-2' onClick={onBack}>Back to sign in</Button>
        </SignInCard>
    );
};

export default ForgotPassword;
