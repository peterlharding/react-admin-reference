import {Fragment, useState} from 'react';
import {Link, useNavigate} from 'react-router';

import Button from 'react-bootstrap/Button';

import {useCan} from '../../app/useCan';
import Page from '../../components/Page';
import {kindOf, type RecordSpec} from '../../records/spec';
import {type ApiRecord, useListRelatedQuery} from '../../services/api';
import {apiErrorMessage} from '../../util/apiError';
import DeleteRecordsModal from './DeleteRecordsModal';
import FieldValue from './FieldValue';
import LoadedRecord from './LoadedRecord';
import RecordTable, {fieldColumns} from './RecordTable';

type RelatedSpec = NonNullable<RecordSpec['related']>[number];

// A list of another kind of record on this one's page, such as an author's books.
const RelatedList = ({related, id}: {related: RelatedSpec, id: number}) => {

    const {data, error, isLoading} = useListRelatedQuery({path: related.path(id), route: related.route});

    return (
        <section className='mt-4'>
            <h2 className='h4'>{related.title}</h2>
            {(error) ? (
                <p className='text-danger'>The {related.title.toLowerCase()} could not be loaded: {apiErrorMessage(error)}.</p>
            ) : (data?.length === 0) ? (
                <p className='text-body-secondary'>None.</p>
            ) : (
                <>
                    <RecordTable columns={fieldColumns(related.fields)} data={data ?? []} progressPending={isLoading}/>
                    {(related.total && data) && <p className='text-end fw-bold mt-2'>{related.total(data)}</p>}
                </>
            )}
        </section>
    );
};

const RecordView = ({spec, record}: {spec: RecordSpec, record: ApiRecord}) => {

    const navigate = useNavigate();
    const can = useCan(spec.access);
    const [deleting, setDeleting] = useState(false);
    const list = `/${spec.route}`;

    const onClose = (deleted: boolean) => {
        setDeleting(false);
        if (deleted) {
            navigate(list);
        }
    };

    return (
        <Page title={spec.heading(record)} actions={
            <>
                <Link to={list} className='btn btn-outline-secondary'>All {spec.nouns}</Link>
                {(can.delete) && <Button variant='outline-danger' onClick={() => setDeleting(true)}>Delete...</Button>}
                {(can.write) && <Link to={`${list}/${record.id}/edit`} className='btn btn-primary'>Edit</Link>}
            </>
        }>
            {(deleting) && <DeleteRecordsModal spec={spec} records={[record]} onClose={onClose}/>}

            <dl className='row record-fields'>
                <dt className='col-sm-3'>Id</dt>
                <dd className='col-sm-9'>{record.id}</dd>
                {spec.fields.map((field) => (
                    <Fragment key={field.name}>
                        <dt className='col-sm-3'>{field.label}</dt>
                        <dd className={`col-sm-9 text-break ${(kindOf(field) === 'area') ? 'area' : ''}`}>
                            <FieldValue field={field} record={record} empty='-'/>
                        </dd>
                    </Fragment>
                ))}
            </dl>

            {spec.related?.map((related) => <RelatedList key={related.title} related={related} id={record.id}/>)}
        </Page>
    );
};

/** A record's page: its fields, the lists of records belonging to it, and Edit and Delete. */
const ViewRecord = ({spec}: {spec: RecordSpec}) => (
    <LoadedRecord spec={spec}>{(record) => <RecordView spec={spec} record={record}/>}</LoadedRecord>
);

export default ViewRecord;
