import { error, type RequestEvent } from '@sveltejs/kit';
import { createApi } from '../api';
import { peopleFilters } from './people';

export const pageNumber = (url: URL) =>
	Math.min(Math.max(Math.trunc(Number(url.searchParams.get('page'))) || 1, 1), 10_000);

/** What the list of people shows, and the person that is open beside it. */
export async function loadPeople(
	{ fetch, url }: Pick<RequestEvent, 'fetch' | 'url'>,
	id: string | undefined,
	onlyAppeals = false
) {
	const { people } = createApi(url.origin, fetch).internal;
	const query = onlyAppeals ? '' : (url.searchParams.get('q') ?? '').trim().slice(0, 100);
	const wanted = url.searchParams.get('show');
	const filter = onlyAppeals ? 'appeals' : (peopleFilters.find((one) => one === wanted) ?? 'all');
	const page = pageNumber(url);
	const [list, person] = await Promise.all([
		people.get({ query: { q: query || undefined, filter, page } }),
		id === undefined ? null : people({ person: id }).get()
	]);
	if (person?.error) error(person.error.status === 500 ? 500 : 404);
	if (!list.data) error(500);
	return { list: list.data, person: person?.data ?? null, query, filter, page };
}
