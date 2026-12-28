import { Elysia, HTTPError, NotFound } from 'elysia';
import { createAuth } from '../auth';
import { getEnv } from '../env';
import { internal } from './internal';
import { v1 } from './v1';

/** Every version that works, oldest first. "API versions" in .claude/rules/api.md tells how to add one. */
export const versions = ['v1'];

class UnknownVersion extends HTTPError.id('unknown-api-version', 404) {
	readonly detail = `Use one of these: ${versions.map((version) => `/api/${version}`).join(', ')}`;
}

// Every route needs a summary, a description, tags and described schemas. See .claude/rules/api.md.
export const app = new Elysia({ prefix: '/api' })
	// Global, so that it also works inside the docs app.
	.onError('global', NotFound, ({ request }) => {
		const [, version] = /^\/api\/(v\d+)(\/|$)/.exec(new URL(request.url).pathname) ?? [];
		if (version && !versions.includes(version)) return new UnknownVersion();
	})
	.use(internal)
	.use(v1)
	// Better Auth describes its own routes. docs.ts shows them as a separate document.
	.all('/auth/*', { parse: 'none', detail: { hide: true } }, ({ request }) =>
		createAuth(getEnv(), {
			creasy: new URL(request.url).pathname === '/api/auth/callback/creasy'
		}).handler(request)
	);

export type Api = typeof app;
