import { expect, test } from '@playwright/test';

test('shows Thai first', async ({ page }) => {
	await page.goto('/');

	await expect(page.locator('html')).toHaveAttribute('lang', 'th');
	await expect(page.getByRole('heading', { level: 1 })).toHaveText('อัลบั้ม');
});

// The font for long text is not here: no page has one yet.
test('loads the Thai font', async ({ page }) => {
	await page.goto('/album/color-sports-2026');
	await expect(page.getByRole('heading', { level: 1 })).toHaveCSS(
		'font-family',
		/^"IBM Plex Sans Thai",/
	);
	const loaded = await page.evaluate(async () => {
		await document.fonts.ready;
		return [...document.fonts]
			.filter((font) => font.status === 'loaded')
			.map((font) => font.family.replaceAll('"', ''));
	});
	expect(loaded).toContain('IBM Plex Sans Thai');
});

test('reaches D1 and R2', async ({ request }) => {
	expect(await (await request.get('/api/internal/health')).json()).toEqual({
		status: 'ok',
		database: 'ok',
		storage: 'ok'
	});
});

test('switches to English and remembers it', async ({ page }) => {
	await page.goto('/');
	await page.getByRole('banner').getByRole('button', { name: 'ภาษา ไทย' }).click();
	await expect(page.getByRole('menuitemradio', { name: 'ไทย' })).toBeChecked();
	await page.getByRole('menuitemradio', { name: 'English' }).click();

	await expect(page.locator('html')).toHaveAttribute('lang', 'en');
	await page.reload();
	await expect(page.locator('html')).toHaveAttribute('lang', 'en');
	await expect(page).toHaveURL('/');
});

test('has the language, privacy and terms in the footer', async ({ page }) => {
	const footer = page.getByRole('contentinfo');
	for (const [link, path] of [
		['นโยบายความเป็นส่วนตัว', '/privacy'],
		['ข้อกำหนดการใช้งาน', '/terms']
	]) {
		await page.goto('/');
		await footer.getByRole('link', { name: link }).click();
		await expect(page).toHaveURL(path);
		await expect(page.getByRole('heading', { level: 1 })).toHaveText(link);
	}

	await footer.getByRole('button', { name: 'ภาษา ไทย' }).click();
	await page.getByRole('menuitemradio', { name: 'English' }).click();
	await expect(page.getByRole('heading', { level: 1 })).toHaveText('Terms of service');
});

test('says whom to write to, and names the services that see visitors', async ({ page }) => {
	for (const path of ['/privacy', '/terms']) {
		await page.goto(path);
		const contact = page.getByRole('main').getByRole('link', { name: 'me@suwizx.dev' });
		await expect(contact.first()).toHaveAttribute('href', 'mailto:me@suwizx.dev');
	}
	await page.goto('/privacy');
	for (const service of ['Cloudflare', 'Creasy', 'Google', 'OpenFreeMap']) {
		await expect(page.getByRole('main').getByText(service, { exact: true })).toBeVisible();
	}
});

test('lets Cloudflare add nothing to a page', async ({ request }) => {
	for (const path of ['/', '/login', '/no-such-page'])
		expect((await request.get(path)).headers()['cache-control'], path).toContain('no-transform');
});

test('sends pages compressed to browsers that can read that', async ({ request }) => {
	for (const path of ['/', '/album/color-sports-2026', '/no-such-page']) {
		const get = async (accepted: string) => {
			const answer = await request.get(path, { headers: { 'accept-encoding': accepted } });
			return { encoding: answer.headers()['content-encoding'], text: await answer.text() };
		};
		const plain = await get('identity');
		expect(plain.encoding, path).toBeUndefined();
		expect(await get('gzip, deflate, br, zstd'), path).toEqual({ ...plain, encoding: 'br' });
		expect(await get('gzip'), path).toEqual({ ...plain, encoding: 'gzip' });
	}
});

test('serves Better Auth', async ({ request }) => {
	expect(await (await request.get('/api/auth/ok')).json()).toEqual({ ok: true });
});

test('has no API docs page in production', async ({ request }) => {
	for (const page of ['', '/json', '/v1.json', '/internal.json', '/login.json']) {
		expect((await request.get(`/api/openapi${page}`)).status()).toBe(404);
	}
});

test('says which API versions there are when someone asks for another one', async ({ request }) => {
	const response = await request.get('/api/v99/albums');
	expect(response.status()).toBe(404);
	expect(await response.json()).toMatchObject({
		code: 'unknown-api-version',
		detail: 'Use one of these: /api/v1'
	});
	expect((await request.get('/api/v1/albums')).status()).toBe(200);
});
