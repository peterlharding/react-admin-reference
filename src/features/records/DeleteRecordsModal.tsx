import {useState} from 'react';

import Alert from 'react-bootstrap/Alert';
import Button from 'react-bootstrap/Button';
import Modal from 'react-bootstrap/Modal';

import {useAppDispatch} from '../../app/store';
import type {RecordSpec} from '../../records/spec';
import {type ApiRecord, useDeleteRecordMutation} from '../../services/api';
import {apiErrorMessage} from '../../util/apiError';
import {addToast} from '../toasts/toastsSlice';

interface Props {
    spec: RecordSpec;
    records: ApiRecord[];
    onClose: (deletedAny: boolean) => void;
}

// Deletes one record or several, after a confirmation that names them. The API deletes one at a time, so they go in
// turn; any it refuses, such as an author with books, is listed with its reason, and the rest stay deleted.
const DeleteRecordsModal = ({spec, records, onClose}: Props) => {

    const dispatch = useAppDispatch();
    const [deleteRecord] = useDeleteRecordMutation();
    const [tried, setTried] = useState<number | undefined>();                               // while deleting
    const [refused, setRefused] = useState<{name: string, reason: string}[] | undefined>(); // once finished

    const deleting = (tried !== undefined) && (refused === undefined);
    const count = (n: number) => `${n} ${(n === 1) ? spec.noun : spec.nouns}`;
    const what = (records.length === 1) ? `${spec.noun} “${spec.heading(records[0])}”` : count(records.length);

    const onDelete = async () => {
        const notDeleted = [];
        for (const [index, record] of records.entries()) {
            setTried(index);
            const {error} = await deleteRecord({route: spec.route, id: record.id});
            if (error) {
                notDeleted.push({name: spec.heading(record), reason: apiErrorMessage(error)});
            }
        }
        if (notDeleted.length === 0) {
            dispatch(addToast({kind: 'success', heading: 'Deleted', body: `Deleted ${what}.`}));
            onClose(true);
        } else {
            setRefused(notDeleted);
        }
    };

    const deleted = (refused) ? records.length - refused.length : 0;
    const close = () => onClose(deleted > 0);

    return (
        <Modal show onHide={close} backdrop={(deleting) ? 'static' : true} keyboard={!deleting} scrollable
               aria-labelledby='delete-title'>
            <Modal.Header closeButton={!deleting}>
                <Modal.Title id='delete-title' as='h2' className='h5'>
                    Delete {(records.length === 1) ? spec.noun : what}
                </Modal.Title>
            </Modal.Header>
            <Modal.Body>
                {(refused) ? (
                    <>
                        {(deleted > 0) && <p>{count(deleted)} deleted.</p>}
                        <Alert variant='danger' className='mb-0'>
                            Not deleted:
                            <ul className='mb-0'>
                                {refused.map(({name, reason}, i) => <li key={i}>{name}: {reason}</li>)}
                            </ul>
                        </Alert>
                    </>
                ) : (
                    <>
                        <p className='mb-0'>Delete {what}? This cannot be undone.</p>
                        {(records.length > 1) && (
                            <ul className='mb-0 mt-2'>
                                {records.map((record) => <li key={record.id}>{spec.heading(record)}</li>)}
                            </ul>
                        )}
                    </>
                )}
            </Modal.Body>
            <Modal.Footer>
                {(refused) ? (
                    <Button variant='secondary' onClick={close}>Close</Button>
                ) : (
                    <>
                        <Button variant='secondary' onClick={close} disabled={deleting}>Cancel</Button>
                        <Button variant='danger' onClick={onDelete} disabled={deleting}>
                            {(deleting && records.length > 1) ? `Deleting ${tried + 1} of ${records.length}` : 'Delete'}
                        </Button>
                    </>
                )}
            </Modal.Footer>
        </Modal>
    );
};

export default DeleteRecordsModal;
