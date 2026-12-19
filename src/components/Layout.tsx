import {Suspense} from 'react';
import {Outlet, ScrollRestoration} from 'react-router';

import Container from 'react-bootstrap/Container';

import ToastDisplay from '../features/toasts/ToastDisplay';
import {useGetInstanceMetadataQuery} from '../services/api';
import {appVersion} from '../version';
import Loading from './Loading';
import TopBar from './TopBar';

// What the app runs against: its own version, the API's and the database's.
const VersionLine = () => {
    const {data} = useGetInstanceMetadataQuery();
    return <>App {appVersion}{(data) && ` · API ${data.app_version} · Database ${data.db_version}`}</>;
};

/** What every page sits in: the top bar, the page, the version line, and the toasts over them. */
const Layout = () => (
    <div className='d-flex flex-column min-vh-100'>
        <ScrollRestoration/>
        <header><TopBar/></header>
        <main className='flex-grow-1'>
            <Suspense fallback={<Loading what='the page'/>}><Outlet/></Suspense>
        </main>
        <footer className='bg-body-tertiary border-top'>
            <Container fluid className='small text-body-secondary py-2'><VersionLine/></Container>
        </footer>
        <ToastDisplay/>
    </div>
);

export default Layout;
