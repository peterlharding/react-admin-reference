// Who may do what. The API enforces it; the app uses its own copy to offer only what the API will allow.

/** The roles, lowest first: each may do everything the ones before it may. */
export const roles = ['viewer', 'editor', 'manager', 'admin'] as const;

export type Role = typeof roles[number];

/** The lowest role for each operation on a kind of record. */
export interface Access {
    read: Role;
    write: Role;                // create and update
    delete: Role | null;        // null where the API has no DELETE
}

/** The highest of a user's roles; undefined for none, or none the app knows. */
export const highestRole = (held: readonly string[]): Role | undefined =>
    roles.findLast((role) => held.includes(role));

/** Whether `role` is `minimum` or higher. Nobody has a `minimum` of null. */
export const hasRole = (role: Role | undefined, minimum: Role | null): boolean =>
    (role !== undefined) && (minimum !== null) && (roles.indexOf(role) >= roles.indexOf(minimum));
