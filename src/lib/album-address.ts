import { albumSorts, type AlbumSort } from './album-sort';

type AlbumList = { q: string; category: string; sort: AlbumSort; page?: number };

/** The address of the home page for one search. Leaves out what is the same as the default. */
export function albumAddress({ q, category, sort, page = 1 }: AlbumList) {
	const query = Object.entries({
		q,
		category,
		sort: sort === albumSorts[0] ? '' : sort,
		page: page === 1 ? '' : String(page)
	}).filter(([, value]) => value);
	return query.length ? `/?${new URLSearchParams(query)}` : '/';
}
