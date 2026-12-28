// Addresses that people may have kept from before the site moved to photo.creasy.club, and from the
// site that was there earlier. Albums and photos have the same slugs and IDs as they had there.
// `alchemy.run.ts` reads the hosts from here too.

/** Where this site was before. */
export const earlierHost = 'next.photo.creasy.club';
/** The API of the old site. Its share button gave links to photos here. */
export const oldApiHost = 'photo-api.creasy.club';

type Place = {
	path: string;
	search?: URLSearchParams;
	/** The photo that the link is for, and which copy of it. Where a page shows the link as a picture, that is what it needs. */
	picture?: { photo: string; copy: 'thumbUrl' | 'previewUrl' };
};

const pages: [RegExp, (id: string) => string][] = [
	[/^\/gallery\/([^/]+)(?:\/slideshow)?\/?$/, (album) => `/album/${album}`],
	[/^\/gallery\/?$/, () => '/'],
	[/^\/dashboard\/projects\/([^/]+)\/?$/, (album) => `/studio/albums/${album}`],
	[/^\/dashboard\/users\/?$/, () => '/studio/members'],
	[/^\/dashboard(?:\/.*)?$/, () => '/studio/albums'],
	[/^\/error\/?$/, () => '/login']
];
const photoFile = /^\/api\/projects\/([^/]+)\/photos\/([\w-]+)\/download\/?$/;

/** What only the old site understood. The rest stays, such as where a visitor came from. */
function searchOf(url: URL) {
	const search = new URLSearchParams(url.search);
	for (const name of ['order', 'interval', 'renditionType']) search.delete(name);
	return search;
}

/**
 * Where an old address leads on this site. Null for one that is gone, undefined for one that is not
 * old. It does not look whether the album exists, so it tells nobody that a hidden one does.
 */
export function oldLink(url: URL): Place | null | undefined {
	const search = searchOf(url);
	if (url.hostname === oldApiHost) {
		if (url.pathname === '/') return { path: '/' };
		const [, album, photo] = photoFile.exec(url.pathname) ?? [];
		if (!album || !photo) return null;
		const size = url.searchParams.get('renditionType');
		if (size === 'original') return { path: `/api/v1/photos/${photo}/download` };
		search.set('photo', photo);
		const copy = size === 'thumbnail' ? 'thumbUrl' : 'previewUrl';
		return { path: `/album/${album}`, search, picture: { photo, copy } };
	}
	for (const [pattern, path] of pages) {
		const found = pattern.exec(url.pathname);
		if (found) return { path: path(found[1] ?? ''), search };
	}
	if (url.hostname === earlierHost) return { path: url.pathname, search: url.searchParams };
}

/** Whether a page asks for this to show it as a picture, and not a person who follows a link. */
export function wantsPicture(headers: Headers) {
	const accept = headers.get('accept') ?? '';
	return (
		headers.get('sec-fetch-dest') === 'image' ||
		(accept.includes('image/') && !accept.includes('text/html'))
	);
}

/** An address on this site. A path that starts with `//` cannot lead to another one. */
export function onSite(site: string, { path, search }: Place) {
	const address = new URL(site);
	address.pathname = path;
	address.search = search?.toString() ?? '';
	return address.href;
}
