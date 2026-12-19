import {useEffect, useState} from 'react';
import {Link, useNavigate} from 'react-router';
import {type FieldErrors, useForm, type UseFormRegister} from 'react-hook-form';
import {yupResolver} from '@hookform/resolvers/yup';

import Alert from 'react-bootstrap/Alert';
import Button from 'react-bootstrap/Button';
import Col from 'react-bootstrap/Col';
import Form from 'react-bootstrap/Form';
import Row from 'react-bootstrap/Row';

import {useAppDispatch} from '../../app/store';
import Page from '../../components/Page';
import {formSchema, type FormValues, fromFormValues, passwordHint, toFormValues} from '../../records/form';
import {choiceLabel, type Field, isEditable, kindOf, type RecordSpec, type RefTo} from '../../records/spec';
import {type ApiRecord, useInsertRecordMutation, useListRecordsQuery, useUpdateRecordMutation} from '../../services/api';
import {apiErrorMessage, fieldProblems} from '../../util/apiError';
import {addToast} from '../toasts/toastsSlice';
import FieldValue from './FieldValue';
import LoadedRecord from './LoadedRecord';

// ---------------------------------------------------------------------------

interface InputProps {
    field: Field;
    register: UseFormRegister<FormValues>;
    errors: FieldErrors<FormValues>;
}

// A choice of another kind of record, by name. The browser drops a select's value while no option has it, so the
// select is made afresh once the options are in, which fills in the form's value again.
const RefInput = ({refTo, field, register, errors}: InputProps & {refTo: RefTo}) => {
    const {data, error} = useListRecordsQuery({route: refTo.route, limit: 1000});
    const options = (data ?? []).map((record) => ({id: record.id, label: refTo.label(record)}))
        .sort((a, b) => a.label.localeCompare(b.label));
    return (
        <>
            <Form.Select key={(data) ? 'loaded' : 'loading'} {...register(field.name)} isInvalid={Boolean(errors[field.name])}>
                <option value=''>{(data || error) ? (field.required) ? `Choose a ${field.label.toLowerCase()}` : '-' : 'Loading...'}</option>
                {options.map(({id, label}) => <option key={id} value={id}>{label}</option>)}
            </Form.Select>
            {(error) && <Form.Text className='text-danger'>The choices could not be loaded: {apiErrorMessage(error)}.</Form.Text>}
        </>
    );
};

// A field's input, by its kind.
const FieldInput = (props: InputProps) => {
    const {field, register, errors} = props;
    const input = {...register(field.name), isInvalid: Boolean(errors[field.name])};
    switch (kindOf(field)) {
        case 'bool':
            return <Form.Check type='switch' {...input} label={field.label}/>;
        case 'area':
            return <Form.Control as='textarea' rows={4} {...input}/>;
        case 'int':
            return <Form.Control inputMode='numeric' {...input} className='field-short'/>;
        case 'money':
            return <Form.Control inputMode='decimal' {...input} className='field-short'/>;
        case 'date':
            return <Form.Control type='date' {...input} className='field-short'/>;
        case 'choice':
            return (
                <Form.Select {...input} className='field-short'>
                    {(!field.required) && <option value=''>-</option>}
                    {field.choices?.map((choice) => <option key={choice} value={choice}>{choiceLabel(choice)}</option>)}
                </Form.Select>
            );
        case 'ref':
            return (field.ref) && <RefInput refTo={field.ref} {...props}/>;
        default:
            return <Form.Control {...input} maxLength={field.max}/>;
    }
};

const FieldRow = ({record, ...props}: InputProps & {record?: ApiRecord}) => {
    const {field, errors} = props;
    const isSwitch = (kindOf(field) === 'bool');
    return (
        <Form.Group as={Row} className='mb-3' controlId={`field-${field.name}`}>
            {(!isSwitch) && (
                <Form.Label column sm={3}>
                    {field.label}{(field.required) && <span className='text-danger' aria-hidden='true'> *</span>}
                </Form.Label>
            )}
            <Col sm={{span: 9, offset: (isSwitch) ? 3 : 0}}>
                {(isEditable(field)) ? <FieldInput {...props}/> : (
                    <div className='form-control-plaintext'>
                        {(record) && <FieldValue field={field} record={record} empty='-'/>}
                    </div>
                )}
                <Form.Control.Feedback type='invalid'>{errors[field.name]?.message}</Form.Control.Feedback>
            </Col>
        </Form.Group>
    );
};

// A password and the same again. A new one ends every session the user has.
const PasswordRows = ({register, errors, adding}: Omit<InputProps, 'field'> & {adding: boolean}) => (
    <>
        {(['password', 'confirm'] as const).map((name) => (
            <Form.Group as={Row} key={name} className='mb-3' controlId={`field-${name}`}>
                <Form.Label column sm={3}>
                    {(name === 'confirm') ? 'Confirm password' : (adding) ? 'Password' : 'New password'}
                    {(adding) && <span className='text-danger' aria-hidden='true'> *</span>}
                </Form.Label>
                <Col sm={9}>
                    <Form.Control type='password' autoComplete='new-password' {...register(name)}
                                  isInvalid={Boolean(errors[name])}/>
                    <Form.Control.Feedback type='invalid'>{errors[name]?.message}</Form.Control.Feedback>
                    {(name === 'password') && (
                        <Form.Text>
                            {passwordHint}
                            {(!adding) && ' Leave empty to keep the current one. A new one signs the user out everywhere.'}
                        </Form.Text>
                    )}
                </Col>
            </Form.Group>
        ))}
    </>
);

// ---------------------------------------------------------------------------

const RecordForm = ({spec, record}: {spec: RecordSpec, record?: ApiRecord}) => {

    const dispatch = useAppDispatch();
    const navigate = useNavigate();
    const [insertRecord] = useInsertRecordMutation();
    const [updateRecord] = useUpdateRecordMutation();
    const [saveError, setSaveError] = useState<string | undefined>();

    const {register, handleSubmit, reset, setError, formState: {errors, isSubmitting}} = useForm<FormValues>({
        defaultValues: toFormValues(spec, record),
        resolver: yupResolver(formSchema(spec, !record)),
    });

    // The record may be loaded again while it is being edited: take the new values, but keep what has been typed.
    useEffect(() => {
        if (record) {
            reset(toFormValues(spec, record), {keepDirtyValues: true});
        }
    }, [spec, record, reset]);

    const onSubmit = async (values: FormValues) => {
        setSaveError(undefined);
        const body = fromFormValues(spec, values);
        const {data: saved, error} = (record)
            ? await updateRecord({route: spec.route, id: record.id, body})
            : await insertRecord({route: spec.route, body});
        if (saved) {
            dispatch(addToast({
                kind: 'success', heading: (record) ? 'Saved' : 'Added',
                body: `${(record) ? 'Saved' : 'Added'} ${spec.noun} “${spec.heading(saved)}”.`,
            }));
            navigate(`/${spec.route}/${saved.id}`);
            return;
        }
        // What the API says about a field goes beside it; anything else goes above the buttons.
        const problems = Object.entries(fieldProblems(error)).filter(([name]) => name in values);
        problems.forEach(([name, message], i) => setError(name, {message}, {shouldFocus: i === 0}));
        if (problems.length === 0) {
            setSaveError(apiErrorMessage(error));
        }
    };

    // A new record has no read-only values yet, so they show only when editing.
    const fields = spec.fields.filter((field) => record || isEditable(field));

    return (
        <Form noValidate onSubmit={handleSubmit(onSubmit)}>
            {fields.map((field) => (
                <FieldRow key={field.name} field={field} record={record} register={register} errors={errors}/>
            ))}
            {(spec.password) && <PasswordRows register={register} errors={errors} adding={!record}/>}
            {(saveError) && <Alert variant='danger'>Not saved: {saveError}.</Alert>}
            <hr/>
            <div className='d-flex justify-content-end gap-2'>
                <Link to={(record) ? `/${spec.route}/${record.id}` : `/${spec.route}`}
                      className='btn btn-outline-secondary'>Cancel</Link>
                <Button type='submit' disabled={isSubmitting}>{(record) ? 'Save' : `Add ${spec.noun}`}</Button>
            </div>
        </Form>
    );
};

/** The page editing a record. */
export const EditRecord = ({spec}: {spec: RecordSpec}) => (
    <LoadedRecord spec={spec}>
        {(record) => <Page title={`Edit ${spec.heading(record)}`}><RecordForm spec={spec} record={record}/></Page>}
    </LoadedRecord>
);

/** The page adding a record. */
export const NewRecord = ({spec}: {spec: RecordSpec}) => (
    <Page title={`New ${spec.noun}`}><RecordForm spec={spec}/></Page>
);
