import { Elysia, t } from 'elysia';
import { createDb } from '../../db';
import { afterwards, getEnv } from '../../env';
import { cleanUp, removePhotos } from '../../remove';
import { largestPhoto, uploadPhoto } from '../../upload';
import { text } from '../fields';
import { problem } from '../problem';
import { found, requireScope } from '../request';
import { albumParams } from './albums';

const loginNeeded = problem('Nobody is logged in');
const notStaff = problem('The person is not staff, or the account is suspended');
const noAlbum = problem('There is no such album');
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
					'The body is the file itself, not a form, with its type as `Content-Type`. JPEG, PNG and WebP can have up to 50 MB, HEIC up to 20 MB. A photo that the album already has is skipped. For staff. Scope: `photos:upload`.',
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
						duplicate: t.Literal(true, { description: 'Always `true`' })
					},
					{ description: 'The album has this photo already, so nothing was stored' }
				),
				201: t.Object(
					{
						id: text('ID of the new photo'),
						duplicate: t.Literal(false, { description: 'Always `false`' })
					},
					{ description: 'The original was stored' }
				),
				401: loginNeeded,
				403: notStaff,
				404: noAlbum,
				409: problem("`storage-disconnected`: the album's storage must be connected again"),
				411: problem('The size of the file is missing'),
				413: problem('The file is too large for its type'),
				415: problem('Not a type of photo that we take'),
				422: problem(
					'A value has the wrong form, or `no-such-section`, or `photo-damaged` when the file does not match its size or `checksum`'
				),
				500: problem('The database cannot be reached'),
				502: problem('The storage did not take the file. Trying again may work.')
			}
		},
		async ({ params, query, request, status }) => {
			const user = requireScope('photos:upload');
			const db = createDb(getEnv().DB);
			const size = Number(request.headers.get('content-length'));
			try {
				const { id, duplicate } = found(
					await uploadPhoto(
						db,
						params.album,
						{ ...query, size, type: request.headers.get('content-type') ?? '' },
						request.body ?? new Blob().stream(),
						user.id
					)
				);
				return duplicate
					? status(200, { id, duplicate: true as const })
					: status(201, { id, duplicate: false as const });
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
					'A photo that is in no other album is deleted for good, with its original. There is no way back. For staff. Scope: `photos:delete`.',
				tags: ['Photos']
			},
			params: albumParams,
			body: t.Object({
				photos: t.Array(t.String({ maxLength: 100 }), {
					minItems: 1,
					maxItems: 500,
					description: 'IDs of the photos. Those that are not in the album are left out.'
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
				403: notStaff,
				404: noAlbum,
				422: problem('There are no IDs, or too many, or one is too long'),
				500: problem('The database cannot be reached')
			}
		},
		async ({ params, body }) => {
			requireScope('photos:delete');
			const db = createDb(getEnv().DB);
			const result = found(await removePhotos(db, params.album, body.photos));
			afterwards(() => cleanUp(db));
			return result;
		}
	);
