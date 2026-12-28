import { expect, test } from '@playwright/test';

test('says the same about a missing page, a missing album and a hidden album', async ({ page }) => {
	const texts = [];
	// The last one is in samples/albums.ts, but is not published.
	for (const path of ['/nothing-here', '/album/nothing-here', '/album/valentine-market-2027']) {
		const response = await page.goto(path);
		expect(response?.status()).toBe(404);
		await expect(page.getByRole('heading', { level: 1 })).toHaveText('ไม่พบหน้านี้');
		texts.push(await page.getByRole('main').innerText());
	}
	expect(new Set(texts).size).toBe(1);
	await expect(page).toHaveTitle('ไม่พบหน้านี้ · Creasy Photo');
	await expect(page.getByRole('link', { name: 'ลองใหม่' })).toBeHidden();
	await expect(page.getByRole('link', { name: 'กลับหน้าแรก' })).toBeHidden();
});

test('shows the missing page in English', async ({ page }) => {
	await page.goto('/nothing-here');
	await page.getByRole('banner').getByRole('button', { name: 'ภาษา ไทย' }).click();
	await page.getByRole('menuitemradio', { name: 'English' }).click();
	await expect(page.getByRole('heading', { level: 1 })).toHaveText('Page not found');
	await expect(page.locator('html')).toHaveAttribute('lang', 'en');
});

test('offers to try again when a page fails to load', async ({ page }) => {
	await page.goto('/privacy');
	// A click before the page has started asks the server for the next one, which does not fail.
	await expect(page.locator('#svelte-announcer')).toBeAttached();
	const data = (url: URL) => url.pathname.endsWith('__data.json');
	await page.route(data, async (route) => {
		// Only the page itself fails. When everything does, the browser asks the server again.
		const response = await route.fetch();
		const [answer] = (await response.text()).split('\n');
		const body = JSON.parse(answer) as { nodes: unknown[] };
		body.nodes[body.nodes.length - 1] = {
			type: 'error',
			status: 500,
			error: { status: 500, message: 'secret detail' }
		};
		await route.fulfill({ response, body: JSON.stringify(body) + '\n' });
	});
	await page.getByRole('link', { name: 'อัลบั้ม', exact: true }).click();
	await expect(page.getByRole('heading', { level: 1 })).toHaveText('เปิดหน้านี้ไม่ได้');
	await expect(page.getByText('secret detail')).toBeHidden();
	const width = async (name: string) =>
		(await page.getByRole('link', { name }).boundingBox())?.width;
	expect(await width('ลองใหม่')).toBeCloseTo((await width('กลับหน้าแรก'))!, 0);

	await page.unroute(data);
	await page.getByRole('link', { name: 'ลองใหม่' }).click();
	await expect(page).toHaveURL('/');
	await expect(page.getByRole('heading', { level: 1 })).toHaveText('อัลบั้ม');
});

test('searches albums from the missing page, also without JavaScript', async ({ browser }) => {
	for (const javaScriptEnabled of [true, false]) {
		const context = await browser.newContext({ javaScriptEnabled });
		const page = await context.newPage();
		await page.goto('/album/nothing-here');
		await page.getByRole('textbox', { name: 'ค้นหาอัลบั้ม' }).fill('winter');
		await page.getByRole('button', { name: 'ค้นหา', exact: true }).click();
		await expect(page).toHaveURL('/?q=winter');
		await expect(page.getByRole('main').locator('a[href*="/album/"]')).toHaveCount(1);
		await context.close();
	}
});
