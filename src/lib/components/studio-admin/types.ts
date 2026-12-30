import type { listRequests } from '#lib/server/creator-requests.js';
import type { getPerson, listHistory, listPeople } from '#lib/server/people.js';

type Data<Load extends (...values: never[]) => Promise<unknown>> = NonNullable<
	Awaited<ReturnType<Load>>
>;

export type PeopleList = Data<typeof listPeople>;
export type Person = Data<typeof getPerson>;
export type Entry = Data<typeof listHistory>['entries'][number];

/** What an admin is about to do. */
export type Ask = { kind: 'role'; to: Person['role'] } | { kind: 'suspend' | 'lift' | 'refuse' };
export type CreatorRequest = Data<typeof listRequests>['requests'][number];
