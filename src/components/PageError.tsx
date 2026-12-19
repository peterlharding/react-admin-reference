import {useRouteError} from 'react-router';

import Button from 'react-bootstrap/Button';

import Page from './Page';

/** Shown in place of a page that failed. Most often its code could not be loaded, because a release since the app was
 *  opened has replaced the files: reloading gets the new ones. */
const PageError = () => {
    const error = useRouteError();
    return (
        <Page title='Something went wrong'>
            <p>This page could not be shown. There may be a new version of the app: reload to get it.</p>
            <Button onClick={() => window.location.reload()}>Reload</Button>
            <details className='mt-4 text-body-secondary'>
                <summary>Details</summary>
                <code>{String(error)}</code>
            </details>
        </Page>
    );
};

export default PageError;
