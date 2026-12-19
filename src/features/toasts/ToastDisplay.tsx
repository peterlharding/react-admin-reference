import {type IconDefinition} from '@fortawesome/fontawesome-svg-core';
import {FontAwesomeIcon} from '@fortawesome/react-fontawesome';
import {faCircleCheck, faCircleExclamation, faCircleInfo, faTriangleExclamation} from '@fortawesome/free-solid-svg-icons';

import BsToast from 'react-bootstrap/Toast';
import ToastContainer from 'react-bootstrap/ToastContainer';

import {useAppDispatch, useAppSelector} from '../../app/store';
import {removeToast, selectToasts, type Toast} from './toastsSlice';

const icons: Record<Toast['kind'], IconDefinition> = {
    success: faCircleCheck,
    info: faCircleInfo,
    warning: faTriangleExclamation,
    danger: faCircleExclamation,
};

// The messages at the window's bottom right corner, clear of the menu bar and of the buttons at the top of a page.
// They go after a few seconds, but a failure stays until it is closed.
const ToastDisplay = () => {
    const dispatch = useAppDispatch();
    const toasts = useAppSelector(selectToasts);
    return (
        <ToastContainer containerPosition='fixed' position='bottom-end' className='p-3'>
            {toasts.map(({id, kind, heading, body}) => (
                <BsToast key={id} autohide={kind !== 'danger'} delay={5000} onClose={() => dispatch(removeToast(id))}>
                    <BsToast.Header>
                        <FontAwesomeIcon icon={icons[kind]} className={`me-2 text-${kind}`}/>
                        <strong className='me-auto text-body'>{heading}</strong>
                    </BsToast.Header>
                    <BsToast.Body className='text-break'>{body}</BsToast.Body>
                </BsToast>
            ))}
        </ToastContainer>
    );
};

export default ToastDisplay;
