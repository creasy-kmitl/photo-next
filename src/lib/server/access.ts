import type { AuthUser } from './auth';
import { roles } from './db/schema';

export type Role = (typeof roles)[number];
export type Viewer = Pick<AuthUser, 'role' | 'suspendedAt'> | null;

/** What a route can ask for, and the lowest role that has it. API tokens will use the same names. */
export const scopes = {
	'albums:read_hidden': 'staff',
	'albums:write': 'admin',
	'sections:write': 'staff',
	'photos:upload': 'staff',
	'photos:delete': 'staff',
	'categories:write': 'admin',
	/** Roles, suspensions and appeals. Never for a token, whoever has it. */
	'people:manage': 'admin'
} as const satisfies Record<string, Role>;

export type Scope = keyof typeof scopes;

/** The only place that decides who may do what. */
export const can = (viewer: Viewer, scope: Scope) =>
	viewer !== null &&
	!viewer.suspendedAt &&
	roles.indexOf(viewer.role) >= roles.indexOf(scopes[scope]);

type Person = Pick<AuthUser, 'id' | 'role'>;

/** Admins manage people below them, and super admins also admins. Never themselves. */
export const canManage = (viewer: Person & Exclude<Viewer, null>, person: Person) =>
	can(viewer, 'people:manage') &&
	viewer.id !== person.id &&
	roles.indexOf(viewer.role) > roles.indexOf(person.role);

/** The roles that this viewer may give to people: all below their own. */
export const rolesBelow = (viewer: { role: Role }) => roles.slice(0, roles.indexOf(viewer.role));

/** Staff and above. For everyone else a hidden album does not exist. */
export const canSeeHidden = (viewer: Viewer) => can(viewer, 'albums:read_hidden');
