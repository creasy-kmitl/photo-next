import { Elysia, t } from 'elysia';
import { longestSlug, slugPattern } from '../../../slug';
import { createAlbum, updateAlbum } from '../../album-edit';
import { createDb } from '../../db';
import { getEnv } from '../../env';
import {
	addSection,
	changeSection,
	deleteSection,
	orderSections,
	renameSection
} from '../../sections';
import { text } from '../fields';
import { problem } from '../problem';
import { found, requireScope } from '../request';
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
				'`hide` for staff only, `unlist` for everyone with the link, `publish` to list it as well'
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
	403: problem('The person is not staff, or the account is suspended'),
	404: problem('There is no such album, or no such section in it'),
	422: problem('A value is missing, too long or has the wrong form'),
	500: noDatabase
};
const photoIds = (description: string) =>
	t.Optional(t.Array(t.String({ maxLength: 100 }), { maxItems: 500, description }));

const db = () => createDb(getEnv().DB);

export const manageAlbums = new Elysia()
	.post(
		'/albums',
		{
			detail: {
				summary: 'Create an album',
				description:
					'Makes an empty album whose photos will be kept in the storage of the person who asks. Only staff can see it unless `visibility` says otherwise. For admins. Scope: `albums:write`.',
				tags: ['Albums']
			},
			body: t.Object({
				name: name('Name of the album'),
				slug: slug(
					'Name in the URL: small letters, digits, and single hyphens. Made from `name` if left out.'
				),
				...optionalFields
			}),
			response: {
				201: albumLink('The album was made'),
				401: loginNeeded,
				403: problem('The person is not an admin, or the account is suspended'),
				409: problem(
					'`slug-taken` when another album has this slug, or `storage-needed` when the person has not connected a storage'
				),
				422: problem('A value has the wrong form, or `no-such-category` for an unknown category'),
				500: noDatabase
			}
		},
		async ({ body, status }) => {
			const user = requireScope('albums:write');
			return status(201, await createAlbum(db(), body, user.id));
		}
	)
	.patch(
		'/albums/:album',
		{
			detail: {
				summary: 'Change an album',
				description:
					'Changes the fields that are sent and leaves the rest. A new slug breaks links with the old one, but not links with the ID. For admins. Scope: `albums:write`.',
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
				403: problem('The person is not an admin, or the account is suspended'),
				404: noAlbum,
				409: problem('`slug-taken`: another album has this slug'),
				422: problem(
					'A value has the wrong form, or `no-such-category`, or `no-such-photo` when the cover is not a photo of the album that is ready'
				),
				500: noDatabase
			}
		},
		async ({ params, body }) => {
			requireScope('albums:write');
			return found(await updateAlbum(db(), params.album, body));
		}
	)
	.post(
		'/albums/:album/sections',
		{
			detail: {
				summary: 'Add a section',
				description: 'Adds an empty section after the others. For staff. Scope: `sections:write`.',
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
			requireScope('sections:write');
			return status(201, found(await addSection(db(), params.album, body)));
		}
	)
	.put(
		'/albums/:album/sections',
		{
			detail: {
				summary: 'Put the sections in order',
				description: 'For staff. Scope: `sections:write`.',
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
			requireScope('sections:write');
			return found(await orderSections(db(), params.album, body.sections));
		}
	)
	.patch(
		'/albums/:album/sections/:section',
		{
			detail: {
				summary: 'Rename a section',
				description: 'The slug stays the same. For staff. Scope: `sections:write`.',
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
			requireScope('sections:write');
			return found(await renameSection(db(), params.album, params.section, body));
		}
	)
	.delete(
		'/albums/:album/sections/:section',
		{
			detail: {
				summary: 'Delete a section',
				description: 'The photos in it stay in the album. For staff. Scope: `sections:write`.',
				tags: ['Sections']
			},
			params: sectionParams,
			response: { 200: sectionLink('The section was deleted'), ...sectionProblems }
		},
		async ({ params }) => {
			requireScope('sections:write');
			return found(await deleteSection(db(), params.album, params.section));
		}
	)
	.patch(
		'/albums/:album/sections/:section/photos',
		{
			detail: {
				summary: 'Put photos in a section or take them out',
				description:
					'A photo can be in several sections. IDs that are not in the album are left out. For staff. Scope: `sections:write`.',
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
			requireScope('sections:write');
			return found(await changeSection(db(), params.album, params.section, body));
		}
	);
