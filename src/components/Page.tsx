import type {ReactNode} from 'react';

import Container from 'react-bootstrap/Container';

import {appName} from '../identity';

interface Props {
    title: string;
    actions?: ReactNode;        // the buttons beside the heading
    wide?: boolean;             // for a table; text and forms read best narrower
    children: ReactNode;
}

/** A page: its heading, which is the browser tab's title too, its buttons and its content. */
const Page = ({title, actions, wide, children}: Props) => (
    <Container className={`py-3 ${(wide) ? 'page-wide' : 'page'}`}>
        <title>{`${title} - ${appName}`}</title>
        <div className='d-flex flex-wrap align-items-center gap-2 mb-3'>
            <h1 className='h2 mb-0 me-auto text-break'>{title}</h1>
            {actions}
        </div>
        {children}
    </Container>
);

export default Page;
