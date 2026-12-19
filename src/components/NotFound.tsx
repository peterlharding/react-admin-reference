import {Link, useLocation} from 'react-router';

import Page from './Page';

/** Any address no route matches: a stale link or bookmark, or a page that has been removed. */
const NotFound = () => {
    const {pathname} = useLocation();
    return (
        <Page title='Page not found'>
            <p>There is no page at <code>{pathname}</code>. It may have been removed, or the link may be wrong.</p>
            <p><Link to='/'>Go to the home page</Link></p>
        </Page>
    );
};

export default NotFound;
