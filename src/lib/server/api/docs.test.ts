import { toOpenAPISchema } from '@elysia/openapi';
import { Elysia, t, type AnyElysia } from 'elysia';
import { expect, test } from 'vitest';
import { withEnv } from '../env';
import { describePart, docs } from './docs';
import { app, versions } from './index';
import { photos } from './v1/photos';

type Schema = {
	description?: string;
	properties?: Record<string, Schema>;
	items?: Schema;
	anyOf?: Schema[];
};
type Content = Record<string, { schema?: Schema }>;
type Operation = {
	summary?: string;
	description?: string;
	tags?: string[];
	parameters?: { name: string; description?: string; schema?: Schema }[];
	requestBody?: { content?: Content };
	responses?: Record<string, { description?: string; content?: Content }>;
};

/** Every field of a schema that has no description, as a list of paths. */
const undescribed = (schema: Schema, at: string): string[] => [
	...Object.entries(schema.properties ?? {}).flatMap(([name, field]) => [
		...(field.description ? [] : [`${at}.${name}`]),
		...undescribed(field, `${at}.${name}`)
	]),
	...(schema.items ? undescribed(schema.items, `${at}[]`) : []),
	...(schema.anyOf ?? []).flatMap((option) => undescribed(option, at))
];

const fieldsIn = (content: Content | undefined, at: string) =>
	Object.values(content ?? {}).flatMap(({ schema }) => undescribed(schema ?? {}, at));

/**
 * What each route is missing, such as `GET /api/v1/albums: summary`.
 * When API tokens get scopes, check here that every route in a version names one.
 */
function missingDocs(api: AnyElysia) {
	const { paths } = toOpenAPISchema(api) as { paths: Record<string, Record<string, Operation>> };
	return Object.entries(paths).flatMap(([path, operations]) =>
		Object.entries(operations).flatMap(([method, operation]) => {
			const { summary, description, tags, parameters = [], requestBody, responses } = operation;
			const missing = [
				...(/^\/api\/(v\d+|internal)\//.test(path)
					? []
					: ['a version, or a place in /api/internal']),
				...(summary ? [] : ['summary']),
				...(description ? [] : ['description']),
				...(tags?.length ? [] : ['tags']),
				...(responses && Object.keys(responses).length ? [] : ['response']),
				...parameters
					.filter((parameter) => !(parameter.description ?? parameter.schema?.description))
					.map(({ name }) => `parameter ${name}`),
				...fieldsIn(requestBody?.content, 'body'),
				...Object.entries(responses ?? {}).flatMap(([status, response]) => [
					...(!response.description || response.description.startsWith('Response for status')
						? [`response ${status}`]
						: []),
					...fieldsIn(response.content, `response ${status}`)
				])
			];
			return [...new Set(missing)].map((what) => `${method.toUpperCase()} ${path}: ${what}`);
		})
	);
}

test('every API route is documented', () => {
	expect(missingDocs(app)).toEqual([]);
});

test('only the Better Auth routes are left out of the docs', () => {
	const documented = Object.keys(toOpenAPISchema(app).paths);
	const hidden = app.routes
		.map(({ path }) => path.replace(/:(\w+)/g, '{$1}'))
		.filter((path) => !documented.includes(path));

	expect([...new Set(hidden)]).toEqual(['/api/auth/*']);
});

test('the check notices a route without docs', () => {
	const bare = new Elysia()
		.get('/api/albums/:id', () => 'album')
		.post(
			'/api/v1/albums',
			{
				body: t.Object({ name: t.String() }),
				response: t.Object({ photos: t.Array(t.Object({ id: t.String() })) })
			},
			() => ({ photos: [] })
		);

	expect(missingDocs(bare)).toEqual([
		'GET /api/albums/{id}: a version, or a place in /api/internal',
		'GET /api/albums/{id}: summary',
		'GET /api/albums/{id}: description',
		'GET /api/albums/{id}: tags',
		'GET /api/albums/{id}: response',
		'GET /api/albums/{id}: parameter id',
		'POST /api/v1/albums: summary',
		'POST /api/v1/albums: description',
		'POST /api/v1/albums: tags',
		'POST /api/v1/albums: body.name',
		'POST /api/v1/albums: response 200',
		'POST /api/v1/albums: response 200.photos',
		'POST /api/v1/albums: response 200.photos[].id'
	]);
});

test('the list of versions has every version that has routes', () => {
	const used = app.routes.flatMap(({ path }) => /^\/api\/(v\d+)\//.exec(path)?.[1] ?? []);

	expect([...new Set(used)]).toEqual(versions);
});

test('a later version can keep some routes, change others and leave the first one as it is', async () => {
	const api = new Elysia({ prefix: '/api' })
		.use(new Elysia({ prefix: '/v1' }).use(photos).get('/albums', () => 'first'))
		.use(new Elysia({ prefix: '/v2' }).use(photos).get('/albums', () => 'second'));
	const get = (path: string) => api.handle(new Request(`http://localhost/api/${path}`));

	expect(await (await get('v1/albums')).text()).toBe('first');
	expect(await (await get('v2/albums')).text()).toBe('second');
	// Both have the route that they share, and it checks the query in both.
	for (const version of ['v1', 'v2']) {
		expect((await get(`${version}/albums/a/download?photos=`)).status).toBe(422);
		const paths = Object.keys(describePart(api, version, 'A version').paths);
		expect(paths).toContain(`/api/${version}/albums/{album}/download`);
		expect(paths.filter((path) => !path.startsWith(`/api/${version}/`))).toEqual([]);
	}
});

test('serves each version, our internal routes and the login routes as documents of their own', async () => {
	const env = {
		DB: {},
		BETTER_AUTH_URL: 'http://localhost:5173',
		BETTER_AUTH_SECRET: 'a-test-only-secret-that-is-long-enough'
	} as unknown as App.Platform['env'];
	const read = async (url: string) => {
		const response = await withEnv(env, () => docs.handle(new Request(`http://localhost${url}`)));
		return (await response.json<{ paths: Record<string, Record<string, Operation>> }>()).paths;
	};

	expect(Object.keys(await read('/api/openapi/internal.json'))).toEqual([
		'/api/internal/health',
		'/api/internal/albums',
		'/api/internal/albums/{album}',
		'/api/internal/albums/{album}/photos',
		'/api/internal/categories',
		'/api/internal/album-slug',
		'/api/internal/tags',
		'/api/internal/albums/{album}/storage',
		'/api/internal/albums/{album}/photos/{photo}/warm-up',
		'/api/internal/face-search',
		'/api/internal/albums/{album}/photos/{photo}/faces',
		'/api/internal/albums/{album}/faces',
		'/api/internal/albums/{album}/helpers',
		'/api/internal/albums/{album}/helpers/{person}',
		'/api/internal/profile/username',
		'/api/internal/profile',
		'/api/internal/profile/appeal',
		'/api/internal/profile/picture',
		'/api/internal/people',
		'/api/internal/people/appeals',
		'/api/internal/people/history',
		'/api/internal/people/{person}',
		'/api/internal/people/{person}/role',
		'/api/internal/people/{person}/album-limit',
		'/api/internal/people/{person}/suspension',
		'/api/internal/people/{person}/appeal/refuse',
		'/api/internal/creator-request',
		'/api/internal/creator-requests',
		'/api/internal/creator-requests/{request}/approve',
		'/api/internal/creator-requests/{request}/refuse',
		'/api/internal/labels',
		'/api/internal/labels/{kind}',
		'/api/internal/labels/{kind}/{id}'
	]);
	expect(Object.keys(await read('/api/openapi/v1.json'))).toEqual([
		'/api/v1/albums',
		'/api/v1/album-years',
		'/api/v1/categories',
		'/api/v1/albums/{album}',
		'/api/v1/albums/{album}/photos',
		'/api/v1/albums/{album}/download',
		'/api/v1/photos/{photo}',
		'/api/v1/photos/{photo}/download',
		'/api/v1/photos/{photo}/favorite',
		'/api/v1/albums/{album}/cover',
		'/api/v1/albums/{album}/logo',
		'/api/v1/albums/{album}/sections',
		'/api/v1/albums/{album}/sections/{section}',
		'/api/v1/albums/{album}/sections/{section}/photos',
		'/api/v1/albums/{album}/photos/{photo}/copies',
		'/api/v1/albums/{album}/photos/{photo}/jpeg'
	]);

	const login = await read('/api/openapi/login.json');
	expect(Object.keys(login)).toContain('/sign-in/social');
	expect(Object.keys(login).filter((path) => /password|email/.test(path))).toEqual([]);
	const bare = Object.entries(login).filter(([, operations]) =>
		Object.values(operations).some(({ summary, description }) => !(summary ?? description))
	);
	expect(bare).toEqual([]);
});
