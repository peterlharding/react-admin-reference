import type {Access} from '../app/access';
import type {ApiRecord} from '../services/api';

// ---------------------------------------------------------------------------
// What the record pages (features/records/) need to know about a kind of record: its route, who may do what with it,
// its fields and how each is shown and edited, and the lists of other records shown on its page.

/**
 * How a field is shown and edited:
 *   text, area   a line or a box of text
 *   int, money   a whole number; an amount in dollars
 *   date         a calendar date (YYYY-MM-DD)
 *   datetime     a moment, shown in local time; never edited
 *   bool         Yes or No; a switch
 *   choice       one of `choices`
 *   ref          the id of another record, chosen by its name (`ref`)
 *   image        a picture's path on this origin; never edited
 */
type FieldKind = 'text' | 'area' | 'int' | 'money' | 'date' | 'datetime' | 'bool' | 'choice' | 'ref' | 'image';

/** Another kind of record a field names by id, e.g. a book's author. */
export interface RefTo {
    route: string;
    label: (record: ApiRecord) => string;
}

export interface Field {
    name: string;                   // the API's name for it, e.g. 'author_id'
    label: string;
    kind?: FieldKind;               // 'text' unless given
    required?: boolean;
    listed?: boolean;               // a column of the list (default true)
    max?: number;                   // the most characters a text field takes
    minimum?: number;               // the least an int field takes
    maximum?: number;               // the most an int field takes
    choices?: string[];             // for a choice
    ref?: RefTo;                    // for a ref
    default?: () => unknown;        // a new record's starting value
}

/** A list of other records on a record's page, e.g. an author's books. */
interface Related {
    title: string;
    path: (id: number) => string;   // where the API serves them, e.g. (id) => `/authors/${id}/books`
    route: string;                  // their own route, whose writes refresh the list, e.g. 'books'
    fields: Field[];
    total?: (records: ApiRecord[]) => string;   // a line under the list, e.g. what they cost together
}

export interface RecordSpec {
    route: string;                  // e.g. 'books': the API's /api/v1/books and the app's /books
    title: string;                  // the list's heading, e.g. 'Books'
    noun: string;                   // one of them in a sentence, e.g. 'book'
    nouns: string;                  // more than one, e.g. 'books'
    access: Access;                 // as the API has it
    fields: Field[];
    heading: (record: ApiRecord) => string;     // a record's name in a heading or a sentence
    sort?: (a: ApiRecord, b: ApiRecord) => number;  // the list's order, where the API's is not the one wanted
    limit: number;                  // the most the API lists at once
    password?: boolean;             // the form sets a password: required for a new record, optional after (users)
    related?: Related[];
}

// ---------------------------------------------------------------------------

export const kindOf = (field: Field): FieldKind => field.kind ?? 'text';

export const isEditable = (field: Field): boolean => !['datetime', 'image'].includes(kindOf(field));

export const isNumeric = (field: Field): boolean => ['int', 'money'].includes(kindOf(field));

/** A choice as the app shows it, e.g. 'in progress' as 'In progress'. */
export const choiceLabel = (choice: string): string => choice.charAt(0).toUpperCase() + choice.slice(1);
