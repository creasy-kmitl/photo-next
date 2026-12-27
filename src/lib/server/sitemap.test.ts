import { expect, test } from 'vitest';
import { sitemap } from './sitemap';

test('lists the home page and the albums', () => {
	const changedAt = new Date(Date.UTC(2026, 11, 5));
	const xml = sitemap('https://photo.example', [{ slug: 'open-house', changedAt }]);
	expect(xml).toContain('<loc>https://photo.example/</loc>');
	expect(xml).toContain(
		'<loc>https://photo.example/album/open-house</loc><lastmod>2026-12-05T00:00:00.000Z</lastmod>'
	);
});
