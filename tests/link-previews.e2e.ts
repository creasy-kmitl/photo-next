import { expect, test, type APIRequestContext } from '@playwright/test';
import { logInWithCreasy } from './support/log-in';

const site = 'http://localhost:4173';
// In samples/albums.ts. The first is for people with the link, the second only for staff.
const unlisted = 'old-town-photo-walk';
const hidden = 'valentine-market-2027';
const withFaceSearch = 'hack-night-2026';

/** What an app reads when someone sends a link: it does not run JavaScript. */
async function read(request: APIRequestContext, path: string) {
	const html = await (await request.get(path)).text();
	const tag = (pattern: string) => html.match(new RegExp(pattern))?.[1]?.replaceAll('&amp;', '&');
	return {
		title: tag('<title>([^<]*)'),
		canonical: tag('rel="canonical" href="([^"]*)'),
		robots: tag('name="robots" content="([^"]*)'),
		og: (name: string) => tag(`property="og:${name}" content="([^"]*)`)
	};
}

test('a link to the site shows its name and picture', async ({ request }) => {
	const home = await read(request, '/?sort=oldest');
	expect(home.title).toBe('Creasy Photo');
	expect(home.og('title')).toBe('Creasy Photo');
	expect(home.canonical).toBe(`${site}/`);
	const picture = await request.get(home.og('image')!);
	expect(picture.headers()['content-type']).toBe('image/jpeg');
	// Search results are not for other search engines.
	expect((await read(request, '/?q=night')).robots).toBe('noindex');
});

test('a link to the terms or the privacy policy says what the page is', async ({ request }) => {
	for (const path of ['/terms', '/privacy']) {
		const legal = await read(request, path);
		expect(legal.canonical).toBe(site + path);
		expect(legal.og('description')).toContain('Creasy Photo');
	}
});

test('a link to an album shows its name on a card', async ({ request }) => {
	const album = await read(request, '/album/orientation-2026?section=');
	expect(album.title).toBe('ปฐมนิเทศนักศึกษาใหม่ 2569 · Creasy Photo');
	expect(album.og('title')).toBe('ปฐมนิเทศนักศึกษาใหม่ 2569');
	expect(album.og('description')).toContain('610 รูป');
	expect(album.canonical).toBe(`${site}/album/orientation-2026`);
	expect(album.robots).toBeUndefined();
	const card = await request.get(album.og('image')!);
	expect(card.status()).toBe(200);
	expect(card.headers()['content-type']).toBe('image/jpeg');
	expect((await card.body()).byteLength).toBeGreaterThan(20_000);
});

test('an album with face search has a card too', async ({ request }) => {
	const card = await request.get(`/album/${withFaceSearch}/card.jpg`);
	expect(card.status()).toBe(200);
	expect(card.headers()['content-type']).toBe('image/jpeg');
});

test('a link to a photo shows that photo', async ({ request }) => {
	const photo = 'sample-orientation-2026-609';
	const page = await read(request, `/album/orientation-2026?photo=${photo}`);
	expect(page.og('image')).toBe(`${site}/samples/pictures/orientation-2026/8.jpg`);
	expect(page.og('url')).toBe(`${site}/album/orientation-2026?photo=${photo}`);
	expect(page.canonical).toBe(`${site}/album/orientation-2026`);
});

test('an unlisted album has a card but stays out of search', async ({ request }) => {
	const album = await read(request, `/album/${unlisted}`);
	expect(album.robots).toBe('noindex');
	expect(album.canonical).toBeUndefined();
	const card = await request.get(album.og('image')!);
	expect(card.status()).toBe(200);
	expect(card.headers()['x-robots-tag']).toBe('noindex');
});

test('nothing about a hidden album gets out, not even through staff', async ({ page }) => {
	const missing = await page.request.get('/album/nothing-here/card.jpg');
	const card = () => page.request.get(`/album/${hidden}/card.jpg`);
	expect((await card()).status()).toBe(404);
	expect(await (await card()).text()).toBe(await missing.text());

	await page.goto(`/login?returnTo=/album/${hidden}`);
	await logInWithCreasy(page, 'boss');
	await page.goto(`/album/${hidden}`);
	await expect(page).toHaveTitle('Valentine Market 2027 · Creasy Photo');
	await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex');
	await expect(page.locator('meta[property^="og:"], meta[name="description"]')).toHaveCount(0);
	expect((await card()).status()).toBe(404);
});

test('search engines find the published albums only', async ({ request }) => {
	const robots = await (await request.get('/robots.txt')).text();
	expect(robots).toContain(`Sitemap: ${site}/sitemap.xml`);
	const response = await request.get('/sitemap.xml');
	expect(response.headers()['content-type']).toContain('application/xml');
	const sitemap = await response.text();
	expect(sitemap).toContain(`<loc>${site}/album/winter-market-2026</loc>`);
	expect(sitemap).not.toContain(unlisted);
	expect(sitemap).not.toContain(hidden);
});

test('links to the old site lead to the same album, photo and file', async ({ request }) => {
	const [photo] = (
		(await (await request.get(`/api/v1/albums/${unlisted}/photos`)).json()) as {
			photos: { id: string; thumbUrl: string }[];
		}
	).photos;
	/** Where this address leads at first. */
	const leadsTo = async (path: string, headers?: Record<string, string>) => {
		const answer = await request.get(path, { headers, maxRedirects: 0 });
		expect(answer.status()).toBe(302);
		return answer.headers().location;
	};
	expect(await leadsTo(`/gallery/${unlisted}?order=asc`)).toBe(`${site}/album/${unlisted}`);
	const card = await request.get('/og.png');
	expect(card.headers()['content-type']).toBe('image/jpeg');

	const host = 'photo-api.creasy.club';
	const shared = `/api/projects/${unlisted}/photos/${photo.id}/download?renditionType=thumbnail`;
	const page = `${site}/album/${unlisted}?photo=${photo.id}`;
	expect(await leadsTo(shared, { host, accept: 'text/html' })).toBe(page);
	expect((await request.get(page)).status()).toBe(200);
	expect(await leadsTo(shared, { host, accept: 'image/webp,*/*' })).toBe(
		new URL(photo.thumbUrl, site).href
	);
	expect((await request.get('/api/v1/albums', { headers: { host } })).status()).toBe(404);
});

test('an old link does not tell that a hidden album exists', async ({ request }) => {
	const answers = [hidden, 'no-such-album'].map(async (album) => {
		const answer = await request.get(`/gallery/${album}`, { maxRedirects: 0 });
		return [answer.status(), answer.headers().location?.replace(album, '')];
	});
	const [one, other] = await Promise.all(answers);
	expect(one).toEqual(other);
});
