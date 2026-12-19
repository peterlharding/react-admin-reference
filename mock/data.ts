import type {Role} from '../src/app/access.ts';

// ---------------------------------------------------------------------------
// The sample API's data: a small library, all of it made up. Each table says what its fields take and who may do
// what, as a real API's schema and role checks would; the app's own copy is src/records/specs.ts.

export interface Row {
    id: number;
    [field: string]: unknown;
}

interface Column {
    type: 'string' | 'integer' | 'number' | 'boolean' | 'date';
    required?: boolean;
    max?: number;
    oneOf?: string[];
    references?: string;        // the table whose id this is
    unique?: boolean;
}

export interface Table {
    noun: string;
    columns: Record<string, Column>;
    access: {read: Role, write: Role, delete: Role};
    rows: Row[];
}

// The password of every sample account; only this API, inside the dev server, knows it.
export const samplePassword = 'sample-password';

const library = {read: 'viewer', write: 'editor', delete: 'manager'} as const;

const updated = '2026-12-01T03:15:00Z';

export const sampleTables = (): Record<string, Table> => ({
    authors: {
        noun: 'author', access: library,
        columns: {
            name: {type: 'string', required: true, max: 120, unique: true},
            country: {type: 'string', max: 60},
            born: {type: 'integer'},
            notes: {type: 'string'},
        },
        rows: [
            {id: 1, name: 'Marguerite Ashdown', country: 'Australia', born: 1951, notes: 'Also writes as M. A. Down.'},
            {id: 2, name: 'Tomasz Wierzba', country: 'Poland', born: 1938, notes: null},
            {id: 3, name: 'Ines Carvalhal', country: 'Portugal', born: 1977, notes: null},
            {id: 4, name: 'Ravi Subramaniyan', country: 'India', born: 1964, notes: null},
        ],
    },
    books: {
        noun: 'book', access: library,
        columns: {
            title: {type: 'string', required: true, max: 200},
            author_id: {type: 'integer', required: true, references: 'authors'},
            genre: {type: 'string', oneOf: ['fiction', 'history', 'science', 'travel']},
            published: {type: 'integer'},
            replacement_cost: {type: 'number'},
            acquired: {type: 'date'},
            in_print: {type: 'boolean'},
            summary: {type: 'string'},
        },
        rows: ([
            ['The Salt Road North', 1, 'travel', 1984, 32.5, '2019-03-04', false],
            ['A Field Guide to Quiet', 1, 'science', 1997, 45, '2020-07-19', true],
            ['Winter Ledger', 2, 'fiction', 1969, 28.95, '2018-11-02', false],
            ['The Clockmaker\'s Apprentices', 2, 'history', 1975, 60, '2018-11-02', false],
            ['Harbour of Small Lights', 3, 'fiction', 2011, 24.99, '2021-01-15', true],
            ['What the Tide Keeps', 3, 'science', 2018, 39.95, '2022-05-30', true],
            ['Seven Monsoons', 4, 'fiction', 2003, 22, '2019-09-09', true],
            ['The Railway Cartographer', 4, 'history', 1992, 54.5, '2023-02-11', true],
        ] as const).map(([title, author_id, genre, published, replacement_cost, acquired, in_print], i) => ({
            id: i + 1, title, author_id, genre, published, replacement_cost, acquired, in_print,
            summary: (i === 0) ? 'Nine weeks on foot along a coast that the maps leave blank.\n\nWith photographs by the author.' : null,
            cover_url: `/images/covers/${i + 1}.svg`, updated_at: updated,
        })),
    },
    loans: {
        noun: 'loan', access: library,
        columns: {
            book_id: {type: 'integer', required: true, references: 'books'},
            borrower: {type: 'string', required: true, max: 120},
            lent: {type: 'date', required: true},
            due: {type: 'date', required: true},
            returned: {type: 'date'},
        },
        // Enough to need a second page in the list.
        rows: Array.from({length: 34}, (_, i) => {
            const day = (n: number) => new Date(Date.UTC(2026, 8, 1 + n)).toISOString().slice(0, 10);
            return {
                id: i + 1, book_id: (i * 5) % 8 + 1,
                borrower: ['Alma Reyes', 'Boris Lindqvist', 'Chidi Okonjo', 'Dana Whitlock', 'Emre Yalçın'][i % 5],
                lent: day(i * 3), due: day(i * 3 + 21), returned: (i < 27) ? day(i * 3 + 9 + (i % 4) * 4) : null,
            };
        }),
    },
    users: {
        noun: 'user', access: {read: 'admin', write: 'admin', delete: 'admin'},
        columns: {
            username: {type: 'string', required: true, max: 32, unique: true},
            first_name: {type: 'string', max: 32},
            last_name: {type: 'string', max: 32},
            email: {type: 'string', max: 255},
            role: {type: 'string', required: true, oneOf: ['viewer', 'editor', 'manager', 'admin']},
            is_active: {type: 'boolean'},
            password: {type: 'string'},
        },
        rows: ([
            ['admin', 'Ada', 'Admin'],
            ['manager', 'Miles', 'Manager'],
            ['editor', 'Edie', 'Editor'],
            ['viewer', 'Vic', 'Viewer'],
        ] as const).map(([username, first_name, last_name], i) => ({
            id: i + 1, guid: `00000000-0000-4000-8000-00000000000${i + 1}`, username, first_name, last_name,
            email: `${username}@example.com`, role: username, is_active: true, last_login_date: null,
        })),
    },
});

/** A record's own lists of another table: /authors/1/books is the books whose author_id is 1. */
export const related: Record<string, {table: string, column: string}> = {
    'authors/books': {table: 'books', column: 'author_id'},
    'books/loans': {table: 'loans', column: 'book_id'},
};
