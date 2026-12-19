import DataTable, {type TableColumn, type TableProps} from 'react-data-table-component';
import 'react-data-table-component/css';

import {choiceLabel, type Field, isNumeric, kindOf} from '../../records/spec';
import type {ApiRecord} from '../../services/api';
import FieldValue from './FieldValue';

/** What a column sorts and searches by: the value as it is shown, or a number where that is how it is ordered. */
export const sortValue = (field: Field, record: ApiRecord): string | number => {
    const value = record[field.name];
    if (kindOf(field) === 'bool') {
        return (value) ? 'Yes' : 'No';
    }
    if (value === null || value === undefined) {
        return '';
    }
    return (isNumeric(field)) ? Number(value) : (kindOf(field) === 'choice') ? choiceLabel(String(value)) : String(value);
};

/** A column for each field. A ref's cells hold names the table does not know, so it offers no sorting by them. */
export const fieldColumns = (fields: Field[], sortable = false): TableColumn<ApiRecord>[] =>
    fields.map((field) => ({
        id: field.name,
        name: field.label,
        selector: (record) => sortValue(field, record),
        sortable: sortable && (kindOf(field) !== 'ref'),
        wrap: true,
        right: isNumeric(field),
        cell: (record) => <FieldValue field={field} record={record}/>,
    }));

const customStyles = {
    rows: {style: {minHeight: '38px'}},
    headCells: {style: {paddingLeft: '8px', paddingRight: '8px', fontWeight: 600}},
    cells: {style: {paddingLeft: '8px', paddingRight: '8px'}},
};

/** The app's table of records: react-data-table-component, dressed the same everywhere. */
const RecordTable = (props: TableProps<ApiRecord>) =>
    <DataTable<ApiRecord> dense striped highlightOnHover persistTableHead customStyles={customStyles} {...props}/>;

export default RecordTable;
