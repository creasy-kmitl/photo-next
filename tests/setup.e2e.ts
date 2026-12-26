import { expect, test } from '@playwright/test';

test('shows Thai first', async ({ page }) => {
	await page.goto('/');

	await expect(page.locator('html')).toHaveAttribute('lang', 'th');
	await expect(page.getByRole('heading', { level: 1 })).toHaveText('อัลบั้ม');
});

test('loads both fonts', async ({ page }) => {
	await page.goto('/return-check/a');
	await expect(page.getByRole('heading', { level: 1 })).toHaveCSS(
		'font-family',
		/^"IBM Plex Sans Thai",/
	);
	await expect(page.getByText('ใช้แทนหน้าอัลบั้มชั่วคราว')).toHaveCSS(
		'font-family',
		/^"IBM Plex Sans Thai Looped",/
	);

	const loaded = await page.evaluate(async () => {
		await document.fonts.ready;
		return [...document.fonts]
			.filter((font) => font.status === 'loaded')
			.map((font) => font.family);
	});
	expect(loaded.map((family) => family.replaceAll('"', ''))).toEqual(
		expect.arrayContaining(['IBM Plex Sans Thai', 'IBM Plex Sans Thai Looped'])
	);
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

test('serves Better Auth', async ({ request }) => {
	expect(await (await request.get('/api/auth/ok')).json()).toEqual({ ok: true });
});

test('has no API docs page in production', async ({ request }) => {
	for (const path of ['/api/openapi', '/api/openapi/json', '/api/openapi/login.json']) {
		expect((await request.get(path)).status()).toBe(404);
	}
});
