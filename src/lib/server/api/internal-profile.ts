import { Elysia, HTTPError, t } from 'elysia';
import {
	longestName,
	longestUsername,
	shortestUsername,
	usernamePattern,
	usernameProblem
} from '../../username';
import { createDb } from '../db';
import { getEnv } from '../env';
import {
	isProfilePicture,
	isUsernameFree,
	largestPicture,
	pictureSide,
	removePicture,
	saveProfile,
	setPicture
} from '../profile';
import { text } from './fields';
import { problem } from './problem';
import { requireUserId } from './request';

class UsernameTaken extends HTTPError.id('username-taken', 409) {}
class UsernameReserved extends HTTPError.id('username-reserved', 422) {}
class PictureTooLarge extends HTTPError.id('picture-too-large', 413) {}
class PictureUnusable extends HTTPError.id('picture-unusable', 422) {}

const loginNeeded = problem('Nobody is logged in');
const suspended = problem('The account is suspended');
const noDatabase = problem('The database cannot be reached');

const username = t.String({
	minLength: shortestUsername,
	maxLength: longestUsername,
	pattern: usernamePattern,
	description:
		'The new username: small English letters, digits, `_`, and single dots that are not at either end'
});

/** The profile of the person who sends the request. */
export const internalProfile = new Elysia({ prefix: '/profile' })
	.get(
		'/username',
		{
			detail: {
				summary: 'Check whether a username is free',
				description: 'Says yes for the username that the person has already. For who is logged in.',
				tags: ['Profile']
			},
			query: t.Object({ username }),
			response: {
				200: t.Object(
					{ free: t.Boolean({ description: 'False when it is reserved or someone else has it' }) },
					{ description: 'Whether the person can take it now' }
				),
				401: loginNeeded,
				403: suspended,
				422: problem('The username has the wrong form'),
				500: noDatabase
			}
		},
		async ({ query }) => {
			const id = requireUserId();
			return {
				free:
					!usernameProblem(query.username) &&
					(await isUsernameFree(createDb(getEnv().DB), query.username, id))
			};
		}
	)
	.patch(
		'',
		{
			detail: {
				summary: 'Change the display name or the username',
				description:
					'Changes what is in the body and leaves the rest. Logging in again with Google or Creasy does not change it back.',
				tags: ['Profile']
			},
			body: t.Object({
				name: t.Optional(
					t.String({
						maxLength: longestName,
						pattern: '\\S',
						description: 'The new display name. Spaces around it are taken off.'
					})
				),
				username: t.Optional(username)
			}),
			response: {
				204: t.Void({ description: 'Saved' }),
				401: loginNeeded,
				403: suspended,
				409: problem('`username-taken`: someone else has the username. Nothing was changed.'),
				422: problem('A value has the wrong form, or `username-reserved`'),
				500: noDatabase
			}
		},
		async ({ body, status }) => {
			const id = requireUserId();
			if (body.username && usernameProblem(body.username)) throw new UsernameReserved();
			const change = { ...body, ...(body.name && { name: body.name.trim() }) };
			if (!(await saveProfile(createDb(getEnv().DB), id, change))) throw new UsernameTaken();
			return status(204, undefined);
		}
	)
	.put(
		'/picture',
		{
			parse: 'none',
			detail: {
				summary: 'Change the profile picture',
				description: `The body is the picture itself, not a form: a square JPEG of ${pictureSide.min} to ${pictureSide.max} pixels on each side and at most 1 MB. Deletes the picture that was uploaded before.`,
				tags: ['Profile'],
				requestBody: {
					required: true,
					description: 'The picture',
					content: { 'image/jpeg': { schema: { type: 'string', format: 'binary' } } }
				}
			},
			response: {
				200: t.Object(
					{ avatarUrl: text('Address of the new picture. It never changes.') },
					{ description: 'The person has the new picture' }
				),
				401: loginNeeded,
				403: suspended,
				413: problem('`picture-too-large`: the picture is over 1 MB, or its size is missing'),
				422: problem('`picture-unusable`: not a JPEG, not square, too small or too large'),
				500: problem('The database or the file storage cannot be reached')
			}
		},
		async ({ request }) => {
			const id = requireUserId();
			const size = Number(request.headers.get('content-length') ?? Infinity);
			if (!(size <= largestPicture)) throw new PictureTooLarge();
			const picture = new Uint8Array(await request.arrayBuffer());
			if (picture.byteLength > largestPicture) throw new PictureTooLarge();
			if (!isProfilePicture(picture)) throw new PictureUnusable();
			const { DB, FILES } = getEnv();
			return { avatarUrl: await setPicture(createDb(DB), FILES, id, picture) };
		}
	)
	.delete(
		'/picture',
		{
			detail: {
				summary: 'Remove the profile picture',
				description:
					'Pages then show the initial of the display name. Does nothing when there is no picture.',
				tags: ['Profile']
			},
			response: {
				204: t.Void({ description: 'There is no picture any more' }),
				401: loginNeeded,
				403: suspended,
				500: problem('The database or the file storage cannot be reached')
			}
		},
		async ({ status }) => {
			const id = requireUserId();
			const { DB, FILES } = getEnv();
			await removePicture(createDb(DB), FILES, id);
			return status(204, undefined);
		}
	);
