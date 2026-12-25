import { Elysia, t } from 'elysia';
import { createAuth } from '../auth';
import { getEnv } from '../env';
import { checkHealth } from '../health';

export const app = new Elysia({ prefix: '/api' })
	.get(
		'/health',
		{
			response: t.Object({
				status: t.Literal('ok'),
				database: t.String(),
				storage: t.Literal('ok')
			})
		},
		() => checkHealth(getEnv())
	)
	.all('/auth/*', { parse: 'none' }, ({ request }) =>
		createAuth(getEnv(), {
			creasy: new URL(request.url).pathname === '/api/auth/callback/creasy'
		}).handler(request)
	);

export type Api = typeof app;
