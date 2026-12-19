import {linksOf, menu, menuFor} from '../components/menu';
import {allSpecs} from '../records/specs';
import {appRoutes, mayOpen} from './routes';

// The source of the app without its comments, to find the links in.
const sources = Object.entries(import.meta.glob<string>(['/src/**/*.{ts,tsx}', '!/src/**/*.test.{ts,tsx}'],
    {query: '?raw', import: 'default', eager: true}))
    .map(([file, source]) => ({file, source: source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`])\/\/.*$/gm, '$1')}));

// Links written out in full: `to='/books'` and `navigate('/books')`.
const linksIn = (source: string) =>
    Array.from(source.matchAll(/(?:\bto=\{?|\bnavigate\()(['"`])(\/[^'"`$]*)\1/g), (match) => match[2]);

describe('the route table', () => {
    test('no two pages share a path', () => {
        const paths = appRoutes.map(({path}) => path);
        expect(paths).toEqual([...new Set(paths)]);
    });

    test('every link in the source leads to a page', () => {
        const links = sources.flatMap(({file, source}) => linksIn(source).map((link) => ({file, link})));
        expect(links.length).toBeGreaterThan(0);
        expect(links.filter(({link}) => !mayOpen('admin', link))).toEqual([]);
    });

    test('every menu item leads to a page, and every kind of record is in the menu', () => {
        const paths = menu.flatMap(linksOf).map(({path}) => path);
        expect(paths.filter((path) => !mayOpen('admin', path))).toEqual([]);
        expect(paths).toEqual(expect.arrayContaining(allSpecs.map(({route}) => `/${route}`)));
    });

    test('the menu offers only what the role may open, and no empty sections', () => {
        const titles = (role?: 'viewer' | 'admin') => menuFor(role, mayOpen).map(({title}) => title);
        expect(titles('admin')).toContain('Admin');
        expect(titles('viewer')).not.toContain('Admin');
        expect(titles('viewer')).toContain('Catalogue');
        expect(titles()).toEqual([]);
    });
});
