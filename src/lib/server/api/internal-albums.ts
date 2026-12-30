import { Elysia, t } from 'elysia';
import { longestSlug, slugPattern } from '../../slug';
import { isSlugFree, listTags, suggestSlug } from '../album-edit';
import { listAllCategories, listStudioAlbums } from '../albums';
import { createDb } from '../db';
import { warmUpPhoto } from '../download';
import { afterwards, finish, getEnv } from '../env';
import { cleanUp, deleteAlbum } from '../remove';
import { getStudioAlbum, listStudioPhotos } from '../studio';
import { albumStorage } from '../upload';
import { photoSort, text, textOrNull } from './fields';
import { problem } from './problem';
import { found, onlyOwn, requireAlbum, requireStudio } from './request';

const params = t.Object({
	album: t.String({ maxLength: 200, description: 'Slug or ID of the album' })
});
const loginNeeded = problem('Nobody is logged in');
const notHere = problem('The person may not do this in this album, or the account is suspended');
const noStudio = problem(
	'The person has no album to look after and may not make one, or the account is suspended'
);
const visibility = t.UnionEnum(['hide', 'unlist', 'publish'], {
	description:
		'`hide` for staff and the people who look after it, `unlist` for everyone with the link, `publish` for everyone'
});
const noAlbum = problem('There is no such album');
const noDatabase = problem('The database cannot be reached');
const bytesOrNull = (description: string) => t.Union([t.Integer(), t.Null()], { description });

const db = () => createDb(getEnv().DB);

/** What the studio needs and no other app should have. */
export const internalAlbums = new Elysia()
	.get(
		'/albums',
		{
			detail: {
				summary: 'List all albums for the studio',
				description:
					'With the hidden and unlisted ones, the one that was made last first. Staff get every album, and other people only those they made or help with.',
				tags: ['Studio']
			},
			query: t.Object({
				q: t.Optional(
					t.String({
						maxLength: 100,
						description:
							'Words to look for, as in the public list. An album must match all of them.'
					})
				),
				page: t.Optional(
					t.Integer({ minimum: 1, maximum: 10_000, description: 'Page to show, 1 if left out' })
				)
			}),
			response: {
				200: t.Object(
					{
						albums: t.Array(
							t.Object({
								id: text('ID of the album'),
								name: text('Name of the album'),
								nameEn: textOrNull('Name in English, or null if it has none'),
								date: textOrNull('Date of the event as YYYY-MM-DD, or null if it has none'),
								visibility,
								photos: t.Integer({ description: 'How many photos are ready to view' }),
								coverUrl: textOrNull('Address of the cover picture, or null if there is none')
							}),
							{ description: 'The albums on this page' }
						),
						total: t.Integer({ description: 'How many albums match, on all pages together' }),
						pages: t.Integer({ description: 'How many pages there are. 0 when nothing matches.' })
					},
					{ description: 'One page of albums' }
				),
				401: loginNeeded,
				403: noStudio,
				422: problem('A query value is too long or has the wrong form'),
				500: noDatabase
			}
		},
		async ({ query }) => listStudioAlbums(db(), await requireStudio(), query)
	)
	.get(
		'/albums/:album',
		{
			detail: {
				summary: 'Show everything about an album that can be changed',
				description:
					'Unlike the public route, it has the sections without photos and who can see the album. For staff, and the owner and the helpers of the album.',
				tags: ['Studio']
			},
			params,
			response: {
				200: t.Object(
					{
						id: text('ID that never changes'),
						slug: text('Name in the URL, as in `/album/<slug>`'),
						name: text('Name of the album'),
						nameEn: textOrNull('Name in English, or null if it has none'),
						description: textOrNull('What the album is about, or null'),
						descriptionEn: textOrNull('The description in English, or null'),
						date: textOrNull('Date of the event as YYYY-MM-DD, or null'),
						category: textOrNull('Slug of the category, or null'),
						visibility,
						faceSearch: t.Union([t.Boolean(), t.Null()], {
							description:
								'Whether people can look for photos by a face, or null when this site cannot do that'
						}),
						coverUrl: textOrNull('Address of the cover picture, or null if there is none'),
						logoUrl: textOrNull("Address of the album's own logo, or null if it has none"),
						storage: t.UnionEnum(['active', 'reconnect', 'disconnected'], {
							description: 'Photos can only be uploaded while the storage is `active`'
						}),
						ownStorage: t.Boolean({
							description:
								'Whether the storage belongs to the person who asks, who can connect it again'
						}),
						canEdit: t.Boolean({
							description: 'Whether the person who asks may change the details of the album'
						}),
						canManage: t.Boolean({
							description:
								'Whether they may also delete it, invite people, change who sees it and turn off the search by face'
						}),
						canOpenFaces: t.Boolean({
							description: 'Whether they may also turn on the search by face'
						}),
						isHelper: t.Boolean({ description: 'Whether they were invited to the album' }),
						photos: t.Integer({ description: 'How many photos are ready to view' }),
						unsorted: t.Integer({ description: 'How many of them are in no section' }),
						tags: t.Array(t.String(), { description: 'Names of the tags' }),
						sections: t.Array(
							t.Object({
								slug: text('Slug of the section, which never changes'),
								name: text('Name of the section'),
								nameEn: textOrNull('Name in English, or null if it has none'),
								photos: t.Integer({ description: 'How many photos are in it' })
							}),
							{ description: 'The sections, in order' }
						)
					},
					{ description: 'The album' }
				),
				401: loginNeeded,
				403: notHere,
				404: noAlbum,
				422: problem('The slug or ID is too long'),
				500: noDatabase
			}
		},
		async ({ params }) => {
			const { user, id, part } = await requireAlbum('albums:read_hidden', params.album);
			return found(await getStudioAlbum(db(), id, user, part));
		}
	)
	.get(
		'/albums/:album/photos',
		{
			detail: {
				summary: 'List the photos of an album for sorting them',
				description:
					'The newest first unless `sort` says otherwise, each with the sections it is in. Ask for more with `after`. For staff, and the owner and the helpers of the album.',
				tags: ['Studio']
			},
			params,
			query: t.Object({
				section: t.Optional(
					t.String({ maxLength: 200, description: 'Slug of the only section to show' })
				),
				unsorted: t.Optional(
					t.Boolean({ description: 'Only photos that are in no section, when true' })
				),
				sort: t.Optional(photoSort),
				after: t.Optional(
					t.String({
						maxLength: 200,
						description: 'The `next` of the answer before this one, which had the same `sort`'
					})
				),
				limit: t.Optional(
					t.Integer({ minimum: 1, maximum: 500, description: 'Photos to send, 60 if left out' })
				)
			}),
			response: {
				200: t.Object(
					{
						photos: t.Array(
							t.Object({
								id: text('ID of the photo'),
								name: text('Name of the file'),
								thumbUrl: textOrNull('Address of the small copy'),
								takenAt: text('When it was taken, in ISO 8601'),
								canDelete: t.Boolean({
									description:
										'Whether the person who asks may delete it. Helpers delete only what they added.'
								}),
								sections: t.Array(t.String(), { description: 'Slugs of the sections it is in' })
							}),
							{ description: 'The photos' }
						),
						next: textOrNull('Send this as `after` for the photos that follow. Null at the end.'),
						total: t.Integer({ description: 'How many photos match in all' })
					},
					{ description: 'Some of the photos' }
				),
				401: loginNeeded,
				403: notHere,
				404: noAlbum,
				422: problem('A value is too long or has the wrong form'),
				500: noDatabase
			}
		},
		async ({ params, query }) => {
			const { user, id, part } = await requireAlbum('albums:read_hidden', params.album);
			return found(await listStudioPhotos(db(), id, { ...query, onlyOf: onlyOwn(user, part) }));
		}
	)
	.get(
		'/categories',
		{
			detail: {
				summary: 'List every category',
				description: 'Also those that no album has. For everyone who has the studio.',
				tags: ['Studio']
			},
			response: {
				200: t.Object(
					{
						categories: t.Array(
							t.Object({
								slug: text('Send this as `category` when changing an album'),
								name: text('Name of the category'),
								nameEn: textOrNull('Name in English, or null if it has none')
							}),
							{ description: 'The categories, in order' }
						)
					},
					{ description: 'Every category' }
				),
				401: loginNeeded,
				403: noStudio,
				500: noDatabase
			}
		},
		async () => {
			await requireStudio();
			return { categories: await listAllCategories(db()) };
		}
	)
	.get(
		'/album-slug',
		{
			detail: {
				summary: 'Check or suggest a slug',
				description:
					'With `slug`, tells whether an album may have it. With `name`, makes a free one from the name. For everyone who has the studio.',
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
				403: noStudio,
				422: problem('A value is too long, or the slug has the wrong form'),
				500: noDatabase
			}
		},
		async ({ query: { slug, name = '', album } }) => {
			await requireStudio();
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
				description:
					'For suggestions while typing. Includes tags that no album has. For everyone who has the studio.',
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
				403: noStudio,
				500: noDatabase
			}
		},
		async () => {
			await requireStudio();
			return { tags: await listTags(db()) };
		}
	)
	.get(
		'/albums/:album/storage',
		{
			detail: {
				summary: "Show how full an album's storage is",
				description:
					'For the warning before an upload that does not fit. For staff, and the owner and the helpers of the album.',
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
							'Bytes in use, with files that are not ours. Null if the provider does not say, or cannot be reached.'
						),
						total: bytesOrNull(
							'Bytes that fit in all. Null if the provider does not say, or cannot be reached.'
						),
						uploadsAtOnce: t.Integer({ description: 'How many photos to send at the same time' })
					},
					{ description: 'The storage of the person who made the album' }
				),
				401: loginNeeded,
				403: notHere,
				404: noAlbum,
				422: problem('The slug or ID is too long'),
				500: noDatabase
			}
		},
		async ({ params }) => {
			const { id: album } = await requireAlbum('photos:upload', params.album);
			return found(await albumStorage(db(), album));
		}
	)
	.post(
		'/albums/:album/photos/:photo/warm-up',
		{
			detail: {
				summary: 'Make the first download of a photo fast',
				description:
					'Some storages are slow the first time that they hand over a file. This has the original read once, so that nobody has to wait for that later. Answers when it is done, which can take a minute. Send it after an upload, and ignore a failure: the photo can still be downloaded. For staff, and the owner and the helpers of the album.',
				tags: ['Studio']
			},
			params: t.Object({
				...params.properties,
				photo: t.String({ maxLength: 100, description: 'ID of the photo' })
			}),
			response: {
				204: t.Void({ description: 'The original was read, or its storage does not need it' }),
				401: loginNeeded,
				403: notHere,
				404: problem('There is no such album, or no such photo in it that is ready'),
				422: problem('A value is too long'),
				500: problem('The database or the storage of the album cannot be reached')
			}
		},
		async ({ params, status }) => {
			const { id: album } = await requireAlbum('photos:upload', params.album);
			found(await finish(warmUpPhoto(db(), album, params.photo)));
			return status(204, undefined);
		}
	)
	.delete(
		'/albums/:album',
		{
			detail: {
				summary: 'Delete an album',
				description:
					'Deletes the album and every photo in it that is in no other album, with the originals. There is no way back. For admins and the owner of the album, and never open to API tokens.',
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
				403: notHere,
				404: noAlbum,
				409: problem('`name-does-not-match`: this is not the name of the album'),
				422: problem('A value is missing or too long'),
				500: noDatabase
			}
		},
		async ({ params, body }) => {
			const { id: album } = await requireAlbum('albums:manage', params.album);
			const result = found(await deleteAlbum(db(), album, body.name));
			afterwards(() => cleanUp(db()));
			return result;
		}
	);
