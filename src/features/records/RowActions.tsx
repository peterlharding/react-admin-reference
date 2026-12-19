import {createPortal} from 'react-dom';
import {Link} from 'react-router';

import Dropdown from 'react-bootstrap/Dropdown';

interface Props {
    path: string;               // the record's page
    name: string;               // the record's name, so that a screen reader can tell the menus apart
    canWrite: boolean;
    onDelete?: () => void;      // only for a user who may delete it
}

/** A list row's Actions menu. */
const RowActions = ({path, name, canWrite, onDelete}: Props) => (
    <Dropdown>
        <Dropdown.Toggle size='sm' variant='outline-secondary' aria-label={`Actions for ${name}`}>Actions</Dropdown.Toggle>
        {/* In the page's body, so the table's scrolling box does not clip the menu. */}
        {createPortal(
            <Dropdown.Menu align='end'>
                <Dropdown.Item as={Link} to={path}>View</Dropdown.Item>
                {(canWrite) && <Dropdown.Item as={Link} to={`${path}/edit`}>Edit</Dropdown.Item>}
                {(onDelete) && (
                    <>
                        <Dropdown.Divider/>
                        <Dropdown.Item as='button' className='text-danger' onClick={onDelete}>Delete...</Dropdown.Item>
                    </>
                )}
            </Dropdown.Menu>,
            document.body)}
    </Dropdown>
);

export default RowActions;
