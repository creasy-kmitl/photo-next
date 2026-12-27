import type { AuthUser } from './auth';
import { roles } from './db/schema';

type Role = (typeof roles)[number];
export type Viewer = Pick<AuthUser, 'role' | 'suspendedAt'> | null;

/** What a route can ask for, and the lowest role that has it. API tokens will use the same names. */
export const scopes = {
	'albums:read_hidden': 'staff',
	'albums:write': 'admin',
	'sections:write': 'staff',
	'photos:upload': 'staff',
	'photos:delete': 'staff'
} as const satisfies Record<string, Role>;

export type Scope = keyof typeof scopes;

/** The only place that decides who may do what. */
export const can = (viewer: Viewer, scope: Scope) =>
	viewer !== null &&
	!viewer.suspendedAt &&
	roles.indexOf(viewer.role) >= roles.indexOf(scopes[scope]);

/** Staff and above. For everyone else a hidden album does not exist. */
export const canSeeHidden = (viewer: Viewer) => can(viewer, 'albums:read_hidden');
