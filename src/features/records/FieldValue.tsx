import {Link} from 'react-router';

import {choiceLabel, type Field, kindOf, type RefTo} from '../../records/spec';
import {type ApiRecord, useGetRecordQuery} from '../../services/api';
import {formatDate, formatDateTime, money} from '../../util/format';

// The record another names by id, as a link showing its name; the bare id while loading, or if it has gone.
const RefName = ({id, refTo}: {id: number, refTo: RefTo}) => {
    const {data: record, isError} = useGetRecordQuery({route: refTo.route, id});
    return (isError)
        ? <span className='text-body-secondary'>{id} (not found)</span>
        : <Link to={`/${refTo.route}/${id}`}>{(record) ? refTo.label(record) : id}</Link>;
};

interface Props {
    field: Field;
    record: ApiRecord;
    empty?: string;         // what shows for no value: nothing in a list, a dash on a record's page
}

/** A field's value as the pages show it, by its kind (records/spec.ts). */
const FieldValue = ({field, record, empty}: Props) => {
    const value = record[field.name];
    if (kindOf(field) === 'bool') {
        return (value) ? 'Yes' : 'No';
    }
    if (value === null || value === undefined || value === '') {
        return empty;
    }
    const text = String(value);
    switch (kindOf(field)) {
        case 'date':
            return formatDate(text);
        case 'datetime':
            return formatDateTime(text);
        case 'money':
            return money(Number(value));
        case 'choice':
            return choiceLabel(text);
        case 'ref':
            return (field.ref) ? <RefName id={Number(value)} refTo={field.ref}/> : text;
        case 'image':
            // Only a path on this origin: the page loads pictures from nowhere else (Content-Security-Policy).
            return (/^\/(?!\/)/.test(text)) ? (
                <a href={text} target='_blank' rel='noreferrer'>
                    <img src={text} alt={field.label} className='record-image img-thumbnail'/>
                </a>
            ) : empty;
        default:
            return text;
    }
};

export default FieldValue;
