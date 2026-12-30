// What the routes of every version need to know about a request.
import { HTTPError, NotFound } from 'elysia';
import { can, canSeeHidden, mayIn, type AlbumPart, type Scope, type Viewer } from '../access';
import { findAlbumId, type SeeHidden } from '../album';
import { albumPart, hasStudio } from '../album-access';
import { createDb } from '../db';
import { getEnv, getUser } from '../env';

/** Which hidden albums the person who sent the request may see. */
export function seeHidden(): SeeHidden {
	const user = getUser();
	return canSeeHidden(user) || (user !== null && !user.suspendedAt && user);
}

class LoginNeeded extends HTTPError.id('login-needed', 401) {}
class Suspended extends HTTPError.id('account-suspended', 403) {}

/** The person who sent the request, also when they are suspended. Answers 401 if there is none. */
export function requireLogin() {
	const user = getUser();
	if (!user) throw new LoginNeeded();
	return user;
}

/** The person who sent the request. Answers 401 or 403 if there is none who may do this. */
export function requirePerson() {
	const user = requireLogin();
	if (user.suspendedAt) throw new Suspended();
	return user;
}
export const requireUserId = () => requirePerson().id;

export class NotAllowed extends HTTPError.id('not-allowed', 403) {}

/** The person who sent the request. Answers 401 or 403 if they may not do this. */
export function requireScope(scope: Scope) {
	const user = requirePerson();
	if (!can(user, scope)) throw new NotAllowed();
	return user;
}

/** The person who sent the request. Answers 401 or 403 if there is nothing for them in the studio. */
export async function requireStudio() {
	const user = requirePerson();
	if (!(await hasStudio(createDb(getEnv().DB), user))) throw new NotAllowed();
	return user;
}

/**
 * The person who sent the request, with the ID of the album and what they are to it. Answers 401 or
 * 403 if they may not do this there. To people who may not do it in every album, one that does not
 * exist gets the same answer as one that is not theirs.
 */
export async function requireAlbum(scope: Scope, slugOrId: string) {
	const user = requirePerson();
	const db = createDb(getEnv().DB);
	const id = await findAlbumId(db, slugOrId, true);
	const part = id === undefined ? null : await albumPart(db, id, user.id);
	if (!mayIn(user, part, scope)) throw new NotAllowed();
	return { user, id: found(id), part };
}

/** The only person whose photos this one may delete in an album. Undefined when they may delete all. */
export const onlyOwn = (user: Exclude<Viewer, null> & { id: string }, part: AlbumPart) =>
	part === 'helper' && !can(user, 'photos:delete') ? user.id : undefined;

/** Answers 404 for what is missing or hidden. */
export function found<T>(value: T | undefined): T {
	if (value === undefined) throw new NotFound();
	return value;
}
