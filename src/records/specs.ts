import {format} from 'date-fns';

import type {Access} from '../app/access';
import {roles} from '../app/access';
import type {ApiRecord} from '../services/api';
import {money} from '../util/format';
import type {RecordSpec, RefTo} from './spec';

// ---------------------------------------------------------------------------
// Every kind of record the app lists, views and edits through the generic record pages (features/records/). A new kind
// is a spec here and an item in the menu (components/menu.ts); the fields, limits and roles follow the API's.

const text = (record: ApiRecord, field: string): string => String(record[field] ?? '');

const byText = (field: string) => (a: ApiRecord, b: ApiRecord): number =>
    text(a, field).localeCompare(text(b, field), undefined, {sensitivity: 'base', numeric: true}) || (a.id - b.id);

const newestFirst = (field: string) => (a: ApiRecord, b: ApiRecord): number =>
    text(b, field).localeCompare(text(a, field)) || (b.id - a.id);

const today = (): string => format(new Date(), 'yyyy-MM-dd');

const authorRef: RefTo = {route: 'authors', label: (author) => text(author, 'name')};
const bookRef: RefTo = {route: 'books', label: (book) => text(book, 'title')};

const library: Access = {read: 'viewer', write: 'editor', delete: 'manager'};

// ---------------------------------------------------------------------------

export const books: RecordSpec = {
    route: 'books', title: 'Books', noun: 'book', nouns: 'books', limit: 1000, access: library,
    heading: (book) => text(book, 'title'),
    sort: byText('title'),
    fields: [
        {name: 'title', label: 'Title', required: true, max: 200},
        {name: 'author_id', label: 'Author', kind: 'ref', ref: authorRef, required: true},
        {name: 'genre', label: 'Genre', kind: 'choice', choices: ['fiction', 'history', 'science', 'travel']},
        {name: 'published', label: 'Published', kind: 'int', minimum: 1400, maximum: 2100},
        {name: 'replacement_cost', label: 'Replacement cost', kind: 'money'},
        {name: 'acquired', label: 'Acquired', kind: 'date', default: today},
        {name: 'in_print', label: 'In print', kind: 'bool', default: () => true},
        {name: 'summary', label: 'Summary', kind: 'area', listed: false},
        {name: 'cover_url', label: 'Cover', kind: 'image', listed: false},
        {name: 'updated_at', label: 'Updated', kind: 'datetime', listed: false},
    ],
    related: [{
        title: 'Loans', route: 'loans', path: (id) => `/books/${id}/loans`,
        fields: [
            {name: 'borrower', label: 'Borrower'},
            {name: 'lent', label: 'Lent', kind: 'date'},
            {name: 'due', label: 'Due', kind: 'date'},
            {name: 'returned', label: 'Returned', kind: 'date'},
        ],
    }],
};

const authors: RecordSpec = {
    route: 'authors', title: 'Authors', noun: 'author', nouns: 'authors', limit: 1000, access: library,
    heading: (author) => text(author, 'name'),
    sort: byText('name'),
    fields: [
        {name: 'name', label: 'Name', required: true, max: 120},
        {name: 'country', label: 'Country', max: 60},
        {name: 'born', label: 'Born', kind: 'int', minimum: 1300, maximum: 2100},
        {name: 'notes', label: 'Notes', kind: 'area', listed: false},
    ],
    related: [{
        title: 'Books', route: 'books', path: (id) => `/authors/${id}/books`,
        fields: [
            {name: 'id', label: 'Title', kind: 'ref', ref: bookRef},
            {name: 'published', label: 'Published', kind: 'int'},
            {name: 'replacement_cost', label: 'Replacement cost', kind: 'money'},
        ],
        total: (list) => `Total ${money(list.reduce((sum, book) => sum + Number(book.replacement_cost ?? 0), 0))}`,
    }],
};

const loans: RecordSpec = {
    route: 'loans', title: 'Loans', noun: 'loan', nouns: 'loans', limit: 1000, access: library,
    heading: (loan) => `Loan ${loan.id}`,
    sort: newestFirst('lent'),
    fields: [
        {name: 'book_id', label: 'Book', kind: 'ref', ref: bookRef, required: true},
        {name: 'borrower', label: 'Borrower', required: true, max: 120},
        {name: 'lent', label: 'Lent', kind: 'date', required: true, default: today},
        {name: 'due', label: 'Due', kind: 'date', required: true},
        {name: 'returned', label: 'Returned', kind: 'date'},
    ],
};

export const users: RecordSpec = {
    route: 'users', title: 'Users', noun: 'user', nouns: 'users', limit: 1000, password: true,
    access: {read: 'admin', write: 'admin', delete: 'admin'},
    heading: (user) => text(user, 'username'),
    sort: byText('username'),
    fields: [
        {name: 'username', label: 'Username', required: true, max: 32},
        {name: 'first_name', label: 'First name', max: 32},
        {name: 'last_name', label: 'Last name', max: 32},
        {name: 'email', label: 'Email', max: 255},
        {name: 'role', label: 'Role', kind: 'choice', choices: [...roles], required: true, default: () => 'viewer'},
        {name: 'is_active', label: 'Active', kind: 'bool', default: () => true},
        {name: 'last_login_date', label: 'Last sign-in', kind: 'datetime'},
    ],
};

/** Every kind of record. */
export const allSpecs: RecordSpec[] = [books, authors, loans, users];
