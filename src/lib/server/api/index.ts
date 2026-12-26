import { Elysia, t } from 'elysia';
import { albumSorts } from '../../album-sort';
import { listAlbums, listCategories, listYears } from '../albums';
import { createAuth } from '../auth';
import { createDb } from '../db';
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
						database: t.Literal('ok', { description: 'The database answered' }),
						storage: t.Literal('ok', { description: 'The file storage answered' })
					},
					{ description: 'The database and the file storage both answered' }
				),
				500: problem('The database or the file storage cannot be reached')
			}
		},
		() => checkHealth(getEnv())
	)
	.get(
		'/v1/albums',
		{
			detail: {
				summary: 'List published albums',
				description:
					'One page at a time, newest first unless `sort` says otherwise. Hidden and unlisted albums are never included, whoever asks.',
				tags: ['Albums']
			},
			query: t.Object({
				q: t.Optional(
					t.String({
						maxLength: 100,
						description:
							'Words to look for in the name, slug, description, category and tags, in Thai and in English. An album must match all of them.'
					})
				),
				category: t.Optional(
					t.String({ maxLength: 100, description: 'Slug of the category to show' })
				),
				year: t.Optional(
					t.Integer({
						minimum: 2000,
						maximum: 2999,
						description:
							'Year (AD) in which the album was posted, in Thai time. Not the year of the event.'
					})
				),
				sort: t.Optional(
					t.UnionEnum(albumSorts, {
						description:
							'`newest` or `oldest` by the date of the event, or `photos` for the most photos first. `newest` if left out.'
					})
				),
				page: t.Optional(
					t.Integer({
						minimum: 1,
						maximum: 10_000,
						description: 'Page to show, starting at 1, which is also used if left out'
					})
				),
				limit: t.Optional(
					t.Integer({ minimum: 1, maximum: 50, description: 'Albums per page, 12 if left out' })
				)
			}),
			response: {
				200: t.Object(
					{
						albums: t.Array(
							t.Object({
								slug: t.String({ description: 'Name in the URL, as in `/album/<slug>`' }),
								name: t.String({ description: 'Name of the album' }),
								nameEn: t.Union([t.String(), t.Null()], {
									description: 'Name in English, or null if it has none. Show `name` then.'
								}),
								description: t.Union([t.String(), t.Null()], {
									description: 'What the album is about, as plain text, or null if it has none'
								}),
								descriptionEn: t.Union([t.String(), t.Null()], {
									description:
										'The description in English, or null if it has none. Show `description` then.'
								}),
								date: t.Union([t.String(), t.Null()], {
									description: 'Date of the event as YYYY-MM-DD, or null if it has none'
								}),
								photos: t.Integer({ description: 'How many photos are ready to view' }),
								coverUrl: t.Union([t.String(), t.Null()], {
									description: 'Address of the cover picture, or null if there is none yet'
								}),
								logoUrl: t.Union([t.String(), t.Null()], {
									description: "Address of the album's own logo, or null if it has none"
								})
							}),
							{ description: 'The albums on this page' }
						),
						total: t.Integer({ description: 'How many albums match, on all pages together' }),
						pages: t.Integer({ description: 'How many pages there are. 0 when nothing matches.' })
					},
					{
						description:
							'One page of albums. Empty when nothing matches or `page` is past the last one.'
					}
				),
				422: problem('A query value is too long or has the wrong form'),
				500: problem('The database cannot be reached')
			}
		},
		({ query }) => listAlbums(createDb(getEnv().DB), query)
	)
	.get(
		'/v1/album-years',
		{
			detail: {
				summary: 'List the years albums were posted',
				description:
					'Latest first. Leaves out years in which no album was posted that is published now.',
				tags: ['Albums']
			},
			response: {
				200: t.Object(
					{
						years: t.Array(
							t.Integer({ description: 'Year (AD). Send this as `year` when listing albums.' }),
							{ description: 'The years, in Thai time' }
						)
					},
					{ description: 'Every year with at least one published album' }
				),
				500: problem('The database cannot be reached')
			}
		},
		async () => ({ years: await listYears(createDb(getEnv().DB)) })
	)
	.get(
		'/v1/categories',
		{
			detail: {
				summary: 'List categories',
				description:
					'In the order set by the admins. Leaves out categories that have no published album.',
				tags: ['Albums']
			},
			response: {
				200: t.Object(
					{
						categories: t.Array(
							t.Object({
								slug: t.String({ description: 'Send this as `category` when listing albums' }),
								name: t.String({ description: 'Name of the category' }),
								nameEn: t.Union([t.String(), t.Null()], {
									description: 'Name in English, or null if it has none. Show `name` then.'
								})
							}),
							{ description: 'The categories' }
						)
					},
					{ description: 'Every category with at least one published album' }
				),
				500: problem('The database cannot be reached')
			}
		},
		async () => ({ categories: await listCategories(createDb(getEnv().DB)) })
	)
	// Better Auth describes its own routes. docs.ts shows them as a separate document.
	.all('/auth/*', { parse: 'none', detail: { hide: true } }, ({ request }) =>
		createAuth(getEnv(), {
			creasy: new URL(request.url).pathname === '/api/auth/callback/creasy'
		}).handler(request)
	);

export type Api = typeof app;
