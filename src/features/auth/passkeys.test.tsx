import {generateKeyPairSync, createHash, sign} from 'node:crypto';
import {screen, waitFor} from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import {samplePassword} from '../../../mock/data.ts';
import {renderApp, signedInAs, startApi} from '../../test/helpers';

// ---------------------------------------------------------------------------
// A device with one passkey, in place of the browser's WebAuthn: it makes real keys and signatures, which the sample
// API checks as a real one would. `pick` says whether the user goes through with it.

const base64url = (data: string | Buffer) => Buffer.from(data).toString('base64url');

const installDevice = ({pick = (): boolean => true, origin = window.location.origin} = {}) => {
    const {publicKey, privateKey} = generateKeyPairSync('ec', {namedCurve: 'P-256'});
    const id = base64url('a-passkey');
    const clientData = (type: string, challenge: string) => base64url(JSON.stringify({type, challenge, origin}));
    const prompt = (credential: object) => {
        if (!pick()) {
            throw new DOMException('The operation was not allowed', 'NotAllowedError');
        }
        return {toJSON: () => ({id, rawId: id, type: 'public-key', ...credential})};
    };
    vi.stubGlobal('PublicKeyCredential', {
        parseRequestOptionsFromJSON: (options: object) => options,
        parseCreationOptionsFromJSON: (options: object) => options,
        isConditionalMediationAvailable: async () => false,
    });
    vi.stubGlobal('navigator', Object.assign(Object.create(navigator), {credentials: {
        create: async ({publicKey: {challenge}}: {publicKey: PublicKeyCredentialCreationOptionsJSON}) => prompt({response: {
            clientDataJSON: clientData('webauthn.create', challenge),
            publicKey: base64url(publicKey.export({format: 'der', type: 'spki'})), publicKeyAlgorithm: -7,
        }}),
        get: async ({publicKey: {challenge, rpId}}: {publicKey: PublicKeyCredentialRequestOptionsJSON}) => {
            const authenticatorData = Buffer.concat([
                createHash('sha256').update(rpId ?? '').digest(), Buffer.from([0b101, 0, 0, 0, 0])]);
            const clientDataJSON = clientData('webauthn.get', challenge);
            const signed = Buffer.concat([authenticatorData,
                createHash('sha256').update(Buffer.from(clientDataJSON, 'base64url')).digest()]);
            return prompt({response: {
                clientDataJSON, authenticatorData: base64url(authenticatorData),
                signature: base64url(sign('sha256', signed, privateKey)),
            }});
        },
    }}));
};

const press = async (name: string | RegExp) => userEvent.click(await screen.findByRole('button', {name}));

const addPasskey = async (password = samplePassword) => {
    await userEvent.type(await screen.findByLabelText('Name'), 'Test laptop');
    await userEvent.type(document.getElementById('passkey-current')!, password);
    await press('Add Passkey');
};

// ---------------------------------------------------------------------------

describe('passkeys', () => {
    test('one is added with the password, then signs in without it, and can be removed', async () => {
        startApi();
        installDevice();
        await signedInAs('editor');
        const {router} = renderApp('/account');

        await addPasskey();
        expect(await screen.findByText(/not used yet/)).toBeInTheDocument();

        await press('Edie Editor');
        await press('Sign Out');
        await press('Sign In with a Passkey');
        expect(await screen.findByRole('heading', {name: 'Your account'})).toBeInTheDocument();
        expect(router.state.location.pathname).toBe('/account');
        expect(await screen.findByText(/last used/)).toBeInTheDocument();

        await press('Remove Test laptop');
        await waitFor(() => expect(screen.queryByText('Test laptop')).not.toBeInTheDocument());
    });

    test('adding one needs the right password', async () => {
        startApi();
        installDevice();
        await signedInAs('editor');
        renderApp('/account');

        await addPasskey('not the password');

        expect(await screen.findByText('That is not your current password')).toBeInTheDocument();
    });

    test('giving up at the browser\'s prompt is not an error', async () => {
        startApi();
        installDevice({pick: () => false});
        renderApp();

        await press('Sign In with a Passkey');

        await waitFor(() => expect(screen.getByRole('button', {name: 'Sign In with a Passkey'})).toBeEnabled());
        expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    });

    test('one the API does not know, or made for another site, is refused', async () => {
        startApi();
        installDevice({origin: 'https://elsewhere.example'});
        renderApp();

        await press('Sign In with a Passkey');

        expect(await screen.findByText('The passkey was not accepted.')).toBeInTheDocument();
    });

    test('a browser without them is offered only the password', async () => {
        startApi();
        renderApp();

        expect(await screen.findByRole('button', {name: 'Sign In'})).toBeInTheDocument();
        expect(screen.queryByRole('button', {name: 'Sign In with a Passkey'})).not.toBeInTheDocument();
    });
});
