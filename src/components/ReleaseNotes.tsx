import Markdown from 'react-markdown';

import {releaseNotes} from '../releaseNotes';
import Page from './Page';

// The notes' own headings go below each version's.
const components = {h1: 'h3', h2: 'h3', h3: 'h4'} as const;

const ReleaseNotes = () => (
    <Page title='Release notes'>
        {releaseNotes.map(({version, body}) => (
            <article key={version} className='mb-4'>
                <h2 className='h4'>Version {version}</h2>
                <Markdown components={components}>{body}</Markdown>
            </article>
        ))}
    </Page>
);

export default ReleaseNotes;
