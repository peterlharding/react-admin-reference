import {Link, NavLink, useLocation} from 'react-router';

import Container from 'react-bootstrap/Container';
import Nav from 'react-bootstrap/Nav';
import Navbar from 'react-bootstrap/Navbar';
import NavDropdown from 'react-bootstrap/NavDropdown';

import {mayOpen} from '../app/routes';
import {useAppDispatch, useAppSelector} from '../app/store';
import {displayName, selectCurrentUser, selectRole} from '../features/auth/authSlice';
import {appName} from '../identity';
import {signOut} from '../services/session';
import {linksOf, menuFor} from './menu';

/** The bar across the top of every page: the menus the user may use, then who is signed in. */
const TopBar = () => {

    const dispatch = useAppDispatch();
    const user = useAppSelector(selectCurrentUser);
    const role = useAppSelector(selectRole);
    const {pathname} = useLocation();

    return (
        <Navbar bg='dark' data-bs-theme='dark' expand='lg' collapseOnSelect>
            <Container fluid>
                <Navbar.Brand as={Link} to='/'>{appName}</Navbar.Brand>
                <Navbar.Toggle aria-controls='top-menu'/>
                <Navbar.Collapse id='top-menu'>
                    <Nav className='me-auto'>
                        {menuFor(role, mayOpen).map((section) => (section.path) ? (
                            <Nav.Link key={section.title} as={NavLink} to={section.path} eventKey={section.path}>
                                {section.title}
                            </Nav.Link>
                        ) : (
                            <NavDropdown key={section.title} title={section.title} id={`menu-${section.title}`}
                                         active={linksOf(section).some(({path}) => pathname.startsWith(path))}>
                                {linksOf(section).map(({label, path}) => (
                                    <NavDropdown.Item key={path} as={NavLink} to={path} eventKey={path}>{label}</NavDropdown.Item>
                                ))}
                            </NavDropdown>
                        ))}
                    </Nav>
                    <Nav>
                        <NavDropdown title={displayName(user)} id='account-menu' align='end'>
                            <NavDropdown.Header>Signed in as {user?.username}</NavDropdown.Header>
                            <NavDropdown.Item as={NavLink} to='/account' eventKey='/account'>Your account</NavDropdown.Item>
                            <NavDropdown.Divider/>
                            <NavDropdown.Item as='button' onClick={() => dispatch(signOut())}>Sign Out</NavDropdown.Item>
                        </NavDropdown>
                    </Nav>
                </Navbar.Collapse>
            </Container>
        </Navbar>
    );
};

export default TopBar;
