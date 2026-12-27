// What the routes of every version need to know about a request.
import { HTTPError, NotFound } from 'elysia';
import { can, canSeeHidden, type Scope } from '../access';
import { getUser } from '../env';

/** Whether the person who sent the request may see hidden albums. */
export const seeHidden = () => canSeeHidden(getUser());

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

class NotAllowed extends HTTPError.id('not-allowed', 403) {}

/** The person who sent the request. Answers 401 or 403 if they may not do this. */
export function requireScope(scope: Scope) {
	const user = requirePerson();
	if (!can(user, scope)) throw new NotAllowed();
	return user;
}

/** Answers 404 for what is missing or hidden. */
export function found<T>(value: T | undefined): T {
	if (value === undefined) throw new NotFound();
	return value;
}
