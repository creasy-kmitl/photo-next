// What the routes of every version need to know about a request.
import { HTTPError, NotFound } from 'elysia';
import { can, canSeeHidden, type Scope } from '../access';
import { getUser } from '../env';

/** Whether the person who sent the request may see hidden albums. */
export const seeHidden = () => canSeeHidden(getUser());

class LoginNeeded extends HTTPError.id('login-needed', 401) {}
class Suspended extends HTTPError.id('account-suspended', 403) {}

/** The ID of the person who sent the request. Answers 401 or 403 if there is none who may do this. */
export function requireUserId() {
	const user = getUser();
	if (!user) throw new LoginNeeded();
	if (user.suspendedAt) throw new Suspended();
	return user.id;
}

export class NotAllowed extends HTTPError.id('not-allowed', 403) {}

/** The person who sent the request. Answers 401 or 403 if they may not do this. */
export function requireScope(scope: Scope) {
	requireUserId();
	const user = getUser()!;
	if (!can(user, scope)) throw new NotAllowed();
	return user;
}

/** Answers 404 for what is missing or hidden. */
export function found<T>(value: T | undefined): T {
	if (value === undefined) throw new NotFound();
	return value;
}
