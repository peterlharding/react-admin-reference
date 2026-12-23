import type {IncomingMessage, ServerResponse} from 'node:http';
import type {Connect, Plugin} from 'vite';

import {createMockApi} from './api.ts';
import {samplePassword} from './data.ts';

// Serves the sample API from the dev server and from `npm run preview`, never from a build.

const readBody = async (incoming: IncomingMessage): Promise<Buffer> => {
    const chunks: Buffer[] = [];
    for await (const chunk of incoming) {
        chunks.push(chunk as Buffer);
    }
    return Buffer.concat(chunks);
};

const middleware = (log: (message: string) => void): Connect.NextHandleFunction => {
    // The sample API sends no email: what it would send is shown in the terminal.
    const api = createMockApi({onMail: ({to, body}) => log(`\n  Email to ${to}: ${body}\n`)});

    const answer = async (incoming: IncomingMessage, outgoing: ServerResponse) => {
        const headers = new Headers(Object.entries(incoming.headers)
            .flatMap(([name, value]) => (typeof value === 'string') ? [[name, value] as [string, string]] : []));
        const body = await readBody(incoming);
        const response = await api.handle(new Request(`http://${incoming.headers.host}${incoming.url}`, {
            method: incoming.method, headers, body: (body.length > 0) ? new Uint8Array(body) : undefined,
        }), incoming.headers.cookie);
        outgoing.writeHead(response.status, Object.fromEntries(response.headers));
        outgoing.end(Buffer.from(await response.arrayBuffer()));
    };

    return (incoming, outgoing, next) => {
        if (!/^\/(api|images)\//.test(incoming.url ?? '')) {
            next();
            return;
        }
        answer(incoming, outgoing).catch(next);
    };
};

export const mockApi = (): Plugin => ({
    name: 'mock-api',
    apply: 'serve',
    configureServer: (server) => {
        server.middlewares.use(middleware((message) => server.config.logger.info(message)));
        server.config.logger.info(`\n  No API_URL is set, so the sample API in mock/ answers.\n`
            + `  Sign in as admin, manager, editor or viewer, with the password ${samplePassword}\n`);
    },
    configurePreviewServer: (server) => {
        server.middlewares.use(middleware((message) => server.config.logger.info(message)));
    },
});
