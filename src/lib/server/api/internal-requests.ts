import { Elysia, t } from 'elysia';
import { longestPurpose, longestTeam, mostAlbums } from '#lib/creator-request.js';
import { hasAlbumLimit, readAlbumLimit } from '../album-limit';
import {
	approveRequest,
	lastRequest,
	listRequests,
	mayAsk,
	refuseRequest,
	requestFilters,
	sendRequest
} from '../creator-requests';
import { createDb } from '../db';
import { roles } from '../db/schema';
import { getEnv } from '../env';
import { longestReason } from '../people';
import { text, textOrNull } from './fields';
import { problem } from './problem';
import { requireLogin, requireScope } from './request';

const loginNeeded = problem('Nobody is logged in');
const notAdmin = problem('The person is not an admin, or the account is suspended');
const noRequest = problem('There is no such request');
const answered = problem(
	'`person-changed`: someone else answered it first, or the person cannot use an answer any more. Nothing was changed.'
);
const noDatabase = problem('The database cannot be reached');

const albums = (description: string) => t.Integer({ minimum: 1, maximum: mostAlbums, description });
const status = t.UnionEnum([...requestFilters], {
	description: '`open` while it waits for an answer, then `approved` or `rejected`'
});
const wish = {
	team: text('The club, faculty or team that the photos are for'),
	purpose: text('What they want to do with it'),
	albums: t.Integer({ description: 'How many albums they want to have in all' })
};
const made = t.Integer({ description: 'How many albums they have' });
const limit = t.Integer({ description: 'How many albums they may have' });
const person = {
	id: text('ID of the person'),
	name: text('Display name'),
	username: textOrNull('Username, or null if none was chosen yet'),
	avatarUrl: textOrNull('Address of the picture, or null if there is none'),
	role: t.UnionEnum([...roles], { description: 'Role of the person' }),
	made,
	limit
};
const page = t.Optional(
	t.Integer({ minimum: 1, maximum: 10_000, description: 'Page to show, 1 if left out' })
);
const total = t.Integer({ description: 'How many match, on all pages together' });
const pages = t.Integer({ description: 'How many pages there are. 0 when nothing matches.' });
const params = t.Object({
	request: t.String({ maxLength: 100, description: 'ID of the request' })
});

const db = () => createDb(getEnv().DB);
const detail = { tags: ['Requests'] };

/** Asking to make albums, and the answers of the admins. */
export const internalRequests = new Elysia()
	.get(
		'/creator-request',
		{
			detail: {
				...detail,
				summary: 'Show the own request to make albums',
				description:
					'What the person who asks may do now, and their last request. For everyone who is logged in.'
			},
			response: {
				200: t.Object(
					{
						mayAsk: t.Boolean({
							description:
								'Whether they may ask: people with a verified address of KMITL, and people who may make a certain number of albums already'
						}),
						albums: t.Union([t.Object({ made, limit }), t.Null()], {
							description: 'Their albums, or null if they may make none, or as many as they like'
						}),
						last: t.Union(
							[
								t.Object({
									...wish,
									status,
									at: text('When it was sent, as an ISO 8601 time'),
									answer: textOrNull('Why it was refused, or null')
								}),
								t.Null()
							],
							{ description: 'Their last request, or null if they sent none' }
						)
					},
					{ description: 'What they may do, and the request' }
				),
				401: loginNeeded,
				500: noDatabase
			}
		},
		async () => {
			const user = requireLogin();
			const [last, albums] = await Promise.all([
				lastRequest(db(), user.id),
				hasAlbumLimit(user) ? readAlbumLimit(db(), user.id) : undefined
			]);
			return { mayAsk: mayAsk(user), albums: albums ?? null, last };
		}
	)
	.post(
		'/creator-request',
		{
			detail: {
				...detail,
				summary: 'Ask to make albums, or to make more of them',
				description:
					'One request at a time. The super admins get an email about it. For people with a verified address of KMITL, and people who may make a certain number of albums already.'
			},
			body: t.Object({
				team: t.String({
					maxLength: longestTeam,
					pattern: '\\S',
					description: 'The club, faculty or team that the photos are for'
				}),
				purpose: t.String({
					maxLength: longestPurpose,
					pattern: '\\S',
					description: 'What they want to do with it'
				}),
				albums: albums(
					'How many albums they want to have in all. More than now, for someone who makes albums already.'
				)
			}),
			response: {
				204: t.Void({ description: 'The admins can read it' }),
				401: loginNeeded,
				403: problem('`cannot-ask`: this person may not ask, or the account is suspended'),
				409: problem('`request-open`: one waits for an answer already'),
				422: problem(
					'A value is missing or too long, or `not-more` when they may have this many albums already'
				),
				500: noDatabase
			}
		},
		async ({ body, status }) => {
			await sendRequest(db(), requireLogin(), body);
			return status(204, undefined);
		}
	)
	.get(
		'/creator-requests',
		{
			detail: {
				...detail,
				summary: 'List the requests to make albums',
				description:
					'Those that wait for an answer come in the order they were sent, and the others with the last answer first. For admins.'
			},
			query: t.Object({
				filter: t.Optional(
					t.UnionEnum([...requestFilters], { description: 'Which requests. `open` if left out.' })
				),
				page
			}),
			response: {
				200: t.Object(
					{
						requests: t.Array(
							t.Object({
								id: text('ID of the request'),
								...wish,
								status,
								at: text('When it was sent, as an ISO 8601 time'),
								answer: textOrNull('Why it was refused, or null'),
								answeredAt: textOrNull('When it was answered, or null while it waits'),
								answeredBy: textOrNull(
									'Name of who answered. Empty when they deleted their account, null while it waits.'
								),
								person: t.Object(
									{
										...person,
										email: textOrNull('Email address, or null if none is verified')
									},
									{ description: 'Who sent it' }
								)
							}),
							{ description: 'The requests on this page' }
						),
						total,
						pages
					},
					{ description: 'One page of requests' }
				),
				401: loginNeeded,
				403: notAdmin,
				422: problem('A query value has the wrong form'),
				500: noDatabase
			}
		},
		({ query }) => {
			requireScope('people:manage');
			return listRequests(db(), query);
		}
	)
	.post(
		'/creator-requests/:request/approve',
		{
			detail: {
				...detail,
				summary: 'Approve a request',
				description:
					'Someone without a role becomes `creator`, and everyone may have this many albums in all. For admins.'
			},
			params,
			body: t.Object({
				albums: albums(
					'How many albums they may have in all, which can differ from what they asked'
				)
			}),
			response: {
				204: t.Void({ description: 'The person can make albums' }),
				401: loginNeeded,
				403: notAdmin,
				404: noRequest,
				409: answered,
				422: problem(`The number is missing, or not from 1 to ${mostAlbums}`),
				500: noDatabase
			}
		},
		async ({ params, body, status }) => {
			const { id } = requireScope('people:manage');
			await approveRequest(db(), id, params.request, body.albums);
			return status(204, undefined);
		}
	)
	.post(
		'/creator-requests/:request/refuse',
		{
			detail: {
				...detail,
				summary: 'Refuse a request',
				description: 'Nothing changes for the person, who can read why and ask again. For admins.'
			},
			params,
			body: t.Object({
				reason: t.String({
					maxLength: longestReason,
					pattern: '\\S',
					description: 'Why. The person can read it.'
				})
			}),
			response: {
				204: t.Void({ description: 'The request is refused' }),
				401: loginNeeded,
				403: notAdmin,
				404: noRequest,
				409: answered,
				422: problem('The reason is missing or too long'),
				500: noDatabase
			}
		},
		async ({ params, body, status }) => {
			const { id } = requireScope('people:manage');
			await refuseRequest(db(), id, params.request, body.reason);
			return status(204, undefined);
		}
	);
