import { Elysia, t } from 'elysia';
import { longestSlug, slugPattern } from '../../slug';
import { isSlugFree, listTags, suggestSlug } from '../album-edit';
import { createDb } from '../db';
import { afterwards, getEnv } from '../env';
import { cleanUp, deleteAlbum } from '../remove';
import { albumStorage } from '../upload';
import { text, textOrNull } from './fields';
import { problem } from './problem';
import { found, requireScope } from './request';

const params = t.Object({
	album: t.String({ maxLength: 200, description: 'Slug or ID of the album' })
});
const loginNeeded = problem('Nobody is logged in');
const notAdmin = problem('The person is not an admin, or the account is suspended');
const noAlbum = problem('There is no such album');
const noDatabase = problem('The database cannot be reached');
const bytesOrNull = (description: string) => t.Union([t.Integer(), t.Null()], { description });

const db = () => createDb(getEnv().DB);

/** What the studio needs and no other app should have. */
export const internalAlbums = new Elysia()
	.get(
		'/album-slug',
		{
			detail: {
				summary: 'Check or suggest a slug',
				description:
					'With `slug`, tells whether an album may have it. With `name`, makes a free one from the name. For admins.',
				tags: ['Studio']
			},
			query: t.Object({
				slug: t.Optional(
					t.String({ pattern: slugPattern, maxLength: longestSlug, description: 'Slug to check' })
				),
				name: t.Optional(
					t.String({ maxLength: 120, description: 'Name of a new album. Ignored with `slug`.' })
				),
				album: t.Optional(
					t.String({
						maxLength: 100,
						description: 'ID of the album that wants the slug, so that its own slug counts as free'
					})
				)
			}),
			response: {
				200: t.Object(
					{
						slug: text('The slug that was checked or made'),
						free: t.Boolean({ description: 'Whether the album may have it' })
					},
					{ description: 'The answer for now. Someone else can still take the slug first.' }
				),
				401: loginNeeded,
				403: notAdmin,
				422: problem('A value is too long, or the slug has the wrong form'),
				500: noDatabase
			}
		},
		async ({ query: { slug, name = '', album } }) => {
			requireScope('albums:write');
			return slug
				? { slug, free: await isSlugFree(db(), slug, album) }
				: { slug: await suggestSlug(db(), name), free: true };
		}
	)
	.get(
		'/tags',
		{
			detail: {
				summary: 'List every tag',
				description: 'For suggestions while typing. Includes tags that no album has. For admins.',
				tags: ['Studio']
			},
			response: {
				200: t.Object(
					{
						tags: t.Array(
							t.Object({
								slug: text('Name of the tag for use in addresses'),
								name: text('Name of the tag'),
								nameEn: textOrNull('Name in English, or null if it has none')
							}),
							{ description: 'The tags, by name' }
						)
					},
					{ description: 'Every tag' }
				),
				401: loginNeeded,
				403: notAdmin,
				500: noDatabase
			}
		},
		async () => {
			requireScope('albums:write');
			return { tags: await listTags(db()) };
		}
	)
	.get(
		'/albums/:album/storage',
		{
			detail: {
				summary: "Show how full an album's storage is",
				description: 'For the warning before an upload that does not fit. For staff.',
				tags: ['Studio']
			},
			params,
			response: {
				200: t.Object(
					{
						photos: t.Integer({
							description: 'Bytes of the photos that we keep in this storage, of all albums'
						}),
						used: bytesOrNull(
							'Bytes in use, with files that are not ours. Null if the provider does not say.'
						),
						total: bytesOrNull('Bytes that fit in all. Null if the provider does not say.'),
						uploadsAtOnce: t.Integer({ description: 'How many photos to send at the same time' })
					},
					{ description: 'The storage of the person who made the album' }
				),
				401: loginNeeded,
				403: problem('The person is not staff, or the account is suspended'),
				404: noAlbum,
				422: problem('The slug or ID is too long'),
				500: problem('The database or the storage cannot be reached')
			}
		},
		async ({ params }) => {
			requireScope('photos:upload');
			return found(await albumStorage(db(), params.album));
		}
	)
	.delete(
		'/albums/:album',
		{
			detail: {
				summary: 'Delete an album',
				description:
					'Deletes the album and every photo in it that is in no other album, with the originals. There is no way back. For admins, and never open to API tokens.',
				tags: ['Studio']
			},
			params,
			body: t.Object({
				name: t.String({
					maxLength: 200,
					description: 'The name of the album, typed by the person to confirm'
				})
			}),
			response: {
				200: t.Object(
					{ deleted: t.Integer({ description: 'How many photos were deleted with it' }) },
					{ description: 'The album is gone' }
				),
				401: loginNeeded,
				403: notAdmin,
				404: noAlbum,
				409: problem('`name-does-not-match`: this is not the name of the album'),
				422: problem('A value is missing or too long'),
				500: noDatabase
			}
		},
		async ({ params, body }) => {
			requireScope('albums:write');
			const result = found(await deleteAlbum(db(), params.album, body.name));
			afterwards(() => cleanUp(db()));
			return result;
		}
	);
