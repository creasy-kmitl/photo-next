/** The page numbers to show, at most seven places. A `null` is a gap. */
export function pageNumbers(page: number, pages: number): (number | null)[] {
	const range = (from: number, to: number) =>
		Array.from({ length: to - from + 1 }, (_, index) => from + index);

	if (pages <= 7) return range(1, pages);
	if (page <= 4) return [...range(1, 5), null, pages];
	if (page >= pages - 3) return [1, null, ...range(pages - 4, pages)];
	return [1, null, ...range(page - 1, page + 1), null, pages];
}
