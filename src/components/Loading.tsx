import Spinner from 'react-bootstrap/Spinner';

/** A spinner in the middle of the page while something loads. */
const Loading = ({what}: {what: string}) => (
    <div className='d-flex justify-content-center py-5'>
        <Spinner variant='secondary' role='status'>
            <span className='visually-hidden'>Loading {what}</span>
        </Spinner>
    </div>
);

export default Loading;
