import {act, screen, waitFor} from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import {samplePassword} from '../../mock/data.ts';
import {appName} from '../identity';
import {json, pathOf, renderApp, signedInAs, startApi} from '../test/helpers';

const typeIn = async (label: string | RegExp, text: string) => userEvent.type(await screen.findByLabelText(label), text);
const press = async (name: string | RegExp) => userEvent.click(await screen.findByRole('button', {name}));

describe('signing in', () => {
    test('shows the page that was asked for', async () => {
        startApi();
        renderApp('/authors');

        await typeIn('Username', ' Editor ');
        await typeIn('Password', samplePassword);
        await press('Sign In');

        expect(await screen.findByRole('heading', {name: 'Authors'})).toBeInTheDocument();
        expect(await screen.findByText('Ines Carvalhal')).toBeInTheDocument();
        await waitFor(() => expect(document.title).toBe(`Authors - ${appName}`));
    });

    test('asks for both, then says when they are wrong, and how long to wait after too many tries', async () => {
        const {requestsTo} = startApi();
        renderApp();

        await press('Sign In');
        expect(await screen.findByText('Enter your password')).toBeInTheDocument();
        expect(requestsTo('/auth/authenticate')).toHaveLength(0);

        await typeIn('Username', 'editor');
        await typeIn('Password', 'wrong');
        await press('Sign In');
        expect(await screen.findByText('Invalid username or password.')).toBeInTheDocument();

        for (let i = 0; i < 6; i++) {
            await press('Sign In');
        }
        expect(await screen.findByText(/Too many attempts. Try again in \d+ seconds?\./)).toBeInTheDocument();
    });

    test('a reload with a live session goes straight to the page', async () => {
        startApi();
        await signedInAs('viewer');
        renderApp('/books/1');

        expect(await screen.findByRole('heading', {name: 'The Salt Road North'})).toBeInTheDocument();
    });

    test('an API that cannot be reached is not a sign-out: it can be tried again', async () => {
        const {intercept} = startApi();
        await signedInAs('viewer');
        intercept(() => json({detail: 'Starting up'}, 503));
        renderApp();

        expect(await screen.findByText(/server could not be reached/)).toBeInTheDocument();
        intercept(() => undefined);
        await press('Try Again');

        expect(await screen.findByRole('heading', {name: 'Welcome, Vic Viewer'})).toBeInTheDocument();
    });

    test('the access token is renewed before it expires', async () => {
        vi.useFakeTimers({shouldAdvanceTime: true});
        try {
            const {requestsTo} = startApi();
            await signedInAs('viewer');
            renderApp();
            await screen.findByRole('heading', {name: 'Welcome, Vic Viewer'});
            expect(requestsTo('/auth/refresh-token')).toHaveLength(1);      // the start of the page

            await act(() => vi.advanceTimersByTimeAsync(13 * 60_000));
            expect(requestsTo('/auth/refresh-token')).toHaveLength(1);
            await act(() => vi.advanceTimersByTimeAsync(2 * 60_000));
            expect(requestsTo('/auth/refresh-token')).toHaveLength(2);
        } finally {
            vi.useRealTimers();
        }
    });

    test('Sign Out returns to the sign-in page', async () => {
        startApi();
        await signedInAs('viewer');
        renderApp();

        await press('Vic Viewer');
        await press('Sign Out');

        expect(await screen.findByRole('button', {name: 'Sign In'})).toBeInTheDocument();
    });
});

describe('what a role may do', () => {
    test('a page above the user\'s role says so, and asks the API nothing', async () => {
        const {requestsTo} = startApi();
        await signedInAs('manager');
        renderApp('/users');

        expect(await screen.findByText(/This page needs the admin role, and yours is manager/)).toBeInTheDocument();
        expect(requestsTo('/users')).toHaveLength(0);
    });

    test('a viewer is offered no changes', async () => {
        startApi();
        await signedInAs('viewer');
        renderApp('/books/1');

        await screen.findByRole('heading', {name: 'The Salt Road North'});
        expect(screen.queryByRole('link', {name: 'Edit'})).not.toBeInTheDocument();
        expect(screen.queryByRole('button', {name: 'Delete...'})).not.toBeInTheDocument();
    });
});

describe('pages', () => {
    test('an address with no page says so', async () => {
        startApi();
        await signedInAs('viewer');
        renderApp('/nowhere');

        expect(await screen.findByRole('heading', {name: 'Page not found'})).toBeInTheDocument();
    });

    test('a page that fails says so, and the top bar still works', async () => {
        vi.spyOn(console, 'error').mockImplementation(() => undefined);
        const {intercept} = startApi();
        await signedInAs('viewer');
        intercept((r) => (pathOf(r) === '/books') ? json({not: 'a list'}) : undefined);
        const {router} = renderApp('/books');

        expect(await screen.findByRole('heading', {name: 'Something went wrong'})).toBeInTheDocument();
        await act(() => router.navigate('/authors'));
        expect(await screen.findByRole('heading', {name: 'Authors'})).toBeInTheDocument();
    });
});
