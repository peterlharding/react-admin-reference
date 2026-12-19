import {Link} from 'react-router';

import Card from 'react-bootstrap/Card';
import Col from 'react-bootstrap/Col';
import Row from 'react-bootstrap/Row';

import {mayOpen} from '../app/routes';
import {useAppSelector} from '../app/store';
import {displayName, selectCurrentUser, selectRole} from '../features/auth/authSlice';
import {linksOf, menuFor} from './menu';
import Page from './Page';

// The first page: a card for each section of the menu, with its pages.
const Home = () => {
    const user = useAppSelector(selectCurrentUser);
    const role = useAppSelector(selectRole);
    return (
        <Page title={`Welcome, ${displayName(user)}`}>
            <Row xs={1} sm={2} lg={4} className='g-3'>
                {menuFor(role, mayOpen).map((section) => (
                    <Col key={section.title}>
                        <Card className='h-100'>
                            <Card.Body>
                                <Card.Title as='h2' className='h5'>{section.title}</Card.Title>
                                <ul className='list-unstyled mb-0'>
                                    {linksOf(section).map(({label, path}) => <li key={path}><Link to={path}>{label}</Link></li>)}
                                </ul>
                            </Card.Body>
                        </Card>
                    </Col>
                ))}
            </Row>
        </Page>
    );
};

export default Home;
