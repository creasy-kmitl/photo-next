import { Elysia, HTTPError, NotFound, t } from 'elysia';
import { albumSorts } from '../../album-sort';
import { mostPhotosInZip } from '../../download-photos';
import { canSeeHidden } from '../access';
import { getAlbum, getPhoto, listPhotos, setFavorite } from '../album';
import { listAlbums, listCategories, listYears } from '../albums';
import { createAuth } from '../auth';
import { createDb } from '../db';
import { downloadPhoto, downloadPhotos } from '../download';
import { getEnv, getUser } from '../env';
import { checkHealth } from '../health';
import { problem } from './problem';

const text = (description: string) => t.String({ description });
const textOrNull = (description: string) => t.Union([t.String(), t.Null()], { description });
const pixels = (description: string) => t.Union([t.Integer(), t.Null()], { description });

const albumParams = t.Object({
	album: t.String({ maxLength: 200, description: 'Slug or ID of the album' })
});
const photoParams = t.Object({
	photo: t.String({ maxLength: 100, description: 'ID of the photo' })
});

/** The same words for both reasons, so that nobody can tell a hidden album from a missing one. */
const noAlbum = problem('There is no such album, or it is hidden and only staff can see it');
const noPhoto = problem('There is no such photo, or it is only in hidden albums');

const loginNeeded = problem('Nobody is logged in');
const suspended = problem('The account is suspended');
const favoriteState = (description: string) =>
	t.Object(
		{ favorite: t.Boolean({ description: 'Whether the photo is a favorite now' }) },
		{ description }
	);

const seeHidden = () => canSeeHidden(getUser());

class LoginNeeded extends HTTPError.id('login-needed', 401) {}
class Suspended extends HTTPError.id('account-suspended', 403) {}

/** The ID of the person who sent the request. Answers 401 or 403 if there is none who may do this. */
function requireUserId() {
	const user = getUser();
	if (!user) throw new LoginNeeded();
	if (user.suspendedAt) throw new Suspended();
	return user.id;
}

const markFavorite = async (photo: string, wanted: boolean) =>
	found(await setFavorite(createDb(getEnv().DB), photo, seeHidden(), requireUserId(), wanted));

/** Answers 404 for what is missing or hidden. */
function found<T>(value: T | undefined): T {
	if (value === undefined) throw new NotFound();
	return value;
}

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
	.get(
		'/v1/albums/:album',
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
									'Address of a small copy of its first photo, or null if there is none'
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
	)
	.get(
		'/v1/albums/:album/photos',
		{
			detail: {
				summary: "List an album's photos",
				description:
					'One page at a time, in the order they were taken. Only photos that are ready to view.',
				tags: ['Photos']
			},
			params: albumParams,
			query: t.Object({
				section: t.Optional(
					t.String({
						maxLength: 200,
						description: 'Slug of the section to show. Every photo in the album if left out.'
					})
				),
				favorites: t.Optional(
					t.Boolean({
						description:
							'`true` to show only the favorites of the person who asks, who must be logged in'
					})
				),
				photo: t.Optional(
					t.String({
						maxLength: 100,
						description: 'ID of a photo. Shows the page that has it, and ignores `page`.'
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
					t.Integer({ minimum: 1, maximum: 100, description: 'Photos per page, 60 if left out' })
				)
			}),
			response: {
				200: t.Object(
					{
						photos: t.Array(
							t.Object({
								id: text('ID of the photo'),
								width: pixels('Width of the original in pixels, or null if unknown'),
								height: pixels('Height of the original in pixels, or null if unknown'),
								thumbUrl: textOrNull('Address of a small copy, for lists'),
								previewUrl: textOrNull('Address of a larger copy, for full screen'),
								uploader: t.Union(
									[
										t.Object({
											name: text('Name to show'),
											avatarUrl: textOrNull(
												'Address of the profile picture, or null if there is none'
											)
										}),
										t.Null()
									],
									{
										description: 'Who uploaded it, or null if that person does not want to be shown'
									}
								),
								favorite: t.Boolean({
									description:
										'Whether it is a favorite of the person who asks. `false` when nobody is logged in.'
								})
							}),
							{ description: 'The photos on this page' }
						),
						page: t.Integer({ description: 'The page this is' }),
						total: t.Integer({ description: 'How many photos match, on all pages together' }),
						pages: t.Integer({ description: 'How many pages there are. 0 without photos.' })
					},
					{
						description:
							'One page of photos. Empty when the section does not exist or `page` is past the last one.'
					}
				),
				401: problem('`favorites` is `true` and nobody is logged in'),
				403: problem('`favorites` is `true` and the account is suspended'),
				404: problem(
					'There is no such album, or it is hidden and only staff can see it, or `photo` is not among the photos asked for'
				),
				422: problem('A value is too long or has the wrong form'),
				500: problem('The database cannot be reached')
			}
		},
		async ({ params, query }) =>
			found(
				await listPhotos(
					createDb(getEnv().DB),
					params.album,
					seeHidden(),
					query,
					query.favorites ? requireUserId() : getUser()?.id
				)
			)
	)
	.get(
		'/v1/albums/:album/download',
		{
			detail: {
				summary: 'Download photos of an album as one ZIP',
				description:
					'Sends the originals in one ZIP that has the name of the album. Photos that are not in the album are left out. If an original cannot be opened, the ZIP has a text file that names it. Open to everyone who can see the album.',
				tags: ['Photos']
			},
			params: albumParams,
			query: t.Object({
				photos: t.String({
					pattern: `^[^,]{1,100}(,[^,]{1,100}){0,${mostPhotosInZip - 1}}$`,
					description: `IDs of the photos, with a comma between them. At most ${mostPhotosInZip}.`
				})
			}),
			response: {
				200: t.Any({ description: 'The ZIP, as `application/zip`' }),
				404: problem('There is no such album or it is hidden, or none of the photos is in it'),
				422: problem('There are no IDs, or too many, or one is too long'),
				500: problem('The database cannot be reached')
			}
		},
		async ({ params, query }) =>
			found(
				await downloadPhotos(
					createDb(getEnv().DB),
					params.album,
					query.photos.split(','),
					seeHidden()
				)
			)
	)
	.get(
		'/v1/photos/:photo',
		{
			detail: {
				summary: 'Show the details of a photo',
				description:
					'File, camera, place and uploader. Open to everyone who can see an album with this photo in it.',
				tags: ['Photos']
			},
			params: photoParams,
			response: {
				200: t.Object(
					{
						id: text('ID of the photo'),
						fileName: text('Name of the original file'),
						size: t.Integer({ description: 'Size of the original in bytes' }),
						width: pixels('Width of the original in pixels, or null if unknown'),
						height: pixels('Height of the original in pixels, or null if unknown'),
						takenAt: text(
							'When it was taken, as an ISO 8601 time in UTC. The upload time if the file does not say.'
						),
						camera: t.Object(
							{
								camera: t.Optional(text('Name of the camera')),
								lens: t.Optional(text('Name of the lens')),
								focalLength: t.Optional(t.Number({ description: 'Focal length in millimetres' })),
								aperture: t.Optional(t.Number({ description: 'The f-number, such as 2.8' })),
								exposure: t.Optional(
									t.Number({ description: 'Exposure time in seconds, such as 0.004' })
								),
								iso: t.Optional(t.Number({ description: 'ISO speed' }))
							},
							{ description: 'What the camera wrote in the file. Leaves out what is not there.' }
						),
						location: t.Union(
							[
								t.Object({
									latitude: t.Number({ description: 'Degrees north' }),
									longitude: t.Number({ description: 'Degrees east' })
								}),
								t.Null()
							],
							{ description: 'Where it was taken, or null if the file does not say' }
						),
						uploader: t.Union(
							[
								t.Object({
									name: text('Name to show'),
									username: textOrNull('Username, or null if none was chosen yet'),
									avatarUrl: textOrNull('Address of the profile picture, or null if there is none')
								}),
								t.Null()
							],
							{ description: 'Who uploaded it, or null if that person does not want to be shown' }
						)
					},
					{ description: 'The photo' }
				),
				404: noPhoto,
				422: problem('The ID is too long'),
				500: problem('The database cannot be reached')
			}
		},
		async ({ params }) => found(await getPhoto(createDb(getEnv().DB), params.photo, seeHidden()))
	)
	.get(
		'/v1/photos/:photo/download',
		{
			detail: {
				summary: 'Download the original of a photo',
				description:
					'Sends the file as it was uploaded, under its own name. Open to everyone who can see an album with this photo in it.',
				tags: ['Photos']
			},
			params: photoParams,
			response: {
				200: t.Any({ description: 'The file, in its own type, such as `image/jpeg`' }),
				404: noPhoto,
				422: problem('The ID is too long'),
				500: problem('The database or the place that keeps the originals cannot be reached')
			}
		},
		async ({ params }) =>
			found(await downloadPhoto(createDb(getEnv().DB), params.photo, seeHidden()))
	)
	.put(
		'/v1/photos/:photo/favorite',
		{
			detail: {
				summary: 'Add a photo to the favorites',
				description:
					'Puts the photo among the favorites of the person who asks. Nothing changes if it is there already.',
				tags: ['Favorites']
			},
			params: photoParams,
			response: {
				200: favoriteState('The photo is a favorite'),
				401: loginNeeded,
				403: suspended,
				404: noPhoto,
				422: problem('The ID is too long'),
				500: problem('The database cannot be reached')
			}
		},
		({ params }) => markFavorite(params.photo, true)
	)
	.delete(
		'/v1/photos/:photo/favorite',
		{
			detail: {
				summary: 'Take a photo out of the favorites',
				description:
					'Takes the photo out of the favorites of the person who asks. Nothing changes if it is not there.',
				tags: ['Favorites']
			},
			params: photoParams,
			response: {
				200: favoriteState('The photo is not a favorite'),
				401: loginNeeded,
				403: suspended,
				404: noPhoto,
				422: problem('The ID is too long'),
				500: problem('The database cannot be reached')
			}
		},
		({ params }) => markFavorite(params.photo, false)
	)
	// Better Auth describes its own routes. docs.ts shows them as a separate document.
	.all('/auth/*', { parse: 'none', detail: { hide: true } }, ({ request }) =>
		createAuth(getEnv(), {
			creasy: new URL(request.url).pathname === '/api/auth/callback/creasy'
		}).handler(request)
	);

export type Api = typeof app;
