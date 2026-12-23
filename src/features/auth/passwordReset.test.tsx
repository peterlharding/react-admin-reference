import {cleanup, screen, waitFor} from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import {samplePassword} from '../../../mock/data.ts';
import {makeStore} from '../../app/store';
import {signIn} from '../../services/session';
import {renderApp, startApi} from '../../test/helpers';

const NEW_PASSWORD = 'a new password, long enough';

const press = async (name: string | RegExp) => userEvent.click(await screen.findByRole('button', {name}));

const askForLink = async (email: string) => {
    await press('Forgotten your password?');
    await userEvent.type(await screen.findByLabelText('Email address'), email);
    await press('Send the Link');
};

// The link in the email, as the address the browser opens.
const linkIn = (body: string) => /\/reset-password#token=[\w-]+/.exec(body)![0];

const setPassword = async (password: string, again = password) => {
    await userEvent.type(await screen.findByLabelText('New password'), password);
    await userEvent.type(screen.getByLabelText('New password again'), again);
    await press('Set Password');
};

describe('a forgotten password', () => {
    test('a link by email sets a new one, and the user signs in with it', async () => {
        const api = startApi();
        renderApp();
        await askForLink('editor@example.com');
        expect(await screen.findByText(/is the address of an account here/)).toBeInTheDocument();
        const [mail] = api.sentMail();
        expect(mail.to).toBe('editor@example.com');

        const {router} = renderAgain(linkIn(mail.body));
        expect(await screen.findByText('editor')).toBeInTheDocument();
        expect(router.state.location.hash).toBe('');        // out of the address bar and the history
        await setPassword(NEW_PASSWORD);
        await press('Sign In');

        expect(await makeStore().dispatch(signIn('editor', samplePassword))).toMatchObject({status: 401});
        await userEvent.type(await screen.findByLabelText('Username'), 'editor');
        await userEvent.type(screen.getByLabelText('Password'), NEW_PASSWORD);
        await press('Sign In');
        expect(await screen.findByRole('button', {name: 'Edie Editor'})).toBeInTheDocument();
        expect(router.state.location.pathname).toBe('/');
    });

    test('the answer is the same for an address nobody has, and nothing is sent', async () => {
        const api = startApi();
        renderApp();
        await askForLink('nobody@example.com');
        expect(await screen.findByText(/is the address of an account here/)).toBeInTheDocument();
        expect(api.sentMail()).toEqual([]);
    });

    test('the requests go without the cookie', async () => {
        const api = startApi();
        renderApp();
        await askForLink('editor@example.com');
        await screen.findByText(/is the address of an account here/);
        expect(api.requestsTo('/auth/password-reset').map(({credentials}) => credentials)).toEqual(['omit']);
    });

    test('a link works once, and then offers to ask for another', async () => {
        const api = startApi();
        renderApp();
        await askForLink('editor@example.com');
        await screen.findByText(/is the address of an account here/);
        const link = linkIn(api.sentMail()[0].body);
        renderAgain(link);
        await setPassword(NEW_PASSWORD);
        await screen.findByText('Your new password is set. Sign in with it.');

        renderAgain(link);
        expect(await screen.findByText('This link has expired or been used. Ask for a new one.')).toBeInTheDocument();
        await press('Ask for a New Link');
        expect(await screen.findByLabelText('Email address')).toBeInTheDocument();
    });

    test('the new password is checked before it is sent', async () => {
        const api = startApi();
        renderApp();
        await askForLink('editor@example.com');
        await screen.findByText(/is the address of an account here/);
        renderAgain(linkIn(api.sentMail()[0].body));
        await setPassword('short');
        expect(await screen.findByText(/at least 12 characters/)).toBeInTheDocument();
        expect(api.requestsTo('/auth/password-reset/complete')).toEqual([]);
    });

    test('a link without its token says so', async () => {
        startApi();
        renderAgain('/reset-password');
        expect(await screen.findByText('This page needs the whole link from the email.')).toBeInTheDocument();
    });
});

// Opens a new page, as following the link in the email does.
const renderAgain = (path: string) => {
    cleanup();
    return renderApp(path);
};

test.each([['an address', 'not-an-address', 'Enter an email address']])(
    'the form asks for %s', async (_what, email, message) => {
        startApi();
        renderApp();
        await askForLink(email);
        expect(await screen.findByText(message)).toBeInTheDocument();
        await waitFor(() => expect(screen.queryByText(/is the address/)).not.toBeInTheDocument());
    });
