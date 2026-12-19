import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import {Provider} from 'react-redux';
import {createBrowserRouter} from 'react-router';

import {config as fontAwesome} from '@fortawesome/fontawesome-svg-core';

import 'bootstrap/dist/css/bootstrap.min.css';
import '@fortawesome/fontawesome-svg-core/styles.css';
import './index.css';

import App from './app/App';
import {routeObjects} from './app/router';
import {store} from './app/store';

// Its styles are imported above: the Content-Security-Policy refuses the <style> element it would add.
fontAwesome.autoAddCss = false;

createRoot(document.getElementById('root')!).render(
    <StrictMode>
        <Provider store={store}>
            <App router={createBrowserRouter(routeObjects)}/>
        </Provider>
    </StrictMode>
);
