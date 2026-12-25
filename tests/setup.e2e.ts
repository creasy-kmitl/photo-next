import { expect, test } from '@playwright/test';

test('shows Thai first, with both fonts loaded', async ({ page }) => {
	await page.goto('/');

	await expect(page.locator('html')).toHaveAttribute('lang', 'th');
	await expect(page.getByRole('heading', { level: 1 })).toHaveText('โครงโปรเจกต์พร้อมแล้ว');
	await expect(page.getByTestId('font-interface')).toHaveCSS(
		'font-family',
		/^"IBM Plex Sans Thai",/
	);
	await expect(page.getByTestId('font-reading')).toHaveCSS(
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

test('reads D1 on the server, and again from the browser through Eden', async ({ page }) => {
	await page.goto('/');
	await expect(page.getByTestId('database')).toHaveText('อ่านจาก D1 ได้แล้ว');

	const response = page.waitForResponse('**/api/internal/health');
	await page.getByRole('button', { name: 'เช็กอีกครั้ง' }).click();

	expect(await (await response).json()).toEqual({
		status: 'ok',
		database: 'อ่านจาก D1 ได้แล้ว',
		storage: 'ok'
	});
	await expect(page.getByTestId('database')).toHaveText('อ่านจาก D1 ได้แล้ว');
});

test('switches to English and remembers it', async ({ page }) => {
	await page.goto('/');
	await page.getByRole('button', { name: 'ภาษา ไทย' }).click();
	await expect(page.getByRole('menuitemradio', { name: 'ไทย' })).toBeChecked();
	await page.getByRole('menuitemradio', { name: 'English' }).click();

	await expect(page.locator('html')).toHaveAttribute('lang', 'en');
	await page.reload();
	await expect(page.locator('html')).toHaveAttribute('lang', 'en');
	await expect(page).toHaveURL('/');
});

test('serves Better Auth', async ({ request }) => {
	expect(await (await request.get('/api/auth/ok')).json()).toEqual({ ok: true });
});

test('has no API docs page in production', async ({ request }) => {
	for (const path of ['/api/openapi', '/api/openapi/json', '/api/openapi/login.json']) {
		expect((await request.get(path)).status()).toBe(404);
	}
});
