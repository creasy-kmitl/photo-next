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

/** What an address of the home page asks for: the reverse of `albumAddress`. */
export function readAlbumAddress({ searchParams }: URL): Required<AlbumList> {
	const read = (name: string) => searchParams.get(name)?.trim().slice(0, 100) ?? '';
	const page = Number(read('page'));
	return {
		q: read('q'),
		category: read('category'),
		sort: albumSorts.find((sort) => sort === read('sort')) ?? albumSorts[0],
		page: Number.isInteger(page) && page > 0 ? Math.min(page, 10_000) : 1
	};
}
