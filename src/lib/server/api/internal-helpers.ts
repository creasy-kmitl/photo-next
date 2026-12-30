import { Elysia, t } from 'elysia';
import { mayIn } from '../access';
import { createDb } from '../db';
import { getEnv } from '../env';
import { addHelper, readHelpers, removeHelper } from '../helpers';
import { text, textOrNull } from './fields';
import { problem } from './problem';
import { found, NotAllowed, requireAlbum } from './request';

const params = t.Object({
	album: t.String({ maxLength: 200, description: 'Slug or ID of the album' })
});
const loginNeeded = problem('Nobody is logged in');
const notHere = problem('The person may not do this in this album, or the account is suspended');
const noAlbum = problem('There is no such album');
const noDatabase = problem('The database cannot be reached');

const person = (description: string) =>
	t.Object(
		{
			id: text('ID of the person'),
			name: text('Name of the person. Empty when they deleted their account.'),
			username: textOrNull('Username, or null if they have none'),
			avatarUrl: textOrNull('Address of the profile picture, or null if there is none')
		},
		{ description }
	);
const people = t.Object(
	{
		owner: person('Who made the album'),
		helpers: t.Array(person('Someone who helps'), {
			description: 'Who was invited, the first one first'
		})
	},
	{ description: 'The people who look after the album' }
);

const db = () => createDb(getEnv().DB);

/** The people who help with an album. */
export const internalHelpers = new Elysia({ prefix: '/albums/:album/helpers' })
	.get(
		'',
		{
			detail: {
				summary: 'Show who looks after an album',
				description:
					'The owner and the people who were invited. For admins and the owner of the album.',
				tags: ['Helpers']
			},
			params,
			response: {
				200: people,
				401: loginNeeded,
				403: notHere,
				404: noAlbum,
				422: problem('The slug or ID is too long'),
				500: noDatabase
			}
		},
		async ({ params }) => {
			const { id } = await requireAlbum('albums:manage', params.album);
			return found(await readHelpers(db(), id));
		}
	)
	.post(
		'',
		{
			detail: {
				summary: 'Invite someone to help with an album',
				description:
					'They can add photos and edit the album at once, whatever their role is. They must have logged in here before. Someone who looks after it already stays as they are. For admins and the owner of the album.',
				tags: ['Helpers']
			},
			params,
			body: t.Object({
				who: t.String({
					maxLength: 254,
					pattern: '\\S',
					description: 'Their whole username, or the email they log in with'
				})
			}),
			response: {
				200: people,
				401: loginNeeded,
				403: notHere,
				404: problem(
					'`no-such-person`: nobody who has logged in here has this username or email. Otherwise there is no such album.'
				),
				422: problem('`who` is missing or too long'),
				500: noDatabase
			}
		},
		async ({ params, body }) => {
			const { id } = await requireAlbum('albums:manage', params.album);
			await addHelper(db(), id, body.who);
			return found(await readHelpers(db(), id));
		}
	)
	.delete(
		'/:person',
		{
			detail: {
				summary: 'Take a helper out of an album',
				description:
					'What they added stays. For admins, the owner of the album, and the helper, who can leave this way.',
				tags: ['Helpers']
			},
			params: t.Object({
				...params.properties,
				person: t.String({ maxLength: 100, description: 'ID of the helper' })
			}),
			response: {
				204: t.Void({ description: 'The person does not help with the album' }),
				401: loginNeeded,
				403: notHere,
				404: noAlbum,
				422: problem('An ID is too long'),
				500: noDatabase
			}
		},
		async ({ params, status }) => {
			const { user, id, part } = await requireAlbum('albums:read_hidden', params.album);
			if (params.person !== user.id && !mayIn(user, part, 'albums:manage')) throw new NotAllowed();
			await removeHelper(db(), id, params.person);
			return status(204, undefined);
		}
	);
