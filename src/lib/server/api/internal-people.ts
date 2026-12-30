import { Elysia, t } from 'elysia';
import { mostAlbums } from '#lib/creator-request.js';
import { createDb } from '../db';
import { roles } from '../db/schema';
import { getEnv } from '../env';
import {
	countAppeals,
	daysBetweenAppeals,
	getPerson,
	lift,
	listHistory,
	listPeople,
	longestReason,
	peopleFilters,
	refuseAppeal,
	setAlbumLimit,
	setRole,
	suspend
} from '../people';
import { text, textOrNull } from './fields';
import { problem } from './problem';
import { found, requireScope } from './request';

const loginNeeded = problem('Nobody is logged in');
const notAdmin = problem('The person is not an admin, or the account is suspended');
const notBelow = problem(
	'The person who asks is not an admin, is suspended, or does not rank above this person'
);
const noPerson = problem('There is no such person, or they deleted their account');
const changed = problem(
	'`person-changed`: someone else changed this person first. Nothing was changed.'
);
const noDatabase = problem('The database cannot be reached');

const params = t.Object({ person: t.String({ maxLength: 100, description: 'ID of the person' }) });
const role = (description: string) => t.UnionEnum([...roles], { description });
const roleOrNull = (description: string) => t.Union([role('A role'), t.Null()], { description });
const page = t.Optional(
	t.Integer({ minimum: 1, maximum: 10_000, description: 'Page to show, 1 if left out' })
);
const total = t.Integer({ description: 'How many match, on all pages together' });
const pages = t.Integer({ description: 'How many pages there are. 0 when nothing matches.' });
const reason = t.Object({
	reason: t.String({
		maxLength: longestReason,
		pattern: '\\S',
		description: 'Why. The person can read it.'
	})
});

const entries = t.Array(
	t.Object({
		id: text('ID of the entry'),
		at: text('When it happened, as an ISO 8601 time'),
		kind: t.UnionEnum(['role', 'suspended', 'lifted', 'refused'], {
			description:
				'`role` for a new role, `suspended`, `lifted` for a suspension that ended, `refused` for an appeal'
		}),
		person: t.Object(
			{
				id: text('ID of the person'),
				name: text('Name of the person. Empty when they deleted their account.')
			},
			{ description: 'Who it happened to' }
		),
		by: textOrNull(
			'Name of who did it. Empty when they deleted their account, null when it is not known.'
		),
		from: roleOrNull('The role before, or null when it is not about a role'),
		to: roleOrNull('The role after, or null when it is not about a role'),
		reason: textOrNull('The reason that was given, or null')
	}),
	{ description: 'What happened, the last first' }
);

const db = () => createDb(getEnv().DB);
const detail = { tags: ['People'] };

/** Roles, suspensions and appeals, for admins. */
export const internalPeople = new Elysia({ prefix: '/people' })
	.get(
		'',
		{
			detail: {
				...detail,
				summary: 'List people',
				description:
					'The highest role first, and then who joined last. People who deleted their account are left out. For admins.'
			},
			query: t.Object({
				q: t.Optional(
					t.String({
						maxLength: 100,
						description: 'Words to look for in names, usernames and emails. All must match.'
					})
				),
				filter: t.Optional(
					t.UnionEnum([...peopleFilters], {
						description:
							'`team` for staff and above, `suspended`, or `appeals` for open appeals that the person who asks can answer. `all` if left out.'
					})
				),
				page
			}),
			response: {
				200: t.Object(
					{
						people: t.Array(
							t.Object({
								id: text('ID of the person'),
								name: text('Display name'),
								username: textOrNull('Username, or null if none was chosen yet'),
								avatarUrl: textOrNull('Address of the picture, or null if there is none'),
								role: role('Role of the person'),
								suspended: t.Boolean({ description: 'Whether the account is suspended' })
							}),
							{ description: 'The people on this page' }
						),
						total,
						pages
					},
					{ description: 'One page of people' }
				),
				401: loginNeeded,
				403: notAdmin,
				422: problem('A query value is too long or has the wrong form'),
				500: noDatabase
			}
		},
		({ query }) => listPeople(db(), requireScope('people:manage'), query)
	)
	.get(
		'/appeals',
		{
			detail: {
				...detail,
				summary: 'Count the open appeals',
				description: 'Only those that the person who asks can answer. For admins.'
			},
			response: {
				200: t.Object(
					{ open: t.Integer({ description: 'How many appeals wait for an answer' }) },
					{ description: 'The number of open appeals' }
				),
				401: loginNeeded,
				403: notAdmin,
				500: noDatabase
			}
		},
		async () => ({ open: await countAppeals(db(), requireScope('people:manage')) })
	)
	.get(
		'/history',
		{
			detail: {
				...detail,
				summary: 'Show what happened to roles and accounts',
				description:
					'Every new role, suspension, end of a suspension and refused appeal, of everyone. For admins.'
			},
			query: t.Object({ page }),
			response: {
				200: t.Object({ entries, total, pages }, { description: 'One page of the history' }),
				401: loginNeeded,
				403: notAdmin,
				422: problem('The page has the wrong form'),
				500: noDatabase
			}
		},
		({ query }) => {
			requireScope('people:manage');
			return listHistory(db(), query);
		}
	)
	.get(
		'/:person',
		{
			detail: {
				...detail,
				summary: 'Show one person',
				description:
					'With their suspension, their history, and what the person who asks may change. For admins.'
			},
			params,
			response: {
				200: t.Object(
					{
						id: text('ID of the person'),
						name: text('Display name'),
						username: textOrNull('Username, or null if none was chosen yet'),
						avatarUrl: textOrNull('Address of the picture, or null if there is none'),
						email: textOrNull('Email address, or null if none is verified'),
						role: role('Role of the person. A suspended person gets it back afterwards.'),
						joinedAt: text('When the account was made, as an ISO 8601 time'),
						photos: t.Integer({ description: 'How many photos they uploaded that are ready' }),
						isYou: t.Boolean({ description: 'Whether this is the person who asks' }),
						canSuspend: t.Boolean({
							description: 'Whether the person who asks may suspend them and answer their appeals'
						}),
						albums: t.Union(
							[
								t.Object({
									made: t.Integer({ description: 'How many albums they have' }),
									limit: t.Integer({ description: 'How many albums they may have' }),
									canChange: t.Boolean({
										description: 'Whether the person who asks may change the number'
									})
								}),
								t.Null()
							],
							{ description: 'Null for people who may make none, or as many as they like' }
						),
						roles: t.Array(role('A role'), {
							description:
								'The roles that the person who asks may give them. Empty when they may not, and during a suspension.'
						}),
						suspension: t.Union(
							[
								t.Object({
									at: text('When it started, as an ISO 8601 time'),
									reason: textOrNull('Why, or null if that was not written down'),
									by: textOrNull('Name of who did it, or null if that was not written down'),
									appeal: t.Union(
										[
											t.Object({
												message: text('What the person wrote'),
												at: text('When they sent it, as an ISO 8601 time'),
												open: t.Boolean({ description: 'Whether it still waits for an answer' }),
												answer: textOrNull('Why it was refused, or null while it is open'),
												answeredAt: textOrNull('When it was refused, or null while it is open'),
												nextAt: textOrNull(
													'When they may send another one, or null while this one is open'
												)
											}),
											t.Null()
										],
										{ description: 'Their last appeal, or null if they sent none' }
									)
								}),
								t.Null()
							],
							{ description: 'The suspension, or null when they are not suspended' }
						),
						history: entries
					},
					{ description: 'The person' }
				),
				401: loginNeeded,
				403: notAdmin,
				404: noPerson,
				422: problem('The ID is too long'),
				500: noDatabase
			}
		},
		async ({ params }) => {
			const viewer = requireScope('people:manage');
			return found(await getPerson(db(), viewer, params.person));
		}
	)
	.put(
		'/:person/role',
		{
			detail: {
				...detail,
				summary: 'Change the role of a person',
				description:
					'Admins can make people `user`, `creator` or `staff`, and super admins also `admin`. Nobody can change themselves or a person of their own rank. Not during a suspension.'
			},
			params,
			body: t.Object({ role: role('The new role') }),
			response: {
				204: t.Void({ description: 'The person has this role' }),
				401: loginNeeded,
				403: notBelow,
				404: noPerson,
				409: problem(
					'`person-changed`: the person is suspended, or someone else changed them first. Nothing was changed.'
				),
				422: problem('There is no such role'),
				500: noDatabase
			}
		},
		async ({ params, body, status }) => {
			await setRole(db(), requireScope('people:manage'), params.person, body.role);
			return status(204, undefined);
		}
	)
	.put(
		'/:person/album-limit',
		{
			detail: {
				...detail,
				summary: 'Change how many albums a person may have',
				description:
					'Albums that they have already stay, also when there are more. For admins who rank above them.'
			},
			params,
			body: t.Object({
				albums: t.Integer({
					minimum: 0,
					maximum: mostAlbums,
					description: 'How many albums they may have in all'
				})
			}),
			response: {
				204: t.Void({ description: 'The person may have this many albums' }),
				401: loginNeeded,
				403: notBelow,
				404: noPerson,
				409: changed,
				422: problem(`The number is missing, or not from 0 to ${mostAlbums}`),
				500: noDatabase
			}
		},
		async ({ params, body, status }) => {
			await setAlbumLimit(db(), requireScope('people:manage'), params.person, body.albums);
			return status(204, undefined);
		}
	)
	.put(
		'/:person/suspension',
		{
			detail: {
				...detail,
				summary: 'Suspend a person',
				description:
					'From their next request on they can only log in, read the reason and appeal. Their photos and albums stay. For admins who rank above them.'
			},
			params,
			body: reason,
			response: {
				204: t.Void({ description: 'The account is suspended' }),
				401: loginNeeded,
				403: notBelow,
				404: noPerson,
				409: changed,
				422: problem('The reason is missing or too long'),
				500: noDatabase
			}
		},
		async ({ params, body, status }) => {
			await suspend(db(), requireScope('people:manage'), params.person, body.reason);
			return status(204, undefined);
		}
	)
	.delete(
		'/:person/suspension',
		{
			detail: {
				...detail,
				summary: 'End the suspension of a person',
				description:
					'They have their role back at once. An open appeal is answered with yes. For admins who rank above them.'
			},
			params,
			response: {
				204: t.Void({ description: 'The account works again' }),
				401: loginNeeded,
				403: notBelow,
				404: noPerson,
				409: changed,
				422: problem('The ID is too long'),
				500: noDatabase
			}
		},
		async ({ params, status }) => {
			await lift(db(), requireScope('people:manage'), params.person);
			return status(204, undefined);
		}
	)
	.post(
		'/:person/appeal/refuse',
		{
			detail: {
				...detail,
				summary: 'Refuse the open appeal of a person',
				description: `They stay suspended and may appeal again after ${daysBetweenAppeals} days. To accept an appeal, end the suspension. For admins who rank above them.`
			},
			params,
			body: reason,
			response: {
				204: t.Void({ description: 'The appeal is refused' }),
				401: loginNeeded,
				403: notBelow,
				404: noPerson,
				409: problem('`person-changed`: there is no open appeal any more. Nothing was changed.'),
				422: problem('The reason is missing or too long'),
				500: noDatabase
			}
		},
		async ({ params, body, status }) => {
			await refuseAppeal(db(), requireScope('people:manage'), params.person, body.reason);
			return status(204, undefined);
		}
	);
