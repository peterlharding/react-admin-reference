// Passkeys through the browser's own WebAuthn API. The options and credentials cross the network as the standard's
// JSON forms, which browsers now read and write themselves, so no library is needed.

/** Whether this browser can use passkeys here: it needs the JSON forms, and HTTPS or localhost. */
export const passkeysSupported = (): boolean =>
    (typeof PublicKeyCredential !== 'undefined') && ('parseRequestOptionsFromJSON' in PublicKeyCredential);

/** Whether the browser can offer passkeys among a username field's suggestions. */
export const passkeyAutofillSupported = async (): Promise<boolean> =>
    passkeysSupported() && (await PublicKeyCredential.isConditionalMediationAvailable?.() ?? false);

// The user closing the browser's prompt, or a newer request replacing this one, is not an error. Browsers do not say
// which of the prompt's failures it was, on purpose: it would tell a site whether the user has a passkey.
const unlessGivenUp = async (prompt: Promise<Credential | null>): Promise<PublicKeyCredential | null> => {
    try {
        return await prompt as PublicKeyCredential | null;
    } catch (error) {
        if (error instanceof DOMException && ['NotAllowedError', 'AbortError'].includes(error.name)) {
            return null;
        }
        throw error;
    }
};

/** Asks for a passkey to sign in with; null when the user gives up. */
export const requestPasskey = async (options: PublicKeyCredentialRequestOptionsJSON, signal: AbortSignal, autofill: boolean) =>
    (await unlessGivenUp(navigator.credentials.get({
        publicKey: PublicKeyCredential.parseRequestOptionsFromJSON(options),
        mediation: (autofill) ? 'conditional' : undefined,
        signal,
    })))?.toJSON() ?? null;

/** Makes a passkey on this device; null when the user gives up. */
export const createPasskey = async (options: PublicKeyCredentialCreationOptionsJSON) =>
    (await unlessGivenUp(navigator.credentials.create({
        publicKey: PublicKeyCredential.parseCreationOptionsFromJSON(options),
    })))?.toJSON() ?? null;
