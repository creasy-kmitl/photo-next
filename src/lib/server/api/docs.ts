// API docs at /api/openapi. Only the dev server loads this file, so production has no docs page.
import { openapi, toOpenAPISchema } from '@elysia/openapi';
import { betterAuth } from 'better-auth';
import { openAPI } from 'better-auth/plugins/open-api';
import { Elysia, type AnyElysia } from 'elysia';
import { createAuth } from '../auth';
import { getEnv } from '../env';
import { app as api, versions } from './index';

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

const tags = [
	{ name: 'Albums', description: 'Finding, showing, making and changing albums' },
	{ name: 'Photos', description: 'The photos in those albums' },
	{ name: 'Sections', description: 'Groups of photos inside one album' },
	{ name: 'Favorites', description: 'The photos a person has marked with a heart' },
	{ name: 'Faces', description: 'Finding photos of a person by a face' },
	{ name: 'Helpers', description: 'The people who were invited to help with an album' },
	{ name: 'Requests', description: 'Asking to make albums, and how many someone may have' },
	{ name: 'Studio', description: 'What only the studio needs' },
	{ name: 'Profile', description: 'The account of the person who sends the request' },
	{ name: 'People', description: 'Roles, suspensions and appeals, for admins' },
	{ name: 'Categories and tags', description: 'The names that albums are sorted under' },
	{ name: 'System', description: 'Whether the service works' }
];

/** The document of one part of the API, such as `v1`, with only the routes under `/api/<part>`. */
export function describePart(api: AnyElysia, part: string, description: string) {
	const { paths, components } = toOpenAPISchema(api, {
		paths: new RegExp(`^(?!/api/${part}/)`)
	});
	const used = Object.values(paths).flatMap((path) =>
		Object.values(path as Record<string, { tags?: string[] }>).flatMap((route) => route.tags ?? [])
	);
	return {
		openapi: '3.1.2',
		info: { title: `CreasyPhoto API ${part}`, description, version: part },
		tags: tags.filter(({ name }) => used.includes(name)),
		paths,
		components
	};
}

const latest = versions.at(-1);

const parts = [
	...versions.toReversed().map((version) => ({
		part: version,
		title: version === latest ? `${version} (latest)` : version,
		description: 'For our own web app now, and for other apps later.'
	})),
	{
		part: 'internal',
		title: 'Internal',
		description: 'Only for our own web app. It has no versions and can change at any time.'
	}
];

const app = new Elysia()
	.use(api)
	.get(`${path}/login.json`, { detail: { hide: true } }, describeLogin);
for (const { part, description } of parts) {
	app.get(`${path}/${part}.json`, { detail: { hide: true } }, () =>
		describePart(api, part, description)
	);
}

export const docs = app.use(
	openapi({
		path,
		// The plugin always makes a document of its own, at /json. It holds every part together.
		documentation: {
			info: { title: 'CreasyPhoto API', description: 'Every version together.', version: '0.0.0' },
			tags
		},
		scalar: {
			// The page runs this script from a CDN, so pin it.
			version: '1.89.0',
			// These send the document to Scalar's own service.
			showDeveloperTools: 'never',
			agent: { disabled: true },
			mcp: { disabled: true },
			telemetry: false,
			// The first one is what the page opens with.
			sources: [
				...parts.map(({ part, title }) => ({ title, url: `${path}/${part}.json` })),
				{ title: 'Login (Better Auth)', url: `${path}/login.json` }
			]
		}
	})
);
