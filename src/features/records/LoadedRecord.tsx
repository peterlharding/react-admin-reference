import type {ReactNode} from 'react';
import {Link, useParams} from 'react-router';

import Loading from '../../components/Loading';
import Page from '../../components/Page';
import {choiceLabel, type RecordSpec} from '../../records/spec';
import {type ApiRecord, useGetRecordQuery} from '../../services/api';
import {apiErrorMessage} from '../../util/apiError';

interface Props {
    spec: RecordSpec;
    children: (record: ApiRecord) => ReactNode;
}

/** The page of the record the address names, once it is loaded; or why it could not be, with a way back to the list. */
const LoadedRecord = ({spec, children}: Props) => {

    const {id = ''} = useParams();
    const {data: record, error, isLoading} = useGetRecordQuery({route: spec.route, id});

    if (isLoading) {
        return <Loading what={`the ${spec.noun}`}/>;
    }
    if (record) {
        return children(record);
    }
    const missing = (error as {status?: unknown} | undefined)?.status === 404;
    return (
        <Page title={`${choiceLabel(spec.noun)} not ${(missing) ? 'found' : 'loaded'}`}>
            <p>
                {(missing)
                    ? `There is no ${spec.noun} ${id}. It may have been deleted, or the link may be wrong.`
                    : `The ${spec.noun} could not be loaded: ${apiErrorMessage(error)}.`}
            </p>
            <p><Link to={`/${spec.route}`}>Go to the list of {spec.nouns}</Link></p>
        </Page>
    );
};

export default LoadedRecord;
