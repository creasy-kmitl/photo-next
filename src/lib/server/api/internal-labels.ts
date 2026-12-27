import { Elysia, t } from 'elysia';
import { createDb } from '../db';
import { getEnv } from '../env';
import {
	addLabel,
	deleteLabel,
	labelKinds,
	listLabels,
	longestLabel,
	renameLabel
} from '../labels';
import { text, textOrNull } from './fields';
import { problem } from './problem';
import { found, requireScope } from './request';

const loginNeeded = problem('Nobody is logged in');
const notAdmin = problem('The person is not an admin, or the account is suspended');
const noLabel = problem('There is no such category or tag');
const taken = problem('`name-taken`: another one has this name. Nothing was changed.');
const noDatabase = problem('The database cannot be reached');

const kind = t.UnionEnum([...labelKinds], { description: 'Which of the two lists' });
const one = t.Object({
	kind,
	id: t.String({ maxLength: 100, description: 'ID of the category or tag' })
});
const body = t.Object({
	name: t.String({
		maxLength: longestLabel,
		pattern: '\\S',
		description: 'The name. Spaces around it are taken off.'
	}),
	nameEn: t.Optional(
		t.Union([t.String({ maxLength: longestLabel }), t.Null()], {
			description: 'The name in English. Null, empty or left out for none.'
		})
	)
});
const labels = (description: string) =>
	t.Array(
		t.Object({
			id: text('ID that never changes'),
			name: text('The name'),
			nameEn: textOrNull('Name in English, or null if it has none'),
			albums: t.Integer({ description: 'How many albums have it, hidden ones too' })
		}),
		{ description }
	);

const db = () => createDb(getEnv().DB);
const detail = { tags: ['Categories and tags'] };

/** The names that albums are sorted under, for admins. */
export const internalLabels = new Elysia({ prefix: '/labels' })
	.get(
		'',
		{
			detail: {
				...detail,
				summary: 'List every category and tag',
				description: 'With the number of albums that have it. For admins.'
			},
			response: {
				200: t.Object(
					{ categories: labels('The categories, in order'), tags: labels('The tags, by name') },
					{ description: 'Both lists' }
				),
				401: loginNeeded,
				403: notAdmin,
				500: noDatabase
			}
		},
		() => {
			requireScope('categories:write');
			return listLabels(db());
		}
	)
	.post(
		'/:kind',
		{
			detail: {
				...detail,
				summary: 'Add a category or a tag',
				description: 'A category goes to the end of its list. For admins.'
			},
			params: t.Object({ kind }),
			body,
			response: {
				201: t.Object({ id: text('ID of the new one') }, { description: 'It was added' }),
				401: loginNeeded,
				403: notAdmin,
				409: taken,
				422: problem('The name is missing or too long, or there is no such list'),
				500: noDatabase
			}
		},
		async ({ params, body, status }) => {
			requireScope('categories:write');
			return status(201, await addLabel(db(), params.kind, body));
		}
	)
	.put(
		'/:kind/:id',
		{
			detail: {
				...detail,
				summary: 'Rename a category or a tag',
				description:
					'Changes it on every album that has it. Its slug stays, so links keep working. For admins.'
			},
			params: one,
			body,
			response: {
				204: t.Void({ description: 'It has the new name' }),
				401: loginNeeded,
				403: notAdmin,
				404: noLabel,
				409: taken,
				422: problem('The name is missing or too long, or there is no such list'),
				500: noDatabase
			}
		},
		async ({ params, body, status }) => {
			requireScope('categories:write');
			found((await renameLabel(db(), params.kind, params.id, body)) || undefined);
			return status(204, undefined);
		}
	)
	.delete(
		'/:kind/:id',
		{
			detail: {
				...detail,
				summary: 'Delete a category or a tag',
				description: 'Albums that have it stay, without it. For admins.'
			},
			params: one,
			response: {
				204: t.Void({ description: 'It is gone' }),
				401: loginNeeded,
				403: notAdmin,
				404: noLabel,
				422: problem('There is no such list'),
				500: noDatabase
			}
		},
		async ({ params, status }) => {
			requireScope('categories:write');
			found((await deleteLabel(db(), params.kind, params.id)) || undefined);
			return status(204, undefined);
		}
	);
