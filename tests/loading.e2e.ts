import { expect, test, type Page } from '@playwright/test';

/** Holds back the data of every next page until the returned function is called. */
async function holdPages(page: Page) {
	let release = () => {};
	const released = new Promise<void>((resolve) => (release = resolve));
	await page.route(
		(url) => url.pathname.endsWith('__data.json'),
		async (route) => {
			await released;
			await route.continue();
		}
	);
	return release;
}

const loading = (page: Page) => page.getByText('กำลังโหลด', { exact: true });
const picture = (page: Page) =>
	page.locator('picture img').evaluate((image: HTMLImageElement) => image.currentSrc);

test('shows the web coder while another page takes long', async ({ page }) => {
	await page.goto('/');
	const release = await holdPages(page);
	await page.getByRole('banner').getByRole('link', { name: 'เข้าสู่ระบบ' }).click();
	await expect(loading(page)).toBeVisible();
	expect(await picture(page)).toMatch(/\/building\.[^/]*svg$/);

	release();
	await expect(page).toHaveURL(/\/login/);
	await expect(loading(page)).toBeHidden();
});

test('waits in the place of the albums, and leaves the search box', async ({ page }) => {
	await page.goto('/');
	const albums = page.getByRole('main').locator('a[href^="/album/"]');
	const release = await holdPages(page);
	const search = page.getByRole('textbox', { name: 'ค้นหาอัลบั้ม' });
	await search.fill('Freshy');
	await expect(loading(page)).toBeVisible();
	await expect(albums.first()).toBeHidden();
	await expect(search).toBeFocused();

	release();
	await expect(albums.first()).toHaveAttribute('href', /freshy/);
	await expect(loading(page)).toBeHidden();
});

test('shows nothing for a short wait', async ({ page }) => {
	await page.goto('/');
	await page.evaluate(() => {
		const seen = window as unknown as { scenes: number };
		seen.scenes = 0;
		new MutationObserver(() => {
			if (document.querySelector('picture')) seen.scenes++;
		}).observe(document.body, { childList: true, subtree: true });
	});
	await page.getByRole('link', { name: 'หน้า 2', exact: true }).click();
	await expect(page).toHaveURL('/?page=2');
	expect(await page.evaluate(() => (window as unknown as { scenes: number }).scenes)).toBe(0);
});

test('holds still for people who ask for less motion', async ({ page }) => {
	await page.emulateMedia({ reducedMotion: 'reduce' });
	await page.goto('/');
	const release = await holdPages(page);
	await page.getByRole('banner').getByRole('link', { name: 'เข้าสู่ระบบ' }).click();
	await expect(loading(page)).toBeVisible();
	expect(await picture(page)).toContain('building-still');
	release();

	await page.goto('/nothing-here');
	expect(await picture(page)).toContain('wrong-turn-still');
	await page.goto('/?q=nothing-like-this');
	expect(await picture(page)).toContain('unplugged-still');
});
