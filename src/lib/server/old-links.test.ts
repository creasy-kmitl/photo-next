import { expect, test } from 'vitest';
import { oldLink, onSite, wantsPicture } from './old-links';

const site = 'https://photo.creasy.club';
const api = 'https://photo-api.creasy.club';
const next = 'https://next.photo.creasy.club';

/** Undefined when the address is not an old one, null when it is gone. */
function leadsTo(address: string) {
	const place = oldLink(new URL(address));
	return place ? onSite(site, place) : place;
}

test.each([
	['/gallery/open-house', '/album/open-house'],
	['/gallery/open-house/', '/album/open-house'],
	['/gallery/งาน', '/album/%E0%B8%87%E0%B8%B2%E0%B8%99'],
	['/gallery/open-house?order=asc&utm_source=line', '/album/open-house?utm_source=line'],
	['/gallery/open-house/slideshow?interval=5', '/album/open-house'],
	['/gallery', '/'],
	['/dashboard', '/studio/albums'],
	['/dashboard/projects/some-id?order=desc', '/studio/albums/some-id'],
	['/dashboard/users', '/studio/members'],
	['/dashboard/something/else', '/studio/albums'],
	['/error?error=access_denied', '/login?error=access_denied']
])('leads the old page %s to %s', (from, to) => {
	expect(leadsTo(site + from)).toBe(site + to);
	expect(leadsTo(next + from)).toBe(site + to);
});

test.each(['/', '/album/open-house?photo=1', '/galleryx', '/studio/albums', '/api/v1/albums'])(
	'leaves %s alone, and brings it here from the earlier address',
	(path) => {
		expect(leadsTo(site + path)).toBeUndefined();
		expect(leadsTo(next + path)).toBe(site + path);
	}
);

test.each(['large', 'thumbnail', ''])('opens a shared photo in its album: %s', (size) => {
	expect(leadsTo(`${api}/api/projects/open/photos/a-1/download?renditionType=${size}`)).toBe(
		`${site}/album/open?photo=a-1`
	);
});

test('downloads the original of a shared photo', () => {
	expect(leadsTo(`${api}/api/projects/open/photos/a-1/download?renditionType=original`)).toBe(
		`${site}/api/v1/photos/a-1/download`
	);
});

test('has nothing for the rest of the old API, also where this site has the same path', () => {
	expect(leadsTo(`${api}/`)).toBe(`${site}/`);
	for (const path of ['/api/projects', '/api/v1/albums', '/api/auth/get-session', '/gallery/open'])
		expect(leadsTo(api + path)).toBeNull();
});

test('never leads to another website', () => {
	expect(leadsTo(`${next}//evil.com/a`)).toBe(`${site}//evil.com/a`);
	expect(leadsTo(`${next}/\\evil.com`)).toBe(`${site}//evil.com`);
	expect(leadsTo(`${site}/gallery/%2F%2Fevil.com`)).toBe(`${site}/album/%2F%2Fevil.com`);
});

test('knows a picture on a page from a link that someone opens', () => {
	const asks = (headers: Record<string, string>) => wantsPicture(new Headers(headers));
	expect(asks({ accept: 'image/avif,image/webp,*/*;q=0.8' })).toBe(true);
	expect(asks({ accept: '*/*', 'sec-fetch-dest': 'image' })).toBe(true);
	expect(asks({ accept: 'text/html,image/avif,*/*;q=0.8', 'sec-fetch-dest': 'document' })).toBe(
		false
	);
	expect(asks({ accept: '*/*' })).toBe(false);
	expect(asks({})).toBe(false);
});
