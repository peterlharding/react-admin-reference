import {useForm} from 'react-hook-form';
import {yupResolver} from '@hookform/resolvers/yup';
import * as yup from 'yup';

import Alert from 'react-bootstrap/Alert';
import Button from 'react-bootstrap/Button';
import Form from 'react-bootstrap/Form';
import ListGroup from 'react-bootstrap/ListGroup';

import {useAppDispatch, useAppSelector} from '../../app/store';
import Page from '../../components/Page';
import {passwordHint, passwordSchema} from '../../records/form';
import {choiceLabel} from '../../records/spec';
import {api, useDeletePasskeyMutation, useListPasskeysQuery} from '../../services/api';
import {passkeysSupported} from '../../services/passkeys';
import {addPasskey, changePassword, type Failure, signOut} from '../../services/session';
import {apiErrorMessage, fieldProblems} from '../../util/apiError';
import {formatDate} from '../../util/format';
import {addToast} from '../toasts/toastsSlice';
import {displayName, selectCurrentUser, selectRole} from './authSlice';

// What a refusal says of the form: a 403 is a wrong current password.
const refusal = (failure: Failure, name: string) => (failure.status === 403)
    ? {current: 'That is not your current password'}
    : {[name]: Object.values(fieldProblems(failure))[0] ?? `${apiErrorMessage(failure)}.`};

// ---------------------------------------------------------------------------

const passwordForm = yup.object({
    current: yup.string().required('Enter your current password'),
    ...passwordSchema(true),
});

const ChangePassword = () => {

    const dispatch = useAppDispatch();
    const {register, handleSubmit, reset, setError, formState: {errors, isSubmitting}} = useForm({
        defaultValues: {current: '', password: '', confirm: ''}, resolver: yupResolver(passwordForm),
    });

    const onSubmit = async ({current, password}: {current: string, password?: string}) => {
        const failure = await dispatch(changePassword(current, password ?? ''));
        if (failure) {
            for (const [name, message] of Object.entries(refusal(failure, 'password'))) {
                setError(name as 'current' | 'password', {message}, {shouldFocus: true});
            }
            return;
        }
        reset();
        dispatch(addToast({kind: 'success', heading: 'Password changed', body: 'You have been signed out everywhere else.'}));
    };

    const row = (name: 'current' | 'password' | 'confirm', label: string, hint?: string) => (
        <Form.Group className='mb-3' controlId={`password-${name}`}>
            <Form.Label>{label}</Form.Label>
            <Form.Control type='password' autoComplete={(name === 'current') ? 'current-password' : 'new-password'}
                          {...register(name)} isInvalid={Boolean(errors[name])}/>
            <Form.Control.Feedback type='invalid'>{errors[name]?.message}</Form.Control.Feedback>
            {(hint) && <Form.Text>{hint}</Form.Text>}
        </Form.Group>
    );

    return (
        <section className='account-section'>
            <h2 className='h4'>Password</h2>
            <Form noValidate onSubmit={handleSubmit(onSubmit)}>
                {row('current', 'Current password')}
                {row('password', 'New password', passwordHint)}
                {row('confirm', 'New password again')}
                <Button type='submit' disabled={isSubmitting}>Change Password</Button>
            </Form>
        </section>
    );
};

// ---------------------------------------------------------------------------

const passkeyForm = yup.object({
    name: yup.string().trim().required('Give the passkey a name').max(60, 'Use at most 60 characters'),
    current: yup.string().required('Enter your current password'),
});

const AddPasskey = () => {

    const dispatch = useAppDispatch();
    const {register, handleSubmit, reset, setError, formState: {errors, isSubmitting}} = useForm({
        defaultValues: {name: '', current: ''}, resolver: yupResolver(passkeyForm),
    });

    const onSubmit = async ({name, current}: {name: string, current: string}) => {
        try {
            const {data: added, failure} = await dispatch(addPasskey(name, current));
            if (failure) {
                for (const [field, message] of Object.entries(refusal(failure, 'name'))) {
                    setError(field as 'name' | 'current', {message}, {shouldFocus: true});
                }
            } else if (added) {
                reset();
                dispatch(api.util.invalidateTags(['Passkey']));
                dispatch(addToast({kind: 'success', heading: 'Passkey added', body: `You can now sign in with “${name}”.`}));
            }
        } catch (error) {
            // The browser's own refusal, such as this device already having one.
            setError('name', {message: ((error as Error).name === 'InvalidStateError')
                ? 'This device already has a passkey for your account' : (error as Error).message});
        }
    };

    return (
        <Form noValidate onSubmit={handleSubmit(onSubmit)}>
            <Form.Group className='mb-3' controlId='passkey-name'>
                <Form.Label>Name</Form.Label>
                <Form.Control {...register('name')} placeholder='For example, work laptop' autoComplete='off'
                              isInvalid={Boolean(errors.name)}/>
                <Form.Control.Feedback type='invalid'>{errors.name?.message}</Form.Control.Feedback>
            </Form.Group>
            <Form.Group className='mb-3' controlId='passkey-current'>
                <Form.Label>Current password</Form.Label>
                <Form.Control type='password' autoComplete='current-password' {...register('current')}
                              isInvalid={Boolean(errors.current)}/>
                <Form.Control.Feedback type='invalid'>{errors.current?.message}</Form.Control.Feedback>
            </Form.Group>
            <Button type='submit' disabled={isSubmitting}>Add Passkey</Button>
        </Form>
    );
};

const Passkeys = () => {

    const {data: passkeys, error} = useListPasskeysQuery();
    const [deletePasskey, {error: deleteError, isLoading}] = useDeletePasskeyMutation();

    return (
        <section className='account-section'>
            <h2 className='h4'>Passkeys</h2>
            <p className='text-body-secondary'>
                Sign in with your fingerprint, face or device PIN. A passkey cannot be guessed, reused or given to a fake site.
            </p>
            {(error) && <Alert variant='danger'>Your passkeys could not be loaded: {apiErrorMessage(error)}.</Alert>}
            {(deleteError) && <Alert variant='danger'>Not removed: {apiErrorMessage(deleteError)}.</Alert>}
            {(passkeys && passkeys.length > 0) && (
                <ListGroup className='mb-3'>
                    {passkeys.map(({id, name, created, last_used}) => (
                        <ListGroup.Item key={id} className='d-flex align-items-center gap-2'>
                            <div className='me-auto text-break'>
                                {name}
                                <div className='small text-body-secondary'>
                                    Added {formatDate(created)}, {(last_used) ? `last used ${formatDate(last_used)}` : 'not used yet'}
                                </div>
                            </div>
                            <Button size='sm' variant='outline-danger' disabled={isLoading} aria-label={`Remove ${name}`}
                                    onClick={() => deletePasskey(id)}>Remove</Button>
                        </ListGroup.Item>
                    ))}
                </ListGroup>
            )}
            {(passkeysSupported()) ? <AddPasskey/> : (
                <p>This browser cannot add one here: passkeys need an up-to-date browser, and HTTPS or localhost.</p>
            )}
        </section>
    );
};

// ---------------------------------------------------------------------------

/** The signed-in user's own page: who they are, and how they sign in. */
const Account = () => {

    const dispatch = useAppDispatch();
    const user = useAppSelector(selectCurrentUser);
    const role = useAppSelector(selectRole);

    return (
        <Page title='Your account'>
            <dl className='row record-fields'>
                <dt className='col-sm-3'>Name</dt><dd className='col-sm-9'>{displayName(user)}</dd>
                <dt className='col-sm-3'>Username</dt><dd className='col-sm-9'>{user?.username}</dd>
                <dt className='col-sm-3'>Email</dt><dd className='col-sm-9 text-break'>{user?.email ?? '-'}</dd>
                <dt className='col-sm-3'>Role</dt><dd className='col-sm-9'>{(role) ? choiceLabel(role) : '-'}</dd>
            </dl>
            <Passkeys/>
            <ChangePassword/>
            <section className='account-section'>
                <h2 className='h4'>Sessions</h2>
                <p className='text-body-secondary'>Lost a device, or left one signed in? This ends every session you have, here too.</p>
                <Button variant='outline-danger' onClick={() => dispatch(signOut(true))}>Sign Out Everywhere</Button>
            </section>
        </Page>
    );
};

export default Account;
