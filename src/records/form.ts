import * as yup from 'yup';

import type {ApiRecord} from '../services/api';
import {type Field, isEditable, kindOf, type RecordSpec} from './spec';

// ---------------------------------------------------------------------------
// A record's form values. The inputs hold text: numbers, dates, choices and refs are strings while edited, '' for
// none, and become the API's values (numbers, or null for none) when the form is saved. Switches hold booleans.

export type FormValues = Record<string, string | boolean>;

const editableFields = (spec: RecordSpec): Field[] => spec.fields.filter(isEditable);

/** The form's starting values: the record's, or for a new one each field's default. A password starts empty. */
export const toFormValues = (spec: RecordSpec, record?: ApiRecord): FormValues => ({
    ...Object.fromEntries(editableFields(spec).map((field) => {
        const value = (record) ? record[field.name] : field.default?.();
        return [field.name, (kindOf(field) === 'bool') ? Boolean(value) : String(value ?? '')];
    })),
    ...((spec.password) ? {password: '', confirm: ''} : {}),
});

const toApi = (field: Field, value: string | boolean): unknown => {
    if (kindOf(field) === 'bool') {
        return Boolean(value);
    }
    const text = String(value).trim();
    if (text === '') {
        return null;
    }
    return (['int', 'ref', 'money'].includes(kindOf(field))) ? Number(text) : text;
};

/** The request body for the form's values: what the API takes for each field, and a password when one was typed. */
export const fromFormValues = (spec: RecordSpec, values: FormValues): Record<string, unknown> => ({
    ...Object.fromEntries(editableFields(spec).map((field) => [field.name, toApi(field, values[field.name] ?? '')])),
    ...((spec.password && values.password) ? {password: values.password} : {}),
});

// ---------------------------------------------------------------------------

const fieldSchema = (field: Field): yup.Schema => {
    const {label, max, minimum, maximum} = field;
    if (kindOf(field) === 'bool') {
        return yup.boolean();
    }
    let schema = yup.string().trim();
    if (field.required) {
        schema = schema.required(`${label} is required`);
    }
    if (max !== undefined) {
        schema = schema.max(max, `${label} takes at most ${max} characters`);
    }
    switch (kindOf(field)) {
        case 'int':
            return schema
                .matches(/^-?\d*$/, `${label} must be a whole number`)
                .test('minimum', `${label} must be at least ${minimum}`,
                    (v) => !v || minimum === undefined || Number(v) >= minimum)
                .test('maximum', `${label} must be at most ${maximum}`,
                    (v) => !v || maximum === undefined || Number(v) <= maximum);
        case 'money':
            return schema.matches(/^(\d+(\.\d{1,2})?)?$/, `${label} must be an amount, such as 12.50`);
        case 'date':
            return schema.matches(/^(\d{4}-\d{2}-\d{2})?$/, `${label} must be a date`);
        case 'choice':
            return schema.oneOf(['', ...(field.choices ?? [])], `Choose a ${label.toLowerCase()}`);
        default:
            return schema;
    }
};

// As the API takes one: a longest, so that hashing it cannot be made slow, and no rules about what is in it.
const PASSWORD_MIN = 12;
const PASSWORD_MAX = 1024;

export const passwordHint = `At least ${PASSWORD_MIN} characters.`;

/** A new password, and the same again. Without `required`, empty keeps the current one. */
export const passwordSchema = (required: boolean) => ({
    password: yup.string()
        .test('required', 'Password is required', (v) => !required || Boolean(v))
        .test('minimum', `Password must be at least ${PASSWORD_MIN} characters`, (v) => !v || v.length >= PASSWORD_MIN)
        .max(PASSWORD_MAX, `Password must be at most ${PASSWORD_MAX} characters`),
    confirm: yup.string()
        .test('matches', 'The two passwords do not match', (v, {parent}) => (v ?? '') === (parent.password ?? '')),
});

/** The form's checks, from the fields: what the API would refuse, said before it is sent. */
export const formSchema = (spec: RecordSpec, adding: boolean): yup.ObjectSchema<FormValues> =>
    yup.object({
        ...Object.fromEntries(editableFields(spec).map((field) => [field.name, fieldSchema(field)])),
        ...((spec.password) ? passwordSchema(adding) : {}),
    }) as unknown as yup.ObjectSchema<FormValues>;      // the fields are only known when it runs
