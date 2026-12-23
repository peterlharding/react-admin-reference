import type {ReactNode} from 'react';

import Card from 'react-bootstrap/Card';
import Container from 'react-bootstrap/Container';

import {appName} from '../../identity';
import {appVersion} from '../../version';

/** The card that the pages for someone not signed in are shown on: signing in, and a forgotten password. */
const SignInCard = ({title, heading = title, children}: {title: string, heading?: string, children: ReactNode}) => (
    <Container as='main' className='sign-in'>
        <title>{`${title} - ${appName}`}</title>
        <Card className='mx-auto shadow-sm'>
            <Card.Body className='p-4'>
                <h1 className='h3 mb-4'>{heading}</h1>
                {children}
            </Card.Body>
            <Card.Footer className='px-4 small text-body-secondary'>{appVersion}</Card.Footer>
        </Card>
    </Container>
);

export default SignInCard;
