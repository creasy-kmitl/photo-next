import { Elysia, HTTPError, t } from 'elysia';
import { vectorLength } from '../../faces/find';
import { createDb } from '../db';
import { getEnv } from '../env';
import { listFaceAlbums, listFaces, mostSearches, searchFaces } from '../faces/search';
import { addFaces, facesToFind } from '../faces/store';
import { listedPhoto, text, textOrNull } from './fields';
import { problem } from './problem';
import { found, requireAlbum, requireUserId } from './request';

const params = t.Object({
	album: t.String({ maxLength: 200, description: 'Slug or ID of the album' })
});
const loginNeeded = problem('Nobody is logged in');
const suspended = problem('The account is suspended');
const notHere = problem('The person may not do this in this album, or the account is suspended');
const noAlbum = problem('There is no such album');
const unreachable = problem('The database or the file storage cannot be reached');

const part = (description: string) => t.Number({ minimum: 0, maximum: 1, description });
const box = {
	x: part('Left side, as a part of the width of the photo'),
	y: part('Upper side, as a part of the height of the photo'),
	width: part('Width, as a part of the width of the photo'),
	height: part('Height, as a part of the height of the photo')
};
/** In base64, `vectorLength` bytes are this many characters, the last one a `=`. */
const vectorText = 4 * Math.ceil(vectorLength / 3);
const vector = t.String({
	pattern: `^[A-Za-z0-9+/]{${vectorText - 1}}=$`,
	description: `The face as ${vectorLength} signed bytes in base64, made by \`src/lib/faces/find.ts\``
});
const toVector = (text: string) =>
	Int8Array.from(atob(text), (character) => character.charCodeAt(0));

class NobodyWanted extends HTTPError.id('face-needed', 422) {}

const db = () => createDb(getEnv().DB);

/** Finding photos by a face. The faces themselves are never sent to anyone. */
export const internalFaces = new Elysia()
	.get(
		'/face-search',
		{
			detail: {
				summary: 'Show where people can search by face',
				description:
					'How many published albums a search of all albums looks in, and the covers of some. Open to everyone.',
				tags: ['Faces']
			},
			response: {
				200: t.Object(
					{
						total: t.Integer({ description: 'How many albums there are. 0 without face search.' }),
						covers: t.Array(t.String(), {
							description: 'Addresses of the covers of at most six of them'
						})
					},
					{ description: 'The albums' }
				),
				500: problem('The database cannot be reached')
			}
		},
		() => listFaceAlbums(db())
	)
	.post(
		'/face-search',
		{
			detail: {
				summary: 'Find the photos with a person',
				description: `Send either \`vector\`, or \`photo\` and \`face\` for someone in a photo of \`album\`. Nothing about the face is kept. At most ${mostSearches} an hour for each person.`,
				tags: ['Faces']
			},
			body: t.Object({
				album: t.Optional(
					t.String({
						maxLength: 200,
						description: 'Slug or ID of the only album to look in. All published ones if left out.'
					})
				),
				vector: t.Optional(vector),
				photo: t.Optional(
					t.String({ maxLength: 100, description: 'ID of the photo in which someone was chosen' })
				),
				face: t.Optional(
					t.Integer({
						minimum: 0,
						maximum: 10_000,
						description: 'Place of the face in the list of faces of that photo, from 0'
					})
				)
			}),
			response: {
				200: t.Object(
					{
						albums: t.Array(
							t.Object({
								slug: text('Name in the URL, as in `/album/<slug>`'),
								name: text('Name of the album'),
								nameEn: textOrNull('Name in English, or null if it has none'),
								date: textOrNull('Date of the event as YYYY-MM-DD, or null if it has none'),
								photos: t.Array(listedPhoto, {
									description: 'The photos with this person, the newest first'
								})
							}),
							{ description: 'The albums with such photos, the latest event first' }
						)
					},
					{ description: 'What was found. Some photos may be missing or show someone alike.' }
				),
				401: loginNeeded,
				403: suspended,
				404: problem(
					'There is no such album, or people cannot search in it by face, or there is no such face'
				),
				422: problem('A value has the wrong form, or `face-needed`: it does not say whom to find'),
				429: problem('`too-many-searches`: the person has to wait up to an hour'),
				500: unreachable
			}
		},
		async ({ body: { album, vector, photo, face } }) => {
			const userId = requireUserId();
			const wanted =
				vector !== undefined
					? { vector: toVector(vector) }
					: album !== undefined && photo !== undefined && face !== undefined
						? { photo, face }
						: undefined;
			if (!wanted) throw new NobodyWanted();
			return found(await searchFaces(db(), wanted, album, userId));
		}
	)
	.get(
		'/albums/:album/photos/:photo/faces',
		{
			detail: {
				summary: 'Show where the faces in a photo are',
				description: 'For choosing the person to look for. For everyone who is logged in.',
				tags: ['Faces']
			},
			params: t.Object({
				...params.properties,
				photo: t.String({ maxLength: 100, description: 'ID of the photo' })
			}),
			response: {
				200: t.Object(
					{
						faces: t.Array(t.Object(box), {
							description: 'The faces, the largest first. Empty when none was found.'
						})
					},
					{ description: 'The faces' }
				),
				401: loginNeeded,
				403: suspended,
				404: problem(
					'There is no such album or photo, or people cannot search in this album by face'
				),
				422: problem('A value is too long'),
				500: unreachable
			}
		},
		async ({ params }) => {
			requireUserId();
			return found(await listFaces(db(), params.album, params.photo));
		}
	)
	.get(
		'/albums/:album/faces',
		{
			detail: {
				summary: 'List photos whose faces nobody has looked for yet',
				description:
					'The studio finds them in the browser and sends them back. A photo without faces counts as done once that was sent. For staff, and the owner and the helpers of the album.',
				tags: ['Faces']
			},
			params,
			response: {
				200: t.Object(
					{
						total: t.Integer({ description: 'How many photos the album has' }),
						done: t.Integer({ description: 'How many of them are done' }),
						waiting: t.Array(
							t.Object({
								id: text('ID of the photo'),
								url: text('Address of the copy for full screen, to look for faces in')
							}),
							{ description: 'Some of the photos that are not done' }
						)
					},
					{ description: 'How far the album is' }
				),
				401: loginNeeded,
				403: notHere,
				404: noAlbum,
				409: problem('`face-search-off`: the album does not have the search'),
				422: problem('The slug or ID is too long'),
				500: unreachable
			}
		},
		async ({ params }) => {
			const { id: album } = await requireAlbum('photos:upload', params.album);
			return found(await facesToFind(db(), album, 60));
		}
	)
	.post(
		'/albums/:album/faces',
		{
			detail: {
				summary: 'Save the faces that were found in photos',
				description:
					'Takes the place of what was saved for these photos before. Photos that are not in the album are left out. For staff, and the owner and the helpers of the album.',
				tags: ['Faces']
			},
			params,
			body: t.Object({
				photos: t.Array(
					t.Object({
						id: t.String({ maxLength: 100, description: 'ID of the photo' }),
						faces: t.Array(t.Object({ ...box, vector }), {
							maxItems: 500,
							description: 'The faces in it. Empty when there are none.'
						})
					}),
					{ minItems: 1, maxItems: 60, description: 'The photos that are done' }
				)
			}),
			response: {
				200: t.Object(
					{ saved: t.Integer({ description: 'How many photos were sent' }) },
					{ description: 'The faces are saved' }
				),
				401: loginNeeded,
				403: notHere,
				404: noAlbum,
				409: problem('`face-search-off`: the album does not have the search'),
				422: problem('A value is missing or has the wrong form'),
				500: unreachable
			}
		},
		async ({ params, body }) => {
			const { id: album } = await requireAlbum('photos:upload', params.album);
			const photos = body.photos.map(({ id, faces }) => ({
				id,
				faces: faces.map((face) => ({ ...face, vector: toVector(face.vector) }))
			}));
			return found(await addFaces(db(), album, photos));
		}
	);
