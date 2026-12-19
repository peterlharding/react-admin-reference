import type {Role} from '../app/access';

// The top bar's menus, as data. An item names only its page's path: who sees it comes from the page's role in the
// route table (app/routes.tsx), so the bar offers exactly the pages the user may open.

export interface MenuLink {
    label: string;
    path: string;
}

/** A section of the bar: a link of its own, or a dropdown of links. */
export interface MenuSection {
    title: string;
    path?: string;
    items?: MenuLink[];
}

export const menu: MenuSection[] = [
    {title: 'Loans', path: '/loans'},
    {title: 'Catalogue', items: [
        {label: 'Books', path: '/books'},
        {label: 'Authors', path: '/authors'},
    ]},
    {title: 'Admin', items: [
        {label: 'Users', path: '/users'},
    ]},
    {title: 'Help', items: [
        {label: 'Release notes', path: '/release-notes'},
    ]},
];

/** A section's pages. */
export const linksOf = ({title, path, items}: MenuSection): MenuLink[] => (path) ? [{label: title, path}] : items ?? [];

/** The menu as a role sees it: the items `mayOpen` allows, with no empty sections. */
export const menuFor = (role: Role | undefined, mayOpen: (role: Role | undefined, path: string) => boolean) =>
    menu.map((section) => (section.items)
        ? {...section, items: section.items.filter(({path}) => mayOpen(role, path))} : section)
        .filter((section) => linksOf(section).some(({path}) => mayOpen(role, path)));
