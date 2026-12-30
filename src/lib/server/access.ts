import type { AuthUser } from './auth';
import { roles } from './db/schema';

export type Role = (typeof roles)[number];
export type Viewer = Pick<AuthUser, 'role' | 'suspendedAt'> | null;

/**
 * What a route can ask for, and the lowest role that has it in every album. API tokens will use the
 * same names. For one album, `mayIn` also counts what the person is there.
 */
export const scopes = {
	'albums:read_hidden': 'staff',
	/** New albums, which are then their own. */
	'albums:create': 'creator',
	'albums:write': 'admin',
	/** Who can see an album, who helps with it, and deleting it. */
	'albums:manage': 'admin',
	/** Opening the search by face, which keeps something about everyone in the photos. Not for owners. */
	'albums:open_faces': 'admin',
	'sections:write': 'staff',
	'photos:upload': 'staff',
	'photos:delete': 'staff',
	'categories:write': 'admin',
	/** Roles, suspensions and appeals. Never for a token, whoever has it. */
	'people:manage': 'admin'
} as const satisfies Record<string, Role>;

export type Scope = keyof typeof scopes;

/** Together with `mayIn`, the only place that decides who may do what. */
export const can = (viewer: Viewer, scope: Scope) =>
	viewer !== null &&
	!viewer.suspendedAt &&
	roles.indexOf(viewer.role) >= roles.indexOf(scopes[scope]);

/** What someone is to one album. The owner made it, and a helper was invited. */
export type AlbumPart = 'owner' | 'helper' | null;

/** What helpers may do in the album they were invited to. Of the photos, they delete only their own. */
const helperScopes: readonly Scope[] = [
	'albums:read_hidden',
	'albums:write',
	'sections:write',
	'photos:upload',
	'photos:delete'
];

/** The same as `can`, for one album. Owners may do all but one thing in it, as long as they may make albums. */
export const mayIn = (viewer: Viewer, part: AlbumPart, scope: Scope) =>
	can(viewer, scope) ||
	(part === 'owner' && scope !== 'albums:open_faces' && can(viewer, 'albums:create')) ||
	(part === 'helper' && viewer !== null && !viewer.suspendedAt && helperScopes.includes(scope));

type Person = Pick<AuthUser, 'id' | 'role'>;

/** Admins manage people below them, and super admins also admins. Never themselves. */
export const canManage = (viewer: Person & Exclude<Viewer, null>, person: Person) =>
	can(viewer, 'people:manage') &&
	viewer.id !== person.id &&
	roles.indexOf(viewer.role) > roles.indexOf(person.role);

/** The roles that this viewer may give to people: all below their own. */
export const rolesBelow = (viewer: { role: Role }) => roles.slice(0, roles.indexOf(viewer.role));

/** Staff and above see every hidden album. Others only those they look after: `album-access.ts`. */
export const canSeeHidden = (viewer: Viewer) => can(viewer, 'albums:read_hidden');
