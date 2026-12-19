import {useState} from 'react';
import {Link, useSearchParams} from 'react-router';
import type {TableColumn} from 'react-data-table-component';

import Alert from 'react-bootstrap/Alert';
import Button from 'react-bootstrap/Button';
import Form from 'react-bootstrap/Form';

import {useCan} from '../../app/useCan';
import Page from '../../components/Page';
import type {RecordSpec} from '../../records/spec';
import {type ApiRecord, useListRecordsQuery} from '../../services/api';
import {apiErrorMessage} from '../../util/apiError';
import DeleteRecordsModal from './DeleteRecordsModal';
import RecordTable, {fieldColumns, sortValue} from './RecordTable';
import RowActions from './RowActions';

const pageSize = 25;        // a list no longer than this has no page controls

/** Every record of a kind, in a table that sorts by its columns, with a search box over what it shows. */
const ListRecords = ({spec}: {spec: RecordSpec}) => {

    const {data, isLoading, error} = useListRecordsQuery({route: spec.route, limit: spec.limit});
    const can = useCan(spec.access);

    // In the address, so that Back returns to the search and a link can carry one.
    const [params, setParams] = useSearchParams();
    const search = params.get('q') ?? '';

    const [ticked, setTicked] = useState<ApiRecord[]>([]);
    const [untick, setUntick] = useState(false);        // toggled to clear the table's ticks
    const [toDelete, setToDelete] = useState<ApiRecord[]>([]);

    const listed = spec.fields.filter((field) => field.listed !== false);
    const wanted = search.trim().toLowerCase();
    const records = (data ?? [])
        .filter((record) => !wanted
            || listed.some((field) => String(sortValue(field, record)).toLowerCase().includes(wanted)))
        .sort(spec.sort);
    const selected = records.filter((record) => ticked.includes(record));

    const columns: TableColumn<ApiRecord>[] = [
        {
            name: 'Id', selector: (record) => record.id, sortable: true, width: '72px',
            cell: (record) => <Link to={`/${spec.route}/${record.id}`} className='fw-bold'>{record.id}</Link>,
        },
        ...fieldColumns(listed, true),
        {
            name: '', width: '104px', right: true,
            cell: (record) => (
                <RowActions path={`/${spec.route}/${record.id}`} name={spec.heading(record)} canWrite={can.write}
                            onDelete={(can.delete) ? () => setToDelete([record]) : undefined}/>
            ),
        },
    ];

    const onClose = (deletedAny: boolean) => {
        setToDelete([]);
        if (deletedAny) {
            setTicked([]);
            setUntick(!untick);
        }
    };

    return (
        <Page title={spec.title} wide actions={
            <>
                <Form.Control type='search' placeholder='Search' aria-label={`Search ${spec.nouns}`} value={search}
                              className='list-search'
                              onChange={({target: {value}}) => setParams((value) ? {q: value} : {}, {replace: true})}/>
                {(can.delete) && (
                    <Button variant='outline-danger' disabled={selected.length === 0}
                            onClick={() => setToDelete(selected)}>
                        Delete selected...
                    </Button>
                )}
                {(can.write) && <Link to={`/${spec.route}/new`} className='btn btn-primary'>Add {spec.noun}</Link>}
            </>
        }>
            {(toDelete.length > 0) && <DeleteRecordsModal spec={spec} records={toDelete} onClose={onClose}/>}

            {(data && data.length >= spec.limit) && (
                <Alert variant='warning' className='py-2'>
                    Showing the first {spec.limit} {spec.nouns}: the API lists no more at once.
                </Alert>
            )}

            {(error) ? (
                <Alert variant='danger'>The {spec.nouns} could not be loaded: {apiErrorMessage(error)}.</Alert>
            ) : (
                <RecordTable columns={columns} data={records}
                             progressPending={isLoading}
                             pagination={records.length > pageSize} paginationPerPage={pageSize}
                             paginationRowsPerPageOptions={[pageSize, 50, 100, 250]}
                             noDataComponent={
                                 <p className='p-4 mb-0'>
                                     {(wanted) ? `No ${spec.nouns} match “${search.trim()}”.` : `There are no ${spec.nouns} yet.`}
                                 </p>
                             }
                             selectableRows={can.delete}
                             onSelectedRowsChange={({selectedRows}) => setTicked(selectedRows)}
                             clearSelectedRows={untick}/>
            )}
        </Page>
    );
};

export default ListRecords;
