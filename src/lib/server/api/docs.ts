// API docs at /api/openapi. Only the dev server loads this file, so production has no docs page.
import { openapi } from '@elysia/openapi';
import { betterAuth } from 'better-auth';
import { openAPI } from 'better-auth/plugins/open-api';
import { Elysia } from 'elysia';
import { createAuth } from '../auth';
import { getEnv } from '../env';
import { app } from './index';

const path = '/api/openapi';

/** Better Auth lists these too, but they belong to email and password login, which we do not use. */
const unusedLoginPaths = [
	'/sign-up/email',
	'/sign-in/email',
	'/reset-password',
	'/reset-password/:token',
	'/request-password-reset',
	'/verify-password',
	'/change-password',
	'/verify-email',
	'/send-verification-email',
	'/change-email',
	'/delete-user',
	'/delete-user/callback'
];

async function describeLogin() {
	const { options } = createAuth(getEnv());
	const auth = betterAuth({
		...options,
		disabledPaths: unusedLoginPaths,
		plugins: [...options.plugins, openAPI()]
	});
	const schema = await auth.api.generateOpenAPISchema();
	// The only route that Better Auth leaves without a description.
	const { get, post } = schema.paths['/callback/{id}'] ?? {};
	for (const operation of [get, post]) {
		if (!operation) continue;
		operation.description = 'Google and Creasy send people back here to finish logging in';
	}
	return schema;
}

export const docs = new Elysia()
	.use(app)
	.get(`${path}/login.json`, { detail: { hide: true } }, describeLogin)
	.use(
		openapi({
			path,
			documentation: {
				info: {
					title: 'CreasyPhoto API',
					description: 'The API behind CreasyPhoto.',
					version: '0.0.0'
				},
				tags: [
					{ name: 'Albums', description: 'Albums that anyone can see' },
					{ name: 'Photos', description: 'The photos in those albums' },
					{ name: 'Favorites', description: 'The photos a person has marked with a heart' },
					{ name: 'System', description: 'Whether the service works' }
				]
			},
			scalar: {
				// The page runs this script from a CDN, so pin it.
				version: '1.89.0',
				// These send the document to Scalar's own service.
				showDeveloperTools: 'never',
				agent: { disabled: true },
				mcp: { disabled: true },
				telemetry: false,
				sources: [
					{ title: 'CreasyPhoto', url: `${path}/json` },
					{ title: 'Login (Better Auth)', url: `${path}/login.json` }
				]
			}
		})
	);
