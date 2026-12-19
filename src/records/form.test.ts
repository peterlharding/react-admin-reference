import {formSchema, fromFormValues, toFormValues} from './form';
import {books, users} from './specs';

const problems = async (schema: ReturnType<typeof formSchema>, values: object): Promise<string[]> =>
    schema.validate(values, {abortEarly: false}).then(() => [], (error: {errors: string[]}) => error.errors);

describe('form values', () => {
    const book = {id: 1, title: 'Winter Ledger', author_id: 2, genre: null, published: 1969, replacement_cost: 28.95,
        acquired: '2018-11-02', in_print: false, summary: null, cover_url: '/images/covers/1.svg', updated_at: null};

    test('a record becomes text in the inputs, and back to what the API takes', () => {
        const values = toFormValues(books, book);
        expect(values).toMatchObject({author_id: '2', genre: '', published: '1969', in_print: false});

        const {id: _id, cover_url: _cover, updated_at: _updated, ...editable} = book;
        expect(fromFormValues(books, values)).toEqual(editable);        // and nothing read-only is sent
    });

    test('a new record starts from the defaults, and text is trimmed', () => {
        expect(toFormValues(books)).toMatchObject({title: '', in_print: true});
        expect(fromFormValues(books, {...toFormValues(books), title: '  Quiet  '})).toMatchObject({title: 'Quiet'});
    });

    test('a password is sent only when one was typed', () => {
        const values = toFormValues(users, {id: 2, username: 'ada'});
        expect(fromFormValues(users, values)).not.toHaveProperty('password');
        expect(fromFormValues(users, {...values, password: 'a new password'})).toMatchObject({password: 'a new password'});
    });
});

describe('form checks', () => {
    test('required fields, numbers, amounts, dates, limits and choices', async () => {
        const values = {...toFormValues(books), title: '', author_id: '1', published: '12', replacement_cost: '1.234',
            acquired: 'soon', genre: 'poetry'};
        expect(await problems(formSchema(books, true), values)).toEqual(expect.arrayContaining([
            'Title is required',
            'Published must be at least 1400',
            'Replacement cost must be an amount, such as 12.50',
            'Acquired must be a date',
            'Choose a genre',
        ]));
        expect(await problems(formSchema(books, true), {...values, title: 'x'.repeat(201), published: '1900.5',
            replacement_cost: '', acquired: '', genre: ''}))
            .toEqual(['Title takes at most 200 characters', 'Published must be a whole number']);
    });

    test('a new user needs a password, typed twice; an existing one keeps theirs when none is typed', async () => {
        const values = {...toFormValues(users), username: 'new'};
        expect(await problems(formSchema(users, true), values)).toEqual(['Password is required']);
        expect(await problems(formSchema(users, true), {...values, password: 'short', confirm: 'other'}))
            .toEqual(['Password must be at least 12 characters', 'The two passwords do not match']);
        expect(await problems(formSchema(users, false), values)).toEqual([]);
    });
});
