import { Elysia, t } from 'elysia';
import { createAuth } from '../auth';
import { getEnv } from '../env';
import { checkHealth } from '../health';
import { problem } from './problem';

// /api/v1 is for routes other apps may call later, /api/internal for our own web app only.
// Every route needs a summary, a description, tags and described schemas. See CLAUDE.md.
export const app = new Elysia({ prefix: '/api' })
	.get(
		'/internal/health',
		{
			detail: {
				summary: 'Check that the service works',
				description:
					'Reads the database and the file storage. Fails if either one cannot be reached.',
				tags: ['System']
			},
			response: {
				200: t.Object(
					{
						status: t.Literal('ok', { description: 'Always `ok`. A problem answers 500 instead.' }),
						database: t.String({ description: 'A line of text read from the database' }),
						storage: t.Literal('ok', { description: 'The file storage answered' })
					},
					{ description: 'The database and the file storage both answered' }
				),
				500: problem('The database or the file storage cannot be reached')
			}
		},
		() => checkHealth(getEnv())
	)
	// Better Auth describes its own routes. docs.ts shows them as a separate document.
	.all('/auth/*', { parse: 'none', detail: { hide: true } }, ({ request }) =>
		createAuth(getEnv(), {
			creasy: new URL(request.url).pathname === '/api/auth/callback/creasy'
		}).handler(request)
	);

export type Api = typeof app;
