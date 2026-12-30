import { Elysia, t } from 'elysia';
import { createDb } from '../../db';
import { afterwards, getEnv } from '../../env';
import { previewSide, thumbSide } from '../../../picture-sizes';
import { convertPhoto, finishPhoto } from '../../copies';
import { cleanUp, removePhotos } from '../../remove';
import { largestPhoto, uploadPhoto } from '../../upload';
import { blur, text, textOrNull } from '../fields';
import { problem } from '../problem';
import { found, onlyOwn, requireAlbum } from '../request';
import { albumParams } from './albums';

const loginNeeded = problem('Nobody is logged in');
const notHere = problem('The person may not do this in this album, or the account is suspended');
const noAlbum = problem('There is no such album');
const photoParams = t.Object({
	...albumParams.properties,
	photo: t.String({ maxLength: 100, description: 'ID of the photo' })
});
const side = (description: string) => t.Integer({ minimum: 1, maximum: 100_000, description });
const amount = (description: string) =>
	t.Optional(t.Number({ minimum: 0, maximum: 10_000_000, description }));
const shortText = (description: string) =>
	t.Optional(t.String({ minLength: 1, maxLength: 200, description }));
const file = { schema: { type: 'string', format: 'binary' } } as const;

export const managePhotos = new Elysia()
	.post(
		'/albums/:album/photos',
		{
			// The file goes on to the storage while it comes in, so nothing may read it first.
			parse: 'none',
			detail: {
				summary: 'Upload a photo to an album',
				description:
					'The body is the file itself, not a form, with its type as `Content-Type`. JPEG, PNG and WebP can have up to 50 MB, HEIC up to 20 MB. A photo that the album already has is skipped, but still put in `section`. A new photo stays out of sight until its small copies are sent to `/albums/{album}/photos/{photo}/copies`. For staff, and the owner and the helpers of the album. Scope: `photos:upload`.',
				tags: ['Photos'],
				requestBody: {
					required: true,
					description: 'The original file',
					content: Object.fromEntries(Object.keys(largestPhoto).map((type) => [type, file]))
				}
			},
			params: albumParams,
			query: t.Object({
				name: t.String({ minLength: 1, maxLength: 255, description: 'Name of the file' }),
				checksum: t.String({
					pattern: '^[0-9a-f]{64}$',
					description: 'SHA-256 of the file, in small hex letters. Finds photos sent twice.'
				}),
				section: t.Optional(
					t.String({ maxLength: 200, description: 'Slug of the section to put the photo in' })
				)
			}),
			response: {
				200: t.Object(
					{
						id: text('ID of the photo that is there already'),
						duplicate: t.Literal(true, { description: 'Always `true`' }),
						ready: t.Boolean({
							description:
								'False when nobody has sent its small copies yet, so that it is still out of sight'
						})
					},
					{ description: 'The album has this photo already, so nothing was stored' }
				),
				201: t.Object(
					{
						id: text('ID of the new photo'),
						duplicate: t.Literal(false, { description: 'Always `false`' }),
						ready: t.Literal(false, { description: 'Always `false`: send the small copies next' })
					},
					{ description: 'The original was stored' }
				),
				401: loginNeeded,
				403: notHere,
				404: noAlbum,
				409: problem("`storage-disconnected`: the album's storage must be connected again"),
				411: problem('The size of the file is missing'),
				413: problem('The file is too large for its type'),
				415: problem('Not a type of photo that we take'),
				422: problem(
					'A value has the wrong form, or `no-such-section`, or `photo-damaged` when the file does not match its size or `checksum`'
				),
				500: problem('The database cannot be reached'),
				502: problem('The storage did not take the file. Trying again may work.'),
				507: problem("`storage-full`: the file does not fit in the storage of the album's creator")
			}
		},
		async ({ params, query, request, status }) => {
			const { user, id: album } = await requireAlbum('photos:upload', params.album);
			const db = createDb(getEnv().DB);
			const size = Number(request.headers.get('content-length'));
			try {
				const { id, duplicate, ready } = found(
					await uploadPhoto(
						db,
						album,
						{ ...query, size, type: request.headers.get('content-type') ?? '' },
						(request.body as ReadableStream<Uint8Array> | null) ?? new Blob().stream(),
						user.id
					)
				);
				return duplicate
					? status(200, { id, duplicate: true as const, ready })
					: status(201, { id, duplicate: false as const, ready: false as const });
			} finally {
				afterwards(() => cleanUp(db));
			}
		}
	)
	.put(
		'/albums/:album/photos/:photo/copies',
		{
			detail: {
				summary: 'Send the small copies of an uploaded photo',
				description:
					'The last step of an upload: after it, the photo is in the album for everyone who can see that. Turn both copies the way the photo is shown. Does nothing when the photo has its copies already. For staff, and the owner and the helpers of the album. Scope: `photos:upload`.',
				tags: ['Photos']
			},
			params: photoParams,
			body: t.Object({
				thumb: t.File({
					description: `JPEG for lists, with at most ${thumbSide} pixels on the longer side`
				}),
				preview: t.File({
					description: `JPEG for the full screen, with at most ${previewSide} pixels on the longer side`
				}),
				blur: blur('photo'),
				details: t.ObjectString(
					{
						width: side('Width of the original in pixels, the way it is shown'),
						height: side('Height of the original in pixels, the way it is shown'),
						takenAt: t.Optional(
							t.String({
								format: 'date-time',
								description: 'When the photo was taken. The time of the upload if left out.'
							})
						),
						exif: t.Optional(
							t.Object(
								{
									camera: shortText('Name of the camera'),
									lens: shortText('Name of the lens'),
									focalLength: amount('Focal length in millimetres'),
									aperture: amount('The f-number'),
									exposure: amount('Exposure time in seconds'),
									iso: amount('ISO speed'),
									latitude: t.Optional(
										t.Number({ minimum: -90, maximum: 90, description: 'Where it was taken' })
									),
									longitude: t.Optional(
										t.Number({ minimum: -180, maximum: 180, description: 'Where it was taken' })
									)
								},
								{ description: 'What the camera wrote in the file. Leave out what is not there.' }
							)
						)
					},
					{ description: 'What the original says about itself, as JSON' }
				)
			}),
			response: {
				200: t.Object(
					{
						id: text('ID of the photo'),
						thumbUrl: textOrNull('Address of the copy for lists'),
						takenAt: text('When it was taken, in ISO 8601. Photos are in this order.')
					},
					{ description: 'The photo is in the album' }
				),
				401: loginNeeded,
				403: notHere,
				404: problem('There is no such album, or no such photo in it'),
				409: problem('`original-missing`: the original did not arrive. Upload it again.'),
				422: problem(
					'A value has the wrong form, or `copy-unusable` when a copy is not a JPEG or too large'
				),
				500: problem('The database or the file storage cannot be reached')
			}
		},
		async ({ params, body: { thumb, preview, blur, details } }) => {
			const { user, id: album } = await requireAlbum('photos:upload', params.album);
			const read = async (file: File) => new Uint8Array(await file.arrayBuffer());
			const { takenAt, ...rest } = details;
			const copies = {
				...rest,
				thumb: await read(thumb),
				preview: await read(preview),
				blur,
				takenAt: takenAt ? new Date(takenAt) : undefined
			};
			return found(await finishPhoto(createDb(getEnv().DB), album, params.photo, copies, user.id));
		}
	)
	.post(
		'/albums/:album/photos/:photo/jpeg',
		{
			detail: {
				summary: 'Get a JPEG of an uploaded HEIC photo',
				description: `For a browser that cannot open HEIC: make the small copies from this JPEG, and send them. It has at most ${previewSide} pixels on the longer side. There is a monthly limit, so only ask for it when needed. A photo that cannot be converted is taken out of the album again. For staff, and the owner and the helpers of the album. Scope: \`photos:upload\`.`,
				tags: ['Photos']
			},
			params: photoParams,
			response: {
				200: t.File({ description: 'The JPEG' }),
				401: loginNeeded,
				403: notHere,
				404: problem('There is no such album, or no such photo in it'),
				409: problem('`original-missing`: the original did not arrive. Upload it again.'),
				422: problem(
					'`photo-not-convertible`: not a HEIC photo, damaged, or it has its small copies already'
				),
				500: problem('The database cannot be reached'),
				502: problem('`convert-failed`: try again later'),
				503: problem(
					'`convert-limit-reached`: no more conversions this month. Upload the photo as a JPEG.'
				)
			}
		},
		async ({ params, set }) => {
			const { id: album } = await requireAlbum('photos:upload', params.album);
			const db = createDb(getEnv().DB);
			try {
				const jpeg = found(await convertPhoto(db, album, params.photo));
				set.headers['cache-control'] = 'no-store';
				return new File([jpeg], 'photo.jpg', { type: 'image/jpeg' });
			} finally {
				afterwards(() => cleanUp(db));
			}
		}
	)
	.delete(
		'/albums/:album/photos',
		{
			detail: {
				summary: 'Take photos out of an album',
				description:
					'A photo that is in no other album is deleted for good, with its original. There is no way back. Helpers only take out what they added themselves, and other photos are left. For staff, and the owner and the helpers of the album. Scope: `photos:delete`.',
				tags: ['Photos']
			},
			params: albumParams,
			body: t.Object({
				photos: t.Array(t.String({ maxLength: 100 }), {
					minItems: 1,
					maxItems: 500,
					description:
						'IDs of the photos. Those that are not in the album, or that the person may not delete, are left out.'
				})
			}),
			response: {
				200: t.Object(
					{
						removed: t.Integer({ description: 'How many photos left the album' }),
						deleted: t.Integer({ description: 'How many of them were deleted for good' })
					},
					{ description: 'The photos are out of the album' }
				),
				401: loginNeeded,
				403: notHere,
				404: noAlbum,
				422: problem('There are no IDs, or too many, or one is too long'),
				500: problem('The database cannot be reached')
			}
		},
		async ({ params, body }) => {
			const { user, id, part } = await requireAlbum('photos:delete', params.album);
			const db = createDb(getEnv().DB);
			const result = found(await removePhotos(db, id, body.photos, onlyOwn(user, part)));
			afterwards(() => cleanUp(db));
			return result;
		}
	);
