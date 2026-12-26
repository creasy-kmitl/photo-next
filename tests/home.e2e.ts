import { expect, test, type Page } from '@playwright/test';

// The preview server starts with the sample albums in samples/albums.ts.
const cards = (page: Page) => page.getByRole('main').locator('a[href^="/album/"]');
const search = (page: Page) => page.getByRole('textbox', { name: 'ค้นหาอัลบั้ม' });

test('shows published albums, newest first, and loads older ones', async ({ page }) => {
	await page.goto('/');
	await expect(cards(page)).toHaveCount(12);
	await expect(cards(page).first()).toContainText('Winter Market 2026');
	await expect(cards(page).first()).toContainText('ตลาดนัดกลางคืนส่งท้ายปี');
	await expect(cards(page).first()).toContainText('412 รูป');
	const widths = () =>
		cards(page)
			.first()
			.locator('img')
			.evaluateAll((images: HTMLImageElement[]) => images.map((image) => image.naturalWidth));
	// The cover, then the album's logo.
	await expect.poll(widths).toEqual([960, 200]);
	await expect(cards(page).filter({ hasText: 'ลอยกระทง' }).locator('img')).toHaveCount(1);

	const older = page.getByRole('button', { name: 'ดูอัลบั้มเก่ากว่านี้' });
	await older.click();
	await expect(cards(page)).toHaveCount(22);
	await expect(older).toBeHidden();
	await expect(page.getByText('Photo Walk')).toBeHidden();
	await expect(page.getByText('Valentine Market')).toBeHidden();
});

test('gives every cover the same size, whatever text is below it', async ({ page }) => {
	await page.goto('/');
	const sizes = await cards(page).evaluateAll((links) =>
		links.map((link) => {
			const { width, height } = link.firstElementChild!.getBoundingClientRect();
			return `${Math.round(width)}x${Math.round(height)}`;
		})
	);
	expect(sizes).toHaveLength(12);
	expect(new Set(sizes).size).toBe(1);
});

test('says so when older albums fail to load, and can try again', async ({ page }) => {
	await page.goto('/');
	await page.route('**/api/v1/albums?*', (route) => route.abort());
	const older = page.getByRole('button', { name: 'ดูอัลบั้มเก่ากว่านี้' });
	await older.click();
	await expect(page.getByRole('alert')).toBeVisible();

	await page.unroute('**/api/v1/albums?*');
	await older.click();
	await expect(cards(page)).toHaveCount(22);
	await expect(page.getByRole('alert')).toBeHidden();
});

test('searches while typing, together with a category', async ({ page }) => {
	await page.goto('/');
	await search(page).pressSequentially('เฟรชชี่', { delay: 60 });
	await expect(page).toHaveURL(/\?q=/);
	await expect(cards(page)).toHaveCount(8);
	await expect(search(page)).toBeFocused();
	await expect(search(page)).toHaveValue('เฟรชชี่');

	const sport = page.getByRole('link', { name: 'กีฬา', exact: true });
	await sport.click();
	await expect(cards(page)).toHaveCount(3);
	await expect(sport).toHaveAttribute('aria-current', 'true');

	await page.reload();
	await expect(search(page)).toHaveValue('เฟรชชี่');
	await expect(cards(page)).toHaveCount(3);

	await page.goBack();
	await expect(cards(page)).toHaveCount(8);
	await expect(search(page)).toHaveValue('เฟรชชี่');
});

test('offers the way back when nothing matches, and never finds hidden albums', async ({
	page
}) => {
	await page.goto('/?q=valentine');
	await expect(page.getByText('ไม่พบอัลบั้มที่ตรงกัน')).toBeVisible();
	await expect(cards(page)).toHaveCount(0);

	await page.getByRole('link', { name: 'ดูอัลบั้มทั้งหมด' }).click();
	await expect(cards(page)).toHaveCount(12);
	await expect(search(page)).toHaveValue('');
});

test('searches without JavaScript', async ({ browser }) => {
	const context = await browser.newContext({ javaScriptEnabled: false });
	const page = await context.newPage();
	await page.goto('/?category=concert');
	await search(page).fill('Rooftop');
	await search(page).press('Enter');
	await expect(cards(page)).toHaveCount(1);
	await expect(page).toHaveURL('/?category=concert&q=Rooftop');
	await context.close();
});

test('refuses broken queries', async ({ request }) => {
	for (const query of ['limit=0', 'limit=51', 'after=nonsense', `q=${'a'.repeat(101)}`]) {
		expect((await request.get(`/api/v1/albums?${query}`)).status(), query).toBe(422);
	}
});
