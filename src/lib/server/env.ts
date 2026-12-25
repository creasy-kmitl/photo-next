import { AsyncLocalStorage } from 'node:async_hooks';

type Env = App.Platform['env'];

const store = new AsyncLocalStorage<Env>();

/** Makes the Cloudflare bindings available to everything `callback` calls. */
export const withEnv = <T>(env: Env, callback: () => T) => store.run(env, callback);

/** Cloudflare bindings of the current request. */
export function getEnv(): Env {
	const env = store.getStore();
	if (!env) throw new Error('getEnv() was called outside withEnv().');
	return env;
}
