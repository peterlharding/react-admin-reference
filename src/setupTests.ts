import '@testing-library/jest-dom/vitest';

// Tests never reach a network: a request that no sample API answers (test/helpers.tsx) fails.
globalThis.fetch = async (input: RequestInfo | URL) => {
    throw new TypeError(`Network access is disabled in tests (${(input instanceof Request) ? input.url : input})`);
};

// What jsdom lacks, and the table and the router use; there is no layout in a test.
window.matchMedia = (query) => ({
    matches: false, media: query, onchange: null, addListener: () => undefined, removeListener: () => undefined,
    addEventListener: () => undefined, removeEventListener: () => undefined, dispatchEvent: () => false,
});
globalThis.ResizeObserver = class {
    observe() { /* no layout */ }
    unobserve() { /* no layout */ }
    disconnect() { /* no layout */ }
};
window.scrollTo = () => undefined;
