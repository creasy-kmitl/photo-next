import { t } from 'elysia';

/** What Elysia sends when a route fails. Use it for every error status a route can return. */
export const problem = (description: string) =>
	t.Object(
		{
			type: t.String({ description: 'Kind of problem, the same as `code`' }),
			code: t.String({ description: 'Name to check for in code, such as `not-found`' }),
			title: t.String({ description: 'Short text for people' }),
			status: t.Integer({ description: 'The HTTP status' })
		},
		{ description }
	);
