import { Elysia, HTTPError, t } from 'elysia';
import { longestSlug, slugPattern } from '../../../slug';
import { coverSide, largestCopy, logoSide } from '../../../picture-sizes';
import { mayIn } from '../../access';
import { createAlbum, updateAlbum } from '../../album-edit';
import { hasAlbumLimit } from '../../album-limit';
import { removeLogo, setAlbumPicture } from '../../album-pictures';
import { createDb } from '../../db';
import { afterwards, getEnv } from '../../env';
import { cleanUp } from '../../remove';
import {
	addSection,
	changeSection,
	deleteSection,
	orderSections,
	renameSection
} from '../../sections';
import { storageChoices } from '../../storage/connection';
import { blur, text } from '../fields';
import { problem } from '../problem';
import { found, NotAllowed, requireAlbum, requireScope } from '../request';
import { albumParams } from './albums';

const loginNeeded = problem('Nobody is logged in');
const noAlbum = problem('There is no such album');
const noDatabase = problem('The database cannot be reached');

const name = (description: string) => t.String({ maxLength: 120, pattern: '\\S', description });
const optionalText = (maxLength: number, description: string) =>
	t.Optional(t.Union([t.String({ maxLength }), t.Null()], { description }));

const optionalFields = {
	nameEn: optionalText(120, 'Name in English. Null or empty for none.'),
	description: optionalText(2000, 'What the album is about, as plain text. Null for none.'),
	descriptionEn: optionalText(2000, 'The description in English. Null or empty for none.'),
	date: t.Optional(
		t.Union([t.String({ format: 'date' }), t.Null()], {
			description: 'Date of the event as YYYY-MM-DD. Null for none.'
		})
	),
	category: optionalText(100, 'Slug of the category. Null for none.'),
	tags: t.Optional(
		t.Array(t.String({ maxLength: 40 }), {
			maxItems: 20,
			description:
				'Names of all the tags the album should have, in place of the ones it has. A tag that does not exist yet is made.'
		})
	),
	visibility: t.Optional(
		t.UnionEnum(['hide', 'unlist', 'publish'], {
			description:
				'`hide` for staff and the people who look after it, `unlist` for everyone with the link, `publish` to list it as well'
		})
	),
	faceSearch: t.Optional(
		t.Boolean({
			description:
				'Whether people who are logged in can look for photos by a face. Off for a new album. Turning it off deletes what was kept about the faces. Turning it on is only for admins: scope `albums:open_faces`.'
		})
	)
};
const slug = (description: string) =>
	t.Optional(t.String({ pattern: slugPattern, maxLength: longestSlug, description }));

const albumLink = (description: string) =>
	t.Object(
		{
			id: text('ID that never changes'),
			slug: text('Name in the URL, as in `/album/<slug>`')
		},
		{ description }
	);

const sectionParams = t.Object({
	...albumParams.properties,
	section: t.String({ maxLength: 200, description: 'Slug of the section' })
});
const sectionLink = (description: string) =>
	t.Object({ slug: text('Slug of the section, which never changes') }, { description });
const sectionProblems = {
	401: loginNeeded,
	403: problem('The person may not do this in this album, or the account is suspended'),
	404: problem('There is no such album, or no such section in it'),
	422: problem('A value is missing, too long or has the wrong form'),
	500: noDatabase
};
const photoIds = (description: string) =>
	t.Optional(t.Array(t.String({ maxLength: 100 }), { maxItems: 500, description }));

const notHere = problem('The person may not do this in this album, or the account is suspended');
const newPicture = {
	200: t.Object(
		{ url: text('Address of the picture. A new picture always has a new one.') },
		{ description: 'The album has the picture' }
	),
	401: loginNeeded,
	403: notHere,
	404: noAlbum,
	413: problem('`picture-too-large`: over 5 MB, or the size is missing'),
	422: problem('`picture-unusable`: another type of file, or too many pixels'),
	500: problem('The database or the file storage cannot be reached')
};
const pictureBody = (type: string) => ({
	required: true,
	description: 'The picture itself, not a form',
	content: { [type]: { schema: { type: 'string', format: 'binary' } as const } }
});

const db = () => createDb(getEnv().DB);

class PictureTooLarge extends HTTPError.id('picture-too-large', 413) {}

async function takePicture(
	album: string,
	which: 'cover' | 'logo',
	request: Request,
	blur?: string
) {
	const { user, id } = await requireAlbum('albums:write', album);
	const size = Number(request.headers.get('content-length') ?? Infinity);
	if (!(size <= largestCopy)) throw new PictureTooLarge();
	const picture = { bytes: new Uint8Array(await request.arrayBuffer()), blur };
	const stored = found(await setAlbumPicture(db(), id, which, picture, user.id));
	afterwards(() => cleanUp(db()));
	return stored;
}

export const manageAlbums = new Elysia()
	.post(
		'/albums',
		{
			detail: {
				summary: 'Create an album',
				description:
					'Makes an empty album whose photos will be kept in the storage of the person who asks. The storage cannot be changed afterwards. Only staff and the people who look after it can see it unless `visibility` says otherwise. For creators and above. Scope: `albums:create`.',
				tags: ['Albums']
			},
			body: t.Object({
				name: name('Name of the album'),
				slug: slug(
					'Name in the URL: small letters, digits, and single hyphens. Made from `name` if left out.'
				),
				storage: t.UnionEnum([...storageChoices], {
					description:
						'Where the photos will be kept: `creasy-file` for the Creasy File that the person has connected, or `local` for a stand-in that only works on a development computer'
				}),
				...optionalFields
			}),
			response: {
				201: albumLink('The album was made'),
				401: loginNeeded,
				403: problem('The person may not make albums, or the account is suspended'),
				409: problem(
					'`slug-taken` when another album has this slug, or `storage-needed` when the person has not connected this storage, or has to connect it again, or `album-limit` when the person has as many albums as they may have'
				),
				422: problem('A value has the wrong form, or `no-such-category` for an unknown category'),
				500: noDatabase
			}
		},
		async ({ body, status }) => {
			const user = requireScope('albums:create');
			if (body.faceSearch) requireScope('albums:open_faces');
			return status(201, await createAlbum(db(), body, user.id, hasAlbumLimit(user)));
		}
	)
	.patch(
		'/albums/:album',
		{
			detail: {
				summary: 'Change an album',
				description:
					'Changes the fields that are sent and leaves the rest. A new slug breaks links with the old one, but not links with the ID. For admins, and the owner and the helpers of the album. Helpers cannot change `visibility` and `faceSearch`, which need the scope `albums:manage`. Scope: `albums:write`.',
				tags: ['Albums']
			},
			params: albumParams,
			body: t.Object({
				name: t.Optional(name('Name of the album')),
				slug: slug('Name in the URL: small letters, digits, and single hyphens'),
				...optionalFields,
				cover: t.Optional(
					t.String({
						maxLength: 100,
						description: 'ID of the photo to use as the cover, or `random` for any of them'
					})
				)
			}),
			response: {
				200: albumLink('The album was changed'),
				401: loginNeeded,
				403: notHere,
				404: noAlbum,
				409: problem('`slug-taken`: another album has this slug'),
				422: problem(
					'A value has the wrong form, or `no-such-category`, or `no-such-photo` when the cover is not a photo of the album that is ready'
				),
				500: noDatabase
			}
		},
		async ({ params, body }) => {
			const { user, id, part } = await requireAlbum('albums:write', params.album);
			// Who can see the photos, and find people in them, is not for helpers to decide.
			const manages = body.visibility !== undefined || body.faceSearch !== undefined;
			if (manages && !mayIn(user, part, 'albums:manage')) throw new NotAllowed();
			if (body.faceSearch && !mayIn(user, part, 'albums:open_faces')) throw new NotAllowed();
			const changed = found(await updateAlbum(db(), id, body));
			// The cover before this one may have been uploaded only for this album. Its faces go as well.
			if (body.cover || body.faceSearch === false) afterwards(() => cleanUp(db()));
			return changed;
		}
	)
	.put(
		'/albums/:album/cover',
		{
			parse: 'none',
			detail: {
				summary: 'Upload a cover of its own for an album',
				description: `A JPEG with at most ${coverSide} pixels on the longer side. To use a photo of the album, change \`cover\` of the album instead. For admins, and the owner and the helpers of the album. Scope: \`albums:write\`.`,
				tags: ['Albums'],
				requestBody: pictureBody('image/jpeg')
			},
			params: albumParams,
			query: t.Object({ blur: blur('cover') }),
			response: newPicture
		},
		({ params, query, request }) => takePicture(params.album, 'cover', request, query.blur)
	)
	.put(
		'/albums/:album/logo',
		{
			parse: 'none',
			detail: {
				summary: 'Upload the logo of an album',
				description: `A PNG with at most ${logoSide} pixels on the longer side. It can be see-through. For admins, and the owner and the helpers of the album. Scope: \`albums:write\`.`,
				tags: ['Albums'],
				requestBody: pictureBody('image/png')
			},
			params: albumParams,
			response: newPicture
		},
		({ params, request }) => takePicture(params.album, 'logo', request)
	)
	.delete(
		'/albums/:album/logo',
		{
			detail: {
				summary: 'Remove the logo of an album',
				description:
					'Does nothing when it has none. For admins, and the owner and the helpers of the album. Scope: `albums:write`.',
				tags: ['Albums']
			},
			params: albumParams,
			response: {
				204: t.Void({ description: 'The album has no logo' }),
				401: loginNeeded,
				403: notHere,
				404: noAlbum,
				422: problem('The slug or ID is too long'),
				500: noDatabase
			}
		},
		async ({ params, status }) => {
			const { id: album } = await requireAlbum('albums:write', params.album);
			found(await removeLogo(db(), album));
			afterwards(() => cleanUp(db()));
			return status(204, undefined);
		}
	)
	.post(
		'/albums/:album/sections',
		{
			detail: {
				summary: 'Add a section',
				description:
					'Adds an empty section after the others. For staff, and the owner and the helpers of the album. Scope: `sections:write`.',
				tags: ['Sections']
			},
			params: albumParams,
			body: t.Object({
				name: name('Name of the section'),
				nameEn: optionalText(120, 'Name in English. Null or empty for none.')
			}),
			response: {
				201: sectionLink('The section was added'),
				...sectionProblems,
				404: noAlbum
			}
		},
		async ({ params, body, status }) => {
			const { id: album } = await requireAlbum('sections:write', params.album);
			return status(201, found(await addSection(db(), album, body)));
		}
	)
	.put(
		'/albums/:album/sections',
		{
			detail: {
				summary: 'Put the sections in order',
				description:
					'For staff, and the owner and the helpers of the album. Scope: `sections:write`.',
				tags: ['Sections']
			},
			params: albumParams,
			body: t.Object({
				sections: t.Array(t.String({ maxLength: 200 }), {
					maxItems: 200,
					description: 'Slugs of all sections of the album, in the new order'
				})
			}),
			response: {
				200: t.Object(
					{
						sections: t.Array(t.String(), { description: 'The slugs, in the order they have now' })
					},
					{ description: 'The sections are in this order' }
				),
				...sectionProblems,
				404: noAlbum,
				409: problem(
					'`sections-changed`: the list does not have each section once. Load the album again.'
				)
			}
		},
		async ({ params, body }) => {
			const { id: album } = await requireAlbum('sections:write', params.album);
			return found(await orderSections(db(), album, body.sections));
		}
	)
	.patch(
		'/albums/:album/sections/:section',
		{
			detail: {
				summary: 'Rename a section',
				description:
					'The slug stays the same. For staff, and the owner and the helpers of the album. Scope: `sections:write`.',
				tags: ['Sections']
			},
			params: sectionParams,
			body: t.Object({
				name: t.Optional(name('Name of the section')),
				nameEn: optionalText(120, 'Name in English. Null or empty for none.')
			}),
			response: { 200: sectionLink('The section was renamed'), ...sectionProblems }
		},
		async ({ params, body }) => {
			const { id: album } = await requireAlbum('sections:write', params.album);
			return found(await renameSection(db(), album, params.section, body));
		}
	)
	.delete(
		'/albums/:album/sections/:section',
		{
			detail: {
				summary: 'Delete a section',
				description:
					'The photos in it stay in the album. For staff, and the owner and the helpers of the album. Scope: `sections:write`.',
				tags: ['Sections']
			},
			params: sectionParams,
			response: { 200: sectionLink('The section was deleted'), ...sectionProblems }
		},
		async ({ params }) => {
			const { id: album } = await requireAlbum('sections:write', params.album);
			return found(await deleteSection(db(), album, params.section));
		}
	)
	.patch(
		'/albums/:album/sections/:section/photos',
		{
			detail: {
				summary: 'Put photos in a section or take them out',
				description:
					'A photo can be in several sections. IDs that are not in the album are left out. For staff, and the owner and the helpers of the album. Scope: `sections:write`.',
				tags: ['Sections']
			},
			params: sectionParams,
			body: t.Object({
				add: photoIds('IDs of photos to put in'),
				remove: photoIds('IDs of photos to take out. They stay in the album.')
			}),
			response: {
				200: t.Object(
					{ photos: t.Integer({ description: 'How many photos the section has now' }) },
					{ description: 'The section was changed' }
				),
				...sectionProblems
			}
		},
		async ({ params, body }) => {
			const { id: album } = await requireAlbum('sections:write', params.album);
			return found(await changeSection(db(), album, params.section, body));
		}
	);
