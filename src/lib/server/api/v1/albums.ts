import { Elysia, t } from 'elysia';
import { albumSorts } from '../../../album-sort';
import { getAlbum } from '../../album';
import { listAlbums, listCategories, listYears } from '../../albums';
import { createDb } from '../../db';
import { getEnv, getUser } from '../../env';
import { text, textOrNull } from '../fields';
import { problem } from '../problem';
import { found, seeHidden } from '../request';

export const albumParams = t.Object({
	album: t.String({ maxLength: 200, description: 'Slug or ID of the album' })
});

/** The same words for both reasons, so that nobody can tell a hidden album from a missing one. */
const noAlbum = problem('There is no such album, or it is hidden and only staff can see it');

export const albums = new Elysia()
	.get(
		'/albums',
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
								coverBlurUrl: t.Union([t.String(), t.Null()], {
									description:
										'A few pixels of the cover as a `data:` address, to show until it is here, or null if there are none'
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
		'/album-years',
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
		'/categories',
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
	.get(
		'/albums/:album',
		{
			detail: {
				summary: 'Show one album',
				description:
					'The album and its sections, without the photos. Unlisted albums are included, because knowing the slug or ID is what gives access. Hidden albums are only for staff.',
				tags: ['Albums']
			},
			params: albumParams,
			response: {
				200: t.Object(
					{
						id: text('ID that never changes. Use it for links that must keep working.'),
						slug: text('Name in the URL, as in `/album/<slug>`. Admins can change it.'),
						name: text('Name of the album'),
						nameEn: textOrNull('Name in English, or null if it has none. Show `name` then.'),
						description: textOrNull(
							'What the album is about, as plain text, or null if it has none'
						),
						descriptionEn: textOrNull(
							'The description in English, or null if it has none. Show `description` then.'
						),
						date: textOrNull('Date of the event as YYYY-MM-DD, or null if it has none'),
						photos: t.Integer({ description: 'How many photos are ready to view' }),
						favorites: t.Integer({
							description:
								'How many of them are favorites of the person who asks. 0 when nobody is logged in.'
						}),
						coverUrl: textOrNull('Address of the cover picture, or null if there is none yet'),
						logoUrl: textOrNull("Address of the album's own logo, or null if it has none"),
						hidden: t.Boolean({
							description:
								'Whether only staff can see the album. Do not hand out links to it then, because they lead nowhere for anyone else.'
						}),
						listed: t.Boolean({
							description:
								'Whether the album is in lists and search. When it is not, keep links to it out of public places.'
						}),
						faceSearch: t.Boolean({
							description: 'Whether people who are logged in can look for photos in it by a face'
						}),
						canEdit: t.Boolean({
							description: 'Whether the person who asks can open the album in the studio'
						}),
						category: t.Union(
							[
								t.Object({
									slug: text('Send this as `category` when listing albums'),
									name: text('Name of the category'),
									nameEn: textOrNull('Name in English, or null if it has none')
								}),
								t.Null()
							],
							{ description: 'The kind of event, or null if none was chosen' }
						),
						tags: t.Array(
							t.Object({
								slug: text('Name of the tag for use in addresses'),
								name: text('Name of the tag'),
								nameEn: textOrNull('Name in English, or null if it has none')
							}),
							{ description: 'The labels on the album' }
						),
						sections: t.Array(
							t.Object({
								slug: text("Send this as `section` when listing the album's photos"),
								name: text('Name of the section'),
								nameEn: textOrNull('Name in English, or null if it has none'),
								photos: t.Integer({ description: 'How many photos in it are ready to view' }),
								thumbUrl: textOrNull(
									'Address of a small copy of the earliest photo in it, or null if there is none'
								)
							}),
							{
								description:
									'Groups of photos, in the order set by the staff. Leaves out empty ones. A photo can be in several or in none.'
							}
						)
					},
					{ description: 'The album' }
				),
				404: noAlbum,
				422: problem('The slug or ID is too long'),
				500: problem('The database cannot be reached')
			}
		},
		async ({ params }) =>
			found(await getAlbum(createDb(getEnv().DB), params.album, seeHidden(), getUser()?.id))
	);
