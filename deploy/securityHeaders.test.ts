import site from './nginx/site.conf.example?raw';
import {securityHeaders} from './securityHeaders.ts';

test('the nginx site sends the headers that `npm run preview` does', () => {
    const inSite = Object.fromEntries(Array.from(site.matchAll(/^ {4}add_header (\S+) "(.+)" always;$/gm), (m) => [m[1], m[2]]));
    const {'Strict-Transport-Security': hsts, ...others} = inSite;
    expect(hsts).toBeDefined();
    expect(others).toEqual(securityHeaders);
});

test('no location adds a header, which would drop all the others there', () => {
    expect(site).not.toMatch(/^ {5,}add_header/m);
});
