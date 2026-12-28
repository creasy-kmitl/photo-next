import { Elysia, t } from 'elysia';
import { mostPhotosInZip } from '../../../download-photos';
import { getPhoto, listPhotos, setFavorite } from '../../album';
import { createDb } from '../../db';
import { downloadPhoto, downloadPhotos } from '../../download';
import { getEnv, getUser } from '../../env';
import { photoSort, text, textOrNull } from '../fields';
import { problem } from '../problem';
import { found, requireUserId, seeHidden } from '../request';
import { albumParams } from './albums';

const pixels = (description: string) => t.Union([t.Integer(), t.Null()], { description });

const photoParams = t.Object({
	photo: t.String({ maxLength: 100, description: 'ID of the photo' })
});

/** The same words for both reasons, so that nobody can tell a photo in a hidden album from a missing one. */
const noPhoto = problem('There is no such photo, or it is only in hidden albums');

const loginNeeded = problem('Nobody is logged in');
const suspended = problem('The account is suspended');
const favoriteState = (description: string) =>
	t.Object(
		{ favorite: t.Boolean({ description: 'Whether the photo is a favorite now' }) },
		{ description }
	);

const markFavorite = async (photo: string, wanted: boolean) =>
	found(await setFavorite(createDb(getEnv().DB), photo, seeHidden(), requireUserId(), wanted));

export const photos = new Elysia()
	.get(
		'/albums/:album/photos',
		{
			detail: {
				summary: "List an album's photos",
				description:
					'One page at a time, the newest first unless `sort` says otherwise. Only photos that are ready to view.',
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
				sort: t.Optional(photoSort),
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
								blurUrl: textOrNull(
									'A few pixels of the photo as a `data:` address, to show until a copy is here, or null if there are none'
								),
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
		'/albums/:album/download',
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
		'/photos/:photo',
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
		'/photos/:photo/download',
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
		'/photos/:photo/favorite',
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
		'/photos/:photo/favorite',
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
	);
