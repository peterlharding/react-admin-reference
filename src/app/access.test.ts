import {hasRole, highestRole} from './access';

describe('roles', () => {
    test('a role may do what the ones below it may, and no more', () => {
        expect(hasRole('manager', 'editor')).toBe(true);
        expect(hasRole('editor', 'editor')).toBe(true);
        expect(hasRole('viewer', 'editor')).toBe(false);
    });

    test('no role is never enough, and nobody may do what the API does not offer', () => {
        expect(hasRole(undefined, 'viewer')).toBe(false);
        expect(hasRole('admin', null)).toBe(false);
    });

    test('a user with several roles has the highest; one the app does not know counts for nothing', () => {
        expect(highestRole(['viewer', 'manager'])).toBe('manager');
        expect(highestRole(['astronaut'])).toBeUndefined();
        expect(highestRole([])).toBeUndefined();
    });
});
