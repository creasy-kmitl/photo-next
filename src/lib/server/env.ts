import { AsyncLocalStorage } from 'node:async_hooks';
import type { AuthUser } from './auth';

type Env = App.Platform['env'];

type WaitUntil = (work: Promise<unknown>) => void;

const store = new AsyncLocalStorage<{ env: Env; user: AuthUser | null; waitUntil?: WaitUntil }>();

function current() {
	const request = store.getStore();
	if (!request) throw new Error('This was called outside withEnv().');
	return request;
}

/** Makes the Cloudflare bindings and the logged-in user available to everything `callback` calls. */
export const withEnv = <T>(
	env: Env,
	callback: () => T,
	user: AuthUser | null = null,
	waitUntil?: WaitUntil
) => store.run({ env, user, waitUntil }, callback);

/** Cloudflare bindings of the current request. */
export const getEnv = () => current().env;

/** The person who sent the current request, or null when nobody is logged in. */
export const getUser = () => current().user;

/** Lets this work finish even if the person leaves in the meantime. */
export function finish<T>(work: Promise<T>) {
	current().waitUntil?.(work.catch(() => undefined));
	return work;
}

/** Goes on with this work after the answer is sent. A failure is logged and reaches nobody. */
export function afterwards(work: () => Promise<unknown>) {
	const running = work().catch((error: unknown) => console.error(error));
	current().waitUntil?.(running);
}
