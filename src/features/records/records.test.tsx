import {screen, waitFor, within} from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import {json, pathOf, renderApp, signedInAs, startApi} from '../../test/helpers';

const press = async (name: string | RegExp) => userEvent.click(await screen.findByRole('button', {name}));
const field = (name: string | RegExp) => screen.findByLabelText(name);

const open = async (path: string, as: Parameters<typeof signedInAs>[0] = 'manager') => {
    const api = startApi();
    await signedInAs(as);
    return {...api, ...renderApp(path)};
};

const titles = () => screen.getAllByRole('row').slice(1).map((row) => within(row).getAllByRole('link')[0].textContent);

describe('the list page', () => {
    test('lists the records in the kind\'s order', async () => {
        await open('/authors');
        await screen.findByText('Ines Carvalhal');
        expect(titles()).toEqual(['3', '1', '4', '2']);     // by name
    });

    test('the search keeps the rows that show what was typed, and stays in the address', async () => {
        const {router} = await open('/authors');
        await screen.findByText('Ines Carvalhal');

        await userEvent.type(screen.getByRole('searchbox', {name: 'Search authors'}), 'poland');
        expect(titles()).toEqual(['2']);
        expect(router.state.location.search).toBe('?q=poland');

        await userEvent.type(screen.getByRole('searchbox', {name: 'Search authors'}), 'x');
        expect(screen.getByText('No authors match “polandx”.')).toBeInTheDocument();
    });

    test('deletes the selected records, and says which the API refuses and why', async () => {
        const {requestsTo} = await open('/authors');
        await screen.findByText('Ines Carvalhal');
        await userEvent.click(screen.getAllByRole('checkbox')[0]);      // all of them
        await press('Delete selected...');

        const dialog = await screen.findByRole('dialog');
        expect(within(dialog).getByText('Delete 4 authors? This cannot be undone.')).toBeInTheDocument();
        await userEvent.click(within(dialog).getByRole('button', {name: 'Delete'}));

        expect(await within(dialog).findByText('Ravi Subramaniyan: The author has 2 books')).toBeInTheDocument();
        expect(requestsTo('/authors/4').map(({method}) => method)).toEqual(['DELETE']);
    });

    test('says why when the list cannot be loaded', async () => {
        const api = startApi();
        await signedInAs('viewer');
        api.intercept((r) => (pathOf(r) === '/books') ? json({detail: 'Database unavailable'}, 503) : undefined);
        renderApp('/books');

        expect(await screen.findByText('The books could not be loaded: Database unavailable.')).toBeInTheDocument();
        expect(screen.queryByText('The request failed')).not.toBeInTheDocument();   // not a toast as well
    });
});

describe('a record\'s page', () => {
    test('shows its fields by their kinds, what it names by name, and its own lists', async () => {
        await open('/books/1');

        expect(await screen.findByRole('link', {name: 'Marguerite Ashdown'})).toHaveAttribute('href', '/authors/1');
        expect(screen.getByText('32.50')).toBeInTheDocument();
        expect(screen.getByText('4 Mar 2019')).toBeInTheDocument();
        expect(screen.getByRole('img', {name: 'Cover'})).toHaveAttribute('src', '/images/covers/1.svg');
        expect(await screen.findAllByText('Alma Reyes')).not.toHaveLength(0);
    });

    test('gives its list\'s total', async () => {
        await open('/authors/1');
        expect(await screen.findByText('Total 77.50')).toBeInTheDocument();
    });

    test('says when there is no such record', async () => {
        await open('/books/99');
        expect(await screen.findByRole('heading', {name: 'Book not found'})).toBeInTheDocument();
    });

    test('Delete asks first, then returns to the list', async () => {
        const {router, requestsTo} = await open('/loans/3');
        await press('Delete...');
        expect(requestsTo('/loans/3').filter(({method}) => method === 'DELETE')).toHaveLength(0);
        await userEvent.click(within(await screen.findByRole('dialog')).getByRole('button', {name: 'Delete'}));

        await waitFor(() => expect(router.state.location.pathname).toBe('/loans'));
        expect(await screen.findByText('Deleted loan “Loan 3”.')).toBeInTheDocument();
    });
});

describe('the edit and new pages', () => {
    test('opened directly, the form has the record\'s values, its author among them', async () => {
        await open('/books/3/edit');
        expect(await field(/^Title/)).toHaveValue('Winter Ledger');
        await screen.findByRole('option', {name: 'Tomasz Wierzba'});
        expect(await field(/^Author/)).toHaveDisplayValue('Tomasz Wierzba');
    });

    test('Save sends the form as the API takes it, then shows the record', async () => {
        const {router, requestsTo} = await open('/books/3/edit');
        await screen.findByRole('option', {name: 'Ravi Subramaniyan'});
        await userEvent.selectOptions(await field(/^Author/), 'Ravi Subramaniyan');
        await userEvent.clear(await field('Published'));
        await press('Save');

        await waitFor(() => expect(router.state.location.pathname).toBe('/books/3'));
        expect(await screen.findByRole('link', {name: 'Ravi Subramaniyan'})).toBeInTheDocument();
        const put = requestsTo('/books/3').find(({method}) => method === 'PUT');
        expect(await put?.json()).toMatchObject({title: 'Winter Ledger', author_id: 4, published: null, in_print: false});
    });

    test('what the API says about a field shows beside it, and the form stays as it was', async () => {
        await open('/authors/new');
        await userEvent.type(await field(/^Name/), 'Tomasz Wierzba');
        await press('Add author');

        expect(await screen.findByText('Another author has this already')).toBeInTheDocument();
        expect(await field(/^Name/)).toHaveValue('Tomasz Wierzba');
    });

    test('any other refusal shows above the buttons', async () => {
        const {intercept} = await open('/authors/new');
        await userEvent.type(await field(/^Name/), 'Someone New');
        intercept((r) => (r.method === 'POST') ? json({detail: 'Read-only for maintenance'}, 409) : undefined);
        await press('Add author');

        expect(await screen.findByText('Not saved: Read-only for maintenance.')).toBeInTheDocument();
    });

    test('a required field is asked for before anything is sent', async () => {
        const {requests} = await open('/authors/new');
        await press('Add author');

        expect(await screen.findByText('Name is required')).toBeInTheDocument();
        expect(requests.filter((r) => r.method === 'POST' && pathOf(r) === '/authors')).toHaveLength(0);
    });
});
