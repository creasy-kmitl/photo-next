import { execFileSync } from 'node:child_process';
import { encode } from 'uqr';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { logInWithCreasy } from './support/log-in';

// The preview server starts with the sample albums in samples/albums.ts.
const album = '/album/color-sports-2026';
const tiles = (page: Page) => page.locator('main [data-photo]');
const sections = (page: Page) => page.getByRole('navigation', { name: 'ช่วงงาน' });
const viewer = (page: Page) => page.getByRole('dialog');
/** For tests about certain sample photos, which are numbered from the oldest. */
const oldestFirst = (page: Page) =>
	page
		.context()
		.addCookies([{ name: 'photo_sort', value: 'oldest', url: test.info().project.use.baseURL! }]);

/**
 * Waits until the page listens to the keyboard. The photos are there before its script is, and a key
 * that is pressed in between does nothing.
 */
async function listening(page: Page) {
	const choosing = page.getByRole('button', { name: 'กำลังเลือก' });
	await expect(async () => {
		await page.keyboard.press('Control+a');
		await expect(choosing).toBeVisible({ timeout: 500 });
	}).toPass();
	await page.keyboard.press('Escape');
	await expect(choosing).toBeHidden();
	// A key that came too early made the browser mark all the text.
	await page.evaluate(() => getSelection()!.removeAllRanges());
}

test('opens from the home page, with its details and photos', async ({ page }) => {
	await page.goto('/');
	await page.getByRole('link', { name: 'กีฬาสีสัมพันธ์ 2569' }).click();
	await expect(page).toHaveURL(album);
	await expect(page.getByRole('heading', { level: 1 })).toHaveText('กีฬาสีสัมพันธ์ 2569');
	await expect(page.getByText('5 ธันวาคม 2569· 1,204 รูป')).toBeVisible();
	await expect(tiles(page)).toHaveCount(60);
	await expect
		.poll(() =>
			tiles(page)
				.first()
				.locator('img')
				.evaluate((image: HTMLImageElement) => image.naturalWidth)
		)
		.toBeGreaterThan(0);
});

test('loads more photos on the way down', async ({ page }) => {
	await page.goto(album);
	await expect(tiles(page)).toHaveCount(60);
	await tiles(page).last().scrollIntoViewIfNeeded();
	await expect.poll(() => tiles(page).count()).toBeGreaterThan(60);
});

test('shows one section, from its first photo', async ({ page }) => {
	await page.goto(album);
	const first = await tiles(page).first().getAttribute('data-photo');
	await page.mouse.move(200, 400);
	await page.mouse.wheel(0, 1500);
	await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(1000);
	await sections(page).getByRole('link', { name: 'ฟุตบอล' }).click();
	await expect(page).toHaveURL(`${album}?section=football`);
	await expect(sections(page).getByRole('link', { name: 'ฟุตบอล' })).toHaveAttribute(
		'aria-current',
		'true'
	);
	await expect(tiles(page).first()).not.toHaveAttribute('data-photo', first!);
	await expect(tiles(page).first()).toBeInViewport();
});

for (const width of [1280, 390]) {
	test(`another section leaves one line, below the row of sections, ${width}px`, async ({
		page
	}) => {
		await page.setViewportSize({ width, height: 800 });
		await page.goto(album);
		const lines = () =>
			page.locator('[data-top-bar]').evaluateAll((rows) =>
				// The bar, then the row of sections.
				rows.map((row) => getComputedStyle(row, '::after').content !== 'none')
			);
		expect(await lines()).toEqual([false, false]);
		await page.mouse.move(200, 500);
		// Far down with the bar away, then a little back up with the bar there.
		for (const back of [0, -200]) {
			await page.mouse.wheel(0, 1500);
			await page.waitForTimeout(300);
			if (back) await page.mouse.wheel(0, back);
			await page.waitForTimeout(300);
			expect(await lines()).toEqual([false, true]);
			const section = sections(page)
				.getByRole('link')
				.nth(back ? 0 : 2);
			await section.click();
			await expect(section).toHaveAttribute('aria-current', 'true');
			await page.waitForTimeout(300);
			await expect(tiles(page).first()).toBeVisible();
			expect(await lines()).toEqual([false, true]);
			const [bar, row, photo] = await Promise.all(
				['header [data-top-bar]', 'main [data-top-bar]', 'main [data-photo]'].map((place) =>
					page
						.locator(place)
						.first()
						.evaluate((element) => element.getBoundingClientRect())
				)
			);
			expect([bar.bottom, row.top, photo.top]).toEqual([60, 48, 128]);
		}
	});
}

test('shows a small picture and the number of photos in the button of every section', async ({
	page
}) => {
	await page.goto('/album/winter-market-2026');
	await expect(sections(page).getByRole('link').first()).toContainText('412 รูป');
	for (const link of await sections(page).getByRole('link').all()) {
		// Has no number for people who are not logged in.
		if ((await link.innerText()) === 'ภาพที่ถูกใจ') continue;
		await expect(link).toContainText(/\d รูป/);
	}
	const pictures = sections(page).getByRole('link').locator('img');
	await expect(sections(page).getByRole('link')).toHaveCount(6);
	await expect(pictures).toHaveCount(5);
	await expect
		.poll(() =>
			pictures.evaluateAll((all: HTMLImageElement[]) => all.every((image) => image.naturalWidth))
		)
		.toBe(true);
	const sizes = await sections(page)
		.getByRole('link')
		.evaluateAll((links) => links.map((link) => link.getBoundingClientRect().height));
	expect(new Set(sizes)).toEqual(new Set([44]));
});

test('an ID leads to the address people know, and wrong parts are dropped', async ({ page }) => {
	const response = await page.request.get('/api/v1/albums/color-sports-2026');
	const { id } = (await response.json()) as { id: string };
	await page.goto(`/album/${id}?section=football`);
	await expect(page).toHaveURL(`${album}?section=football`);
	await page.goto(`${album}?section=nothing&photo=nothing`);
	await expect(page).toHaveURL(album);
});

test('a hidden album looks exactly like a missing one', async ({ page, request }) => {
	const text = async (slug: string) => {
		const response = await page.goto(`/album/${slug}`);
		expect(response?.status()).toBe(404);
		return page.locator('body').innerText();
	};
	expect(await text('valentine-market-2027')).toBe(await text('no-such-album'));

	const answer = async (path: string) => {
		const response = await request.get(`/api/v1/albums/${path}`);
		return [response.status(), await response.text()];
	};
	expect(await answer('valentine-market-2027')).toEqual(await answer('no-such-album'));
	expect(await answer('valentine-market-2027/photos')).toEqual(
		await answer('no-such-album/photos')
	);
});

test('an unlisted album opens from its link', async ({ page }) => {
	await page.goto('/album/old-town-photo-walk');
	await expect(page.getByRole('heading', { level: 1 })).toHaveText('Photo Walk ย่านเมืองเก่า');
	await expect(tiles(page)).toHaveCount(60);
});

test('an album without photos says so', async ({ page }) => {
	await page.goto('/album/new-year-party-2027');
	await expect(page.getByText('ยังไม่มีรูปในอัลบั้มนี้')).toBeVisible();
	await expect(page.getByRole('button', { name: 'เลือกรูป' })).toHaveCount(0);
});

test('shows a photo in full screen, with the keyboard and the back button', async ({ page }) => {
	await page.goto(album);
	await tiles(page).nth(2).click();
	await expect(viewer(page).getByText('3 จาก 1204')).toBeVisible();
	await expect(page).toHaveURL(/\?photo=/);
	const third = page.url();

	await page.keyboard.press('ArrowRight');
	await expect(viewer(page).getByText('4 จาก 1204')).toBeVisible();
	await expect(page).not.toHaveURL(third);
	await page.keyboard.press('ArrowLeft');
	await expect(page).toHaveURL(third);
	await page.keyboard.press('Escape');
	await expect(viewer(page)).toBeHidden();
	await expect(page).toHaveURL(album);
	await expect(tiles(page).nth(2)).toBeFocused();

	await tiles(page).nth(2).click();
	await expect(viewer(page)).toBeVisible();
	await page.goBack();
	await expect(viewer(page)).toBeHidden();
	await expect(page).toHaveURL(album);
});

test('a link to one photo opens it, and closing it leads to its place', async ({ page }) => {
	const response = await page.request.get(
		'/api/v1/albums/color-sports-2026/photos?page=3&limit=60'
	);
	const { photos } = (await response.json()) as { photos: { id: string }[] };
	const { id } = photos[4];
	await page.goto(`${album}?photo=${id}`);
	await expect(viewer(page).getByText('125 จาก 1204')).toBeVisible();
	await viewer(page).getByRole('button', { name: 'ปิด' }).click();
	await expect(page).toHaveURL(album);
	await expect(page.locator(`[data-photo="${id}"]`)).toBeInViewport();
});

test('downloads one photo, or the chosen ones', async ({ page }) => {
	await oldestFirst(page);
	await page.goto(album);
	await tiles(page).first().click();
	const one = page.waitForEvent('download');
	await viewer(page).getByRole('link', { name: 'ดาวน์โหลด' }).click();
	expect((await one).suggestedFilename()).toMatch(/\.jpe?g$/i);
	await page.keyboard.press('Escape');
	await expect(viewer(page)).toBeHidden();

	const chosen = page.waitForEvent('download');
	await page.getByRole('button', { name: 'เลือกรูป' }).click();
	await page.getByRole('checkbox', { name: 'รูปที่ 1', exact: true }).click();
	await page.getByRole('checkbox', { name: 'รูปที่ 2', exact: true }).click();
	await expect(page.getByRole('button', { name: 'กำลังเลือก 2' })).toBeVisible();
	await page.getByRole('button', { name: 'ดาวน์โหลด 2 รูป' }).click();
	const zip = await chosen;
	expect(zip.suggestedFilename()).toBe('กีฬาสีสัมพันธ์ 2569.zip');
	// This checks every file in it, and lists them.
	const list = execFileSync('unzip', ['-t', await zip.path()], { encoding: 'utf8' });
	expect(list.match(/\S+(?= +OK)/g)).toEqual(['IMG_0001.jpg', 'IMG_0002.jpg']);
	await expect(page.getByRole('button', { name: 'เลือกรูป' })).toBeVisible();

	// One photo needs no ZIP.
	await page.getByRole('button', { name: 'เลือกรูป' }).click();
	await page.getByRole('checkbox', { name: 'รูปที่ 3', exact: true }).click();
	const alone = page.waitForEvent('download');
	await page.getByRole('button', { name: 'ดาวน์โหลด 1 รูป' }).click();
	expect((await alone).suggestedFilename()).toBe('IMG_0003.jpg');
});

for (const width of [360, 1280])
	test(`more photos than a ZIP can have become several files at ${width} px`, async ({ page }) => {
		await page.setViewportSize({ width, height: 740 });
		await page.goto(`${album}?section=football`);
		await listening(page);
		await page.keyboard.press('Control+a');
		const button = page.getByRole('button', { name: 'ดาวน์โหลด 199' });
		const { x, width: size } = (await button.boundingBox())!;
		expect(x + size).toBeLessThanOrEqual(width);
		await button.click();
		const files = page.getByRole('dialog', { name: 'แบ่งเป็น 2 ไฟล์' });
		const names: string[] = [];
		for (const [file, count] of [
			['ไฟล์ 1', 100],
			['ไฟล์ 2', 99]
		] as const) {
			const saved = page.waitForEvent('download');
			await files.getByRole('button', { name: `${file} ${count} รูป` }).click();
			const list = execFileSync('unzip', ['-t', await (await saved).path()], { encoding: 'utf8' });
			const inside = list.match(/\S+(?= +OK)/g)!;
			expect(inside).toHaveLength(count);
			names.push(...inside);
		}
		expect(new Set(names).size).toBe(199);
		// Closed after the last file, there is nothing left to do.
		await page.keyboard.press('Escape');
		await expect(files).toBeHidden();
		await expect(sections(page)).toBeVisible();
	});

test('photos that cannot be loaded are not left out of a download in silence', async ({ page }) => {
	await page.goto(`${album}?section=football`);
	await listening(page);
	await page.keyboard.press('Control+a');
	await page.route('**/api/v1/albums/*/photos?**', (route) => route.abort());
	await page.getByRole('button', { name: 'ดาวน์โหลด 199 รูป' }).click();
	await page.getByRole('dialog').getByRole('button', { name: 'ไฟล์ 2' }).click();
	await expect(page.locator('p[role=alert]')).toHaveText('โหลดรูปเพิ่มไม่ได้');
	await page.keyboard.press('Escape');
	await expect(page.getByRole('button', { name: 'กำลังเลือก 199' })).toBeVisible();
});

const choosing = (page: Page, count: string | number) =>
	expect(page.getByRole('button', { name: 'กำลังเลือก' })).toHaveText(`กำลังเลือก ${count}`);
const marked = (page: Page) => page.evaluate(() => getSelection()!.toString());
/** The places of the chosen photos, from 1. */
const chosen = (page: Page) =>
	page
		.getByRole('main')
		.getByRole('checkbox')
		.evaluateAll((all) =>
			all.flatMap((box, index) => (box.getAttribute('aria-checked') === 'true' ? index + 1 : []))
		);
const focused = (page: Page) =>
	page.evaluate(() =>
		Number(document.activeElement!.getAttribute('aria-label')?.match(/^รูปที่ (\d+)$/)?.[1])
	);

test('Ctrl+A chooses every photo of the section, and none of the texts', async ({ page }) => {
	await page.goto(album);
	await listening(page);
	await page.keyboard.press('Control+a');
	await choosing(page, '1,204');
	expect(await marked(page)).toBe('');
	// The list is not longer because of it.
	await expect(tiles(page)).toHaveCount(60);
	await page.getByRole('checkbox', { name: 'รูปที่ 2', exact: true }).click();
	await choosing(page, '1,203');
	await page.keyboard.press('Escape');
	await expect(page.getByRole('checkbox')).toHaveCount(0);

	const before = (await tiles(page).first().getAttribute('data-photo'))!;
	await sections(page).getByRole('link', { name: 'ฟุตบอล' }).click();
	await expect(page).toHaveURL(/football/);
	await expect(tiles(page).first()).not.toHaveAttribute('data-photo', before);
	await page.keyboard.press('Meta+a');
	await choosing(page, 199);
	await page.keyboard.press('Escape');

	// With Thai letters on, the same key gives another letter.
	const taken = await page.evaluate(() => {
		const press = (key: string, code: string) =>
			!document.body.dispatchEvent(
				new KeyboardEvent('keydown', { key, code, ctrlKey: true, bubbles: true, cancelable: true })
			);
		return [press('q', 'KeyA'), press('ฟ', 'KeyA')];
	});
	expect(taken).toEqual([false, true]);
	await choosing(page, 199);
	await page.keyboard.press('Escape');

	// Not while something else is open.
	await tiles(page).first().click();
	await expect(viewer(page)).toBeVisible();
	await page.keyboard.press('Control+a');
	await page.keyboard.press('Escape');
	await expect(viewer(page)).toBeHidden();
	await expect(page.getByRole('checkbox')).toHaveCount(0);
});

test('Ctrl and Shift with a click choose one photo or a range', async ({ page, context }) => {
	await page.goto(album);
	await tiles(page)
		.nth(1)
		.click({ modifiers: ['ControlOrMeta'] });
	await choosing(page, 1);
	await tiles(page)
		.nth(6)
		.click({ modifiers: ['Shift'] });
	expect(await chosen(page)).toEqual([2, 3, 4, 5, 6, 7]);
	// Another one moves the end of the range.
	await tiles(page)
		.nth(3)
		.click({ modifiers: ['Shift'] });
	expect(await chosen(page)).toEqual([2, 3, 4]);
	await tiles(page)
		.nth(2)
		.click({ modifiers: ['ControlOrMeta'] });
	expect(await chosen(page)).toEqual([2, 4]);
	expect(await marked(page)).toBe('');
	expect(context.pages()).toHaveLength(1);
	await page.keyboard.press('Escape');

	// The first range starts at the photo that was open last.
	await tiles(page).nth(4).click();
	await expect(viewer(page)).toBeVisible();
	await page.keyboard.press('Escape');
	await expect(viewer(page)).toBeHidden();
	await tiles(page)
		.nth(2)
		.click({ modifiers: ['Shift'] });
	expect(await chosen(page)).toEqual([3, 4, 5]);
});

for (const layout of ['grid', 'masonry'])
	for (const width of [360, 1280])
		test(`the arrow keys follow the screen in ${layout} at ${width} px`, async ({
			page,
			context,
			baseURL
		}) => {
			await context.addCookies([{ name: 'photo_layout', value: layout, url: baseURL! }]);
			await page.setViewportSize({ width, height: 740 });
			await page.goto(album);
			await listening(page);
			// Up and down scroll the page as always, until a photo has the focus.
			await page.keyboard.press('ArrowDown');
			expect(await focused(page)).toBeNaN();
			await page.evaluate(() => scrollTo(0, 0));
			await page.keyboard.press('ArrowRight');
			expect(await focused(page)).toBe(1);

			const box = () =>
				page.evaluate(() => {
					const { left, top, right, bottom } = document
						.activeElement!.closest('[data-photo]')!
						.getBoundingClientRect();
					return { left, right, top: top + scrollY, bottom: bottom + scrollY };
				});
			let before = await box();
			await page.keyboard.press('ArrowRight');
			let now = await box();
			expect(now.left).toBeGreaterThan(before.right);
			expect(now.top).toBeLessThan(before.bottom);
			// Past the photos that are here at first, which it then loads. Always in full view.
			for (let row = 0; row < 32; row++) {
				before = now;
				await page.keyboard.press('ArrowDown');
				await expect.poll(async () => (await box()).top).toBeGreaterThan(before.top);
				now = await box();
				expect(now.left).toBeCloseTo(before.left, 0);
				expect(now.top - before.bottom).toBeLessThan(16);
			}
			expect(await focused(page)).toBeGreaterThan(60);
			const clear = async () => {
				await page.waitForTimeout(300);
				return page.evaluate(() => {
					const { top, bottom } = document
						.activeElement!.closest('[data-photo]')!
						.getBoundingClientRect();
					const bars = [...document.querySelectorAll('[data-top-bar]')];
					const end = Math.max(...bars.map((bar) => bar.getBoundingClientRect().bottom));
					return top >= end && bottom <= innerHeight;
				});
			};
			expect(await clear()).toBe(true);
			for (let row = 0; row < 8; row++) await page.keyboard.press('ArrowUp');
			expect(await clear()).toBe(true);
			expect((await box()).left).toBeCloseTo(now.left, 0);
		});

test('the keyboard alone chooses, opens and stops', async ({ page }) => {
	await page.goto(album);
	await listening(page);
	await page.keyboard.press('ArrowRight');
	await page.keyboard.press('Space');
	expect(await chosen(page)).toEqual([1]);
	expect(await focused(page)).toBe(1);
	await page.keyboard.press('ArrowRight');
	await page.keyboard.press('ArrowRight');
	await page.keyboard.press('Space');
	expect(await chosen(page)).toEqual([1, 3]);
	await choosing(page, 2);
	await page.keyboard.press('Space');
	expect(await chosen(page)).toEqual([1]);
	await choosing(page, 1);
	await page.keyboard.press('Shift+ArrowRight');
	await page.keyboard.press('Shift+ArrowDown');
	expect(await chosen(page)).toEqual([1, 3, 4, 5, 6, 7, 8, 9]);
	await page.keyboard.press('Shift+ArrowUp');
	expect(await chosen(page)).toEqual([1, 3, 4]);

	await page.keyboard.press('Enter');
	await expect(viewer(page)).toBeVisible();
	await expect(viewer(page)).toContainText('4 จาก 1204');
	await page.keyboard.press('Escape');
	await expect(viewer(page)).toBeHidden();
	expect(await chosen(page)).toEqual([1, 3, 4]);
	await expect.poll(() => focused(page)).toBe(4);
	await page.keyboard.press('Escape');
	await expect(page.getByRole('checkbox')).toHaveCount(0);
	expect(await focused(page)).toBe(4);

	await page.keyboard.press('Shift+?');
	const list = page.getByRole('dialog', { name: 'ปุ่มลัด' });
	await expect(list).toContainText('เลือกทุกรูป');
	await page.keyboard.press('ArrowRight');
	await page.keyboard.press('Escape');
	await expect(list).toBeHidden();
	await expect.poll(() => focused(page)).toBe(4);
});

for (const [width, edge] of [
	[390, 16],
	[1280, 88]
]) {
	test(`choosing photos puts the way out at the left and the download at the right, ${width}px`, async ({
		page
	}) => {
		const phone = width < 640;
		await page.setViewportSize({ width, height: 800 });
		await page.goto(`${album}?section=football`);
		const top = () =>
			tiles(page)
				.first()
				.evaluate((tile) => tile.getBoundingClientRect().top);
		const before = await top();
		const start = phone ? moreMenu(page) : page.getByRole('button', { name: 'เลือกรูป' });
		const item = page.getByRole('menuitem', { name: 'เลือกรูป' });
		const choosing = page.getByRole('button', { name: 'กำลังเลือก' });
		const download = page.getByRole('button', { name: 'ดาวน์โหลด' });
		if (phone) {
			await start.click();
			await item.click();
		} else {
			// A double click must not reach the download button, which is now in the same place.
			await start.dblclick();
		}
		await expect(choosing).toHaveText('กำลังเลือก 0');
		await expect(sections(page)).toBeHidden();
		await expect(download).toBeDisabled();
		expect(await top()).toBe(before);
		await page.getByRole('checkbox', { name: 'รูปที่ 1', exact: true }).click();
		await page.getByRole('checkbox', { name: 'รูปที่ 3', exact: true }).click();
		await expect(choosing).toHaveText('กำลังเลือก 2');
		// A chosen photo is larger inside a tile of the same size, which has an outline.
		const look = (index: number) =>
			tiles(page)
				.nth(index)
				.evaluate((tile) => {
					const { outlineStyle, overflow } = getComputedStyle(tile);
					const picture = tile.querySelector('img')!.getBoundingClientRect().width;
					const { width } = tile.getBoundingClientRect();
					return { outlineStyle, overflow, width: Math.round(width), larger: picture > width + 5 };
				});
		const other = await look(1);
		expect(other).toMatchObject({ outlineStyle: 'none', larger: false });
		await expect
			.poll(() => look(0))
			.toEqual({ ...other, outlineStyle: 'solid', overflow: 'hidden', larger: true });
		await expect(download).toBeEnabled();
		await expect(download).toHaveAccessibleName('ดาวน์โหลด 2 รูป');
		const [left, right] = [(await choosing.boundingBox())!, (await download.boundingBox())!];
		expect(left.x).toBe(edge);
		expect(right.x + right.width).toBe(width - edge);

		await choosing.click();
		await expect(start).toBeFocused();
		await page.keyboard.press('Enter');
		if (phone) {
			await expect(item).toBeFocused();
			await page.keyboard.press('Enter');
		}
		await expect(choosing).toBeFocused();
		await page.keyboard.press('Enter');
		await expect(start).toBeFocused();
		await expect(download).toBeHidden();
		await expect(page.getByRole('checkbox')).toHaveCount(0);
		await expect(sections(page).getByRole('link', { name: 'ฟุตบอล' })).toBeInViewport({
			ratio: 0.99
		});
		expect(await top()).toBe(before);
	});
}

for (const width of [360, 390]) {
	test(`one menu leaves room for the sections at ${width}px`, async ({ page }) => {
		await page.setViewportSize({ width, height: 740 });
		await page.goto(album);
		const row = page.locator('main [data-top-bar]');
		await expect(row.getByRole('button')).toHaveCount(1);
		// Everything, the favorites and a good part of the first section.
		const first = sections(page).getByRole('link').nth(2);
		const { x } = (await first.boundingBox())!;
		const strip = (await sections(page).boundingBox())!;
		expect(strip.x + strip.width - x).toBeGreaterThan(80);
		await expect(favorites(page)).toHaveAccessibleName('ภาพที่ถูกใจ');
		expect((await favorites(page).boundingBox())!.width).toBe(44);

		await moreMenu(page).click();
		await page.getByRole('menuitemradio', { name: 'Masonry' }).click();
		await expect.poll(() => edges(page)).toHaveLength(2);
		const newest = await tiles(page).first().getAttribute('data-photo');
		await moreMenu(page).click();
		await page.getByRole('menuitemradio', { name: 'เก่าสุดก่อน' }).click();
		await expect(tiles(page).first()).not.toHaveAttribute('data-photo', newest!);

		await moreMenu(page).click();
		await page.getByRole('menuitem', { name: 'เลือกรูป' }).click();
		await tiles(page).first().click();
		await expect(page.getByRole('button', { name: 'ดาวน์โหลด 1' })).toBeVisible();
		// Nothing lies over anything else, and all of it is on the screen.
		const boxes = await row.locator('button:visible').evaluateAll((all) =>
			all.map((button) => {
				const { left, right } = button.getBoundingClientRect();
				return { left, right };
			})
		);
		expect(boxes).toHaveLength(3);
		boxes.slice(1).forEach((box, i) => expect(box.left).toBeGreaterThanOrEqual(boxes[i].right + 8));
		expect(boxes[2].right).toBe(width - 16);
		await moreMenu(page).click();
		await expect(page.getByRole('menuitem', { name: 'เลือกรูป' })).toHaveCount(0);
	});
}

test('arrows show that there are more sections, and lead to them', async ({ page }) => {
	await page.goto(album);
	const left = page.getByRole('button', { name: 'เลื่อนไปทางซ้าย' });
	const right = page.getByRole('button', { name: 'เลื่อนไปทางขวา' });
	const last = sections(page).getByRole('link').last();
	await expect(right).toBeVisible();
	await expect(left).toBeHidden();
	await expect(last).not.toBeInViewport({ ratio: 1 });
	const before = await sections(page).boundingBox();
	// A few presses too many open no section at the end of the row.
	const { x, y, width, height } = (await right.boundingBox())!;
	for (let i = 0; i < 4; i++) {
		await page.mouse.click(x + width / 2, y + height / 2);
		await page.waitForTimeout(100);
	}
	await expect(right).toBeHidden();
	await expect(left).toBeVisible();
	await expect(last).toBeInViewport({ ratio: 1 });
	await expect(page).toHaveURL(album);
	expect(await sections(page).boundingBox()).toEqual(before);

	// The chosen section is clear of the arrows.
	await sections(page).getByRole('link', { name: 'กีฬาพื้นบ้าน' }).click();
	await expect(page).toHaveURL(`${album}?section=folk-games`);
	await page.reload();
	await expect(right).toBeVisible();
	const chosen = (await sections(page).locator('[aria-current]').boundingBox())!;
	expect(chosen.x + chosen.width).toBeLessThanOrEqual((await right.boundingBox())!.x);

	await page.goto('/album/winter-market-2026');
	await expect(sections(page).getByRole('link')).toHaveCount(6);
	await expect(right).toBeHidden();
});

test('phones have no arrows beside the sections', async ({ page }) => {
	await page.setViewportSize({ width: 390, height: 740 });
	await page.goto(`${album}?section=football`);
	await expect(sections(page).getByRole('link', { name: 'ฟุตบอล' })).toBeInViewport({ ratio: 1 });
	await expect(page.getByRole('button', { name: /^เลื่อนไปทาง/ })).toHaveCount(0);
});

/** On phones, instead of the buttons for the order, the layout and choosing photos. */
const moreMenu = (page: Page) => page.getByRole('button', { name: 'ตัวเลือกเพิ่มเติม' });
const layoutMenu = (page: Page) => page.getByRole('button', { name: 'รูปแบบการแสดงรูป' });
async function chooseLayout(page: Page, name: 'Grid' | 'Masonry') {
	await layoutMenu(page).or(moreMenu(page)).click();
	await page.getByRole('menuitemradio', { name }).click();
	await expect(page.getByRole('menu')).toHaveCount(0);
}
/** The left edges of the photos, one for each column. */
const edges = (page: Page) =>
	tiles(page).evaluateAll((all) => [
		...new Set(all.map((tile) => Math.round(tile.getBoundingClientRect().left)))
	]);

for (const [width, columns] of [
	[1280, 5],
	[390, 3]
]) {
	test(`shows the photos as equal squares at first, ${width}px`, async ({ page }) => {
		await page.setViewportSize({ width, height: 800 });
		await page.goto(album);
		expect(await edges(page)).toHaveLength(columns);
		const sizes = await tiles(page).evaluateAll((all) =>
			all.map((tile) => {
				const { width, height } = tile.getBoundingClientRect();
				return [width, height];
			})
		);
		for (const [across, down] of sizes) {
			expect(Math.abs(across - down)).toBeLessThan(0.5);
			expect(Math.abs(across - sizes[0][0])).toBeLessThan(0.5);
		}
	});
}

for (const [width, columns] of [
	[1280, 3],
	[390, 2]
]) {
	test(`shows the photos in columns, without cropping or overlaps, ${width}px`, async ({
		page
	}) => {
		await page.setViewportSize({ width, height: 800 });
		await page.goto(album);
		await chooseLayout(page, 'Masonry');
		expect(await edges(page)).toHaveLength(columns);

		await tiles(page).last().scrollIntoViewIfNeeded();
		await expect.poll(() => tiles(page).count()).toBeGreaterThan(60);
		const { photos } = (await (
			await page.request.get('/api/v1/albums/color-sports-2026/photos?limit=60')
		).json()) as { photos: { width: number; height: number }[] };
		const found = await tiles(page).evaluateAll((all) => {
			const boxes = all.map((tile) => tile.getBoundingClientRect());
			const end = Math.max(...boxes.map(({ bottom }) => bottom));
			return {
				ratios: boxes.map(({ width, height }) => width / height),
				overlaps: boxes.filter((a, i) =>
					boxes.some(
						(b, j) =>
							i !== j &&
							a.left < b.right - 1 &&
							b.left < a.right - 1 &&
							a.top < b.bottom - 1 &&
							b.top < a.bottom - 1
					)
				).length,
				leftOver: all[0].parentElement!.parentElement!.getBoundingClientRect().bottom - end,
				wide: document.documentElement.scrollWidth - innerWidth
			};
		});
		photos.forEach((photo, i) =>
			expect(found.ratios[i]).toBeCloseTo(Math.max(photo.width / photo.height, 0.5), 1)
		);
		expect(found.overlaps).toBe(0);
		expect(Math.abs(found.leftOver)).toBeLessThan(2);
		expect(found.wide).toBeLessThanOrEqual(0);
	});
}

test('remembers the layout, and opens in it before any script runs', async ({ page, browser }) => {
	await page.goto(album);
	await chooseLayout(page, 'Masonry');
	await sections(page).getByRole('link', { name: 'ฟุตบอล' }).click();
	await expect(page).toHaveURL(`${album}?section=football`);
	await expect.poll(() => edges(page)).toHaveLength(3);
	await page.goto('/album/winter-market-2026');
	await expect(layoutMenu(page)).toHaveAccessibleName(/Masonry$/);

	const context = await browser.newContext({
		javaScriptEnabled: false,
		storageState: await page.context().storageState()
	});
	const still = await context.newPage();
	await still.goto(album);
	expect(await edges(still)).toHaveLength(3);
	await context.close();

	await chooseLayout(page, 'Grid');
	await page.reload();
	await expect(layoutMenu(page)).toHaveAccessibleName(/Grid$/);
});

test('another layout keeps the place, the section and the chosen photos', async ({ page }) => {
	await page.goto(`${album}?section=football`);
	await page.getByRole('button', { name: 'เลือกรูป' }).click();
	await page.getByRole('checkbox', { name: 'รูปที่ 2', exact: true }).click();
	await page.mouse.move(200, 400);
	await page.mouse.wheel(0, 1500);
	await page.waitForTimeout(400);
	const firstInView = () =>
		tiles(page).evaluateAll((all) => {
			const tile = all.find((photo) => photo.getBoundingClientRect().top >= 116)!;
			return { id: tile.getAttribute('data-photo'), top: tile.getBoundingClientRect().top };
		});
	const barEnd = () =>
		page.locator('header [data-top-bar]').evaluate((bar) => bar.getBoundingClientRect().bottom);
	for (const layout of ['Masonry', 'Grid'] as const) {
		const before = await firstInView();
		const bar = await barEnd();
		await chooseLayout(page, layout);
		await page.waitForTimeout(400);
		const top = await page
			.locator(`[data-photo="${before.id}"]`)
			.evaluate((tile) => tile.getBoundingClientRect().top);
		expect(Math.abs(top - before.top)).toBeLessThan(2);
		expect(await barEnd()).toBe(bar);
	}
	await expect(page).toHaveURL(`${album}?section=football`);
	await expect(page.getByRole('button', { name: 'กำลังเลือก 1' })).toBeVisible();
});

for (const width of [1280, 390]) {
	test(`the sections stay in place, then follow the bar at the top, ${width}px`, async ({
		page
	}) => {
		await page.setViewportSize({ width, height: 800 });
		await page.goto(album);
		// Compares the row with its own place on the page and with the bar, in every frame.
		await page.evaluate(() => {
			const row = document.querySelector('main [data-top-bar]')!;
			const bar = document.querySelector('header [data-top-bar]')!;
			const top = () => row.getBoundingClientRect().top;
			const below = () => row.nextElementSibling!.getBoundingClientRect().top;
			const height = below() - top();
			const seen = { early: 0, gaps: 0, atTop: 0, belowBar: 0 };
			Object.assign(window, { seen });
			const look = () => {
				const own = below() - height;
				const barEnd = Math.max(0, bar.getBoundingClientRect().bottom);
				if (top() < own - 1) seen.early++;
				if (top() > own + 1) {
					if (top() > barEnd + 1) seen.gaps++;
					if (top() === 0) seen.atTop++;
					if (barEnd === 60) seen.belowBar++;
				}
				requestAnimationFrame(look);
			};
			look();
		});
		await page.mouse.move(200, 500);
		// Slowly down past the start of the photos, with turns on the way, then back up.
		for (const [times, distance] of [
			[14, 15],
			[4, -15],
			[10, 20],
			[5, -20],
			[12, 40],
			[5, -40],
			[8, 40],
			[30, -40]
		]) {
			for (let i = 0; i < times; i++) {
				await page.mouse.wheel(0, distance);
				await page.waitForTimeout(20);
			}
			await page.waitForTimeout(250);
		}
		const seen = await page.evaluate(
			() => (window as unknown as { seen: Record<string, number> }).seen
		);
		expect(seen).toMatchObject({ early: 0, gaps: 0 });
		expect(seen.atTop).toBeGreaterThan(0);
		expect(seen.belowBar).toBeGreaterThan(0);
	});
}

const favorites = (page: Page) => sections(page).getByRole('link', { name: 'ภาพที่ถูกใจ' });
const heart = (page: Page, index: number) =>
	tiles(page).nth(index).locator('..').getByRole('button', { name: 'ถูกใจ' });

test('favorites ask people to log in, and lead back to them', async ({ page }) => {
	await page.goto('/album/old-town-photo-walk');
	await expect(sections(page).getByRole('link').nth(1)).toHaveText('ภาพที่ถูกใจ');
	await favorites(page).click();
	await expect(page).toHaveURL('/album/old-town-photo-walk?favorites=1');
	await expect(page.getByText('ฟีเจอร์นี้ต้องเข้าสู่ระบบก่อน')).toBeVisible();
	await expect(tiles(page)).toHaveCount(0);
	await expect(page.getByRole('button', { name: 'เลือกรูป' })).toBeDisabled();

	await page.getByRole('main').getByRole('link', { name: 'เข้าสู่ระบบ' }).click();
	await expect(page.getByRole('heading', { name: 'เข้าสู่ระบบ' })).toBeVisible();
	await logInWithCreasy(page, 'ploy');
	await expect(page).toHaveURL('/album/old-town-photo-walk?favorites=1');
	await expect(page.getByText('ยังไม่มีภาพที่ถูกใจ')).toBeVisible();
	await expect(favorites(page)).toContainText('0 รูป');
});

test('the heart leads to login, then keeps photos for that person only', async ({
	page,
	browser
}) => {
	await page.goto(album);
	const ids = await Promise.all([0, 2].map((i) => tiles(page).nth(i).getAttribute('data-photo')));
	await tiles(page).first().hover();
	await heart(page, 0).click();
	const ask = page.getByRole('dialog', { name: 'ฟีเจอร์นี้ต้องเข้าสู่ระบบก่อน' });
	await expect(ask).toBeVisible();
	await ask.getByRole('button', { name: 'ปิด' }).click();
	await expect(ask).toBeHidden();
	await expect(page).toHaveURL(album);
	// Over a photo in full screen, closing it leaves that photo open.
	await tiles(page).first().click();
	await viewer(page).getByRole('button', { name: 'ถูกใจ' }).click();
	await expect(ask).toBeVisible();
	await page.keyboard.press('Escape');
	await expect(ask).toBeHidden();
	await expect(viewer(page).getByText('1 จาก 1204')).toBeVisible();
	await viewer(page).getByRole('button', { name: 'ถูกใจ' }).click();
	await ask.getByRole('link', { name: 'เข้าสู่ระบบ' }).click();
	await expect(page.getByRole('heading', { name: 'เข้าสู่ระบบ' })).toBeVisible();
	await logInWithCreasy(page, 'ploy');
	await expect(page).toHaveURL(`${album}?photo=${ids[0]}`);

	// In full screen, then in the list.
	const saved = (method: string) =>
		page.waitForResponse(
			(response) => response.request().method() === method && response.url().endsWith('/favorite')
		);
	const inViewer = viewer(page).getByRole('button', { name: 'ถูกใจ' });
	await expect(inViewer).toHaveAttribute('aria-pressed', 'false');
	await Promise.all([saved('PUT'), inViewer.click()]);
	await expect(inViewer).toHaveAttribute('aria-pressed', 'true');
	await page.keyboard.press('Escape');
	await expect(heart(page, 0)).toHaveAttribute('aria-pressed', 'true');
	await tiles(page).nth(2).hover();
	await Promise.all([saved('PUT'), heart(page, 2).click()]);
	await expect(favorites(page)).toContainText('2 รูป');

	await favorites(page).click();
	await expect(tiles(page)).toHaveCount(2);
	expect(
		await tiles(page).evaluateAll((all) => all.map((tile) => tile.getAttribute('data-photo')))
	).toEqual(ids);

	// Taken out, it stays until the next visit, so that a wrong press can be undone.
	await Promise.all([saved('DELETE'), heart(page, 0).click()]);
	await expect(favorites(page)).toContainText('1 รูป');
	await expect(tiles(page)).toHaveCount(2);
	await page.reload();
	await expect(tiles(page)).toHaveCount(1);

	const other = await (await browser.newContext()).newPage();
	await other.goto(`/login?returnTo=${encodeURIComponent(`${album}?favorites=1`)}`);
	await logInWithCreasy(other, 'unverified');
	await expect(other.getByText('ยังไม่มีภาพที่ถูกใจ')).toBeVisible();
	await other.context().close();
});

test('a right click while choosing is about the chosen photos', async ({ page, context }) => {
	await context.grantPermissions(['clipboard-read', 'clipboard-write']);
	await oldestFirst(page);
	await page.goto(`/login?returnTo=${encodeURIComponent('/album/winter-market-2026')}`);
	await logInWithCreasy(page, 'mali');
	await expect(page).toHaveURL('/album/winter-market-2026');
	const menu = page.getByRole('menu');
	const item = (name: string) => menu.getByRole('menuitem', { name });
	const choosing = (count: number) =>
		page.getByRole('button', { name: `กำลังเลือก ${count}`, exact: true });

	// The browser keeps its own menu until people choose.
	const browserMenu = () =>
		tiles(page)
			.first()
			.evaluate((tile) =>
				tile.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true }))
			);
	expect(await browserMenu()).toBe(true);
	await expect(menu).toBeHidden();

	await page.getByRole('button', { name: 'เลือกรูป' }).click();
	await tiles(page).nth(0).click();
	await tiles(page).nth(1).click();
	await tiles(page).nth(1).click({ button: 'right' });
	await expect(menu).toContainText('2 รูป');
	await expect(item('ดูเต็มจอ')).toBeDisabled();
	await expect(item('แชร์')).toBeDisabled();
	await item('ถูกใจ').click();
	await expect(favorites(page)).toContainText('2 รูป');
	for (const index of [0, 1])
		await expect(heart(page, index)).toHaveAttribute('aria-pressed', 'true');

	// Another photo leaves the choice alone.
	await page.getByRole('button', { name: 'เลือกรูป' }).click();
	await tiles(page).nth(0).click();
	await tiles(page).nth(1).click();
	await tiles(page).nth(2).click({ button: 'right' });
	await expect(menu).toContainText('1 รูป');
	const one = page.waitForEvent('download');
	await item('ดาวน์โหลด').click();
	expect((await one).suggestedFilename()).toMatch(/0003\.jpg$/);
	await expect(choosing(2)).toBeVisible();
	await tiles(page).nth(2).click({ button: 'right' });
	await item('แชร์').click();
	await expect(page.getByText('คัดลอกลิงก์แล้ว')).toBeVisible();
	const shared = await page.evaluate(() => navigator.clipboard.readText());
	expect(shared).toContain(`photo=${await tiles(page).nth(2).getAttribute('data-photo')}`);

	const both = page.waitForEvent('download');
	await tiles(page).nth(0).click({ button: 'right' });
	await item('ดาวน์โหลด').click();
	expect((await both).suggestedFilename()).toMatch(/\.zip$/);
	await expect(choosing(2)).toBeHidden();

	await page.getByRole('button', { name: 'เลือกรูป' }).click();
	await tiles(page).nth(0).click();
	await tiles(page).nth(1).click();
	await tiles(page).nth(0).click({ button: 'right' });
	await item('เลิกถูกใจ').click();
	await expect(favorites(page)).toContainText('0 รูป');

	await page.getByRole('button', { name: 'เลือกรูป' }).click();
	await tiles(page).nth(3).click({ button: 'right' });
	await item('ดูเต็มจอ').click();
	await expect(viewer(page).getByText(/^4 จาก/)).toBeVisible();
	await page.keyboard.press('Escape');
	await expect(viewer(page)).toBeHidden();
	await tiles(page).nth(3).click({ button: 'right' });
	await item('เลิกเลือกรูป').click();
	await expect(page.getByRole('button', { name: 'เลือกรูป' })).toBeVisible();
});

test('a heart that cannot be saved goes back and says so', async ({ page }) => {
	await page.goto(`/login?returnTo=${encodeURIComponent('/album/winter-market-2026')}`);
	await logInWithCreasy(page, 'ploy');
	await expect(page).toHaveURL('/album/winter-market-2026');
	await page.route('**/favorite', (route) => route.abort());
	await tiles(page).first().hover();
	await heart(page, 0).click();
	await expect(page.getByRole('alert')).toHaveText('บันทึกไม่สำเร็จ ลองกดอีกครั้ง');
	await expect(heart(page, 0)).toHaveAttribute('aria-pressed', 'false');
	await expect(favorites(page)).toContainText('0 รูป');
});

test('the layout button keeps its size', async ({ page }) => {
	await page.goto(album);
	const box = () => layoutMenu(page).boundingBox();
	const before = await box();
	await chooseLayout(page, 'Masonry');
	await expect(layoutMenu(page)).toHaveAccessibleName(/Masonry$/);
	expect(await box()).toEqual(before);
});

const strip = (page: Page) => viewer(page).getByRole('group', { name: 'รูปทั้งหมดในรายการนี้' });
/** How far the open photo's small copy is from the middle of the screen. */
const offCentre = (page: Page) =>
	strip(page)
		.locator('[aria-current]')
		.evaluate((small) => {
			const { left, width } = small.getBoundingClientRect();
			return Math.abs(left + width / 2 - innerWidth / 2);
		});

for (const width of [1280, 360]) {
	test(`full screen has every action at the top right and small photos below, ${width}px`, async ({
		page
	}) => {
		await page.setViewportSize({ width, height: 740 });
		await page.goto(album);
		await tiles(page).nth(57).click();
		await expect(viewer(page).getByText('58 จาก 1204')).toBeVisible();
		for (const action of [
			viewer(page).getByRole('button', { name: 'ถูกใจ' }),
			viewer(page).getByRole('button', { name: 'แชร์' }),
			viewer(page).getByRole('button', { name: 'รายละเอียด' }),
			viewer(page).getByRole('link', { name: 'ดาวน์โหลด' }),
			viewer(page).getByRole('button', { name: 'ปิด' })
		]) {
			const { x, y, height, width: wide } = (await action.boundingBox())!;
			expect(y + height).toBeLessThan(60);
			expect(x).toBeGreaterThan(width * 0.35);
			expect(x + wide).toBeLessThanOrEqual(width);
		}
		await expect.poll(() => offCentre(page)).toBeLessThan(2);

		// Past the first 60, which are all that is here so far.
		for (let i = 0; i < 5; i++) await page.keyboard.press('ArrowRight');
		await expect(viewer(page).getByText('63 จาก 1204')).toBeVisible();
		await expect.poll(() => offCentre(page)).toBeLessThan(2);
		const next = strip(page).getByRole('button', { name: 'รูปที่ 64', exact: true });
		await expect(next.locator('img')).toBeVisible();
		await next.click();
		await expect(viewer(page).getByText('64 จาก 1204')).toBeVisible();
		await expect.poll(() => offCentre(page)).toBeLessThan(2);

		// The keyboard goes on from the pressed one.
		for (let i = 0; i < 12; i++) await page.keyboard.press('ArrowLeft');
		await expect(viewer(page).getByText('52 จาก 1204')).toBeVisible();
		await expect.poll(() => offCentre(page)).toBeLessThan(2);
		await expect(strip(page).locator('[aria-current]')).toBeFocused();
	});
}

test('the small photos can be looked through alone, and follow the section', async ({ page }) => {
	await page.goto(`${album}?section=football`);
	const total = Number(
		(await sections(page).getByRole('link', { name: 'ฟุตบอล' }).innerText()).match(/(\d+) รูป/)![1]
	);
	await tiles(page).first().click();
	await expect(viewer(page).getByText(`1 จาก ${total}`)).toBeVisible();
	await strip(page).hover();
	await page.mouse.wheel(0, 100_000);
	const last = strip(page).getByRole('button', { name: `รูปที่ ${total}`, exact: true });
	await expect(last.locator('img')).toBeVisible();
	await expect(viewer(page).getByText(`1 จาก ${total}`)).toBeVisible();
	// Only what is in view is on the page.
	expect(await strip(page).getByRole('button').count()).toBeLessThan(45);
	await last.click();
	await expect(viewer(page).getByText(`${total} จาก ${total}`)).toBeVisible();
	await expect(viewer(page).getByRole('img', { name: `รูปที่ ${total}` })).toBeVisible();
});

for (const touch of [true, false]) {
	test(`sharing a photo ${touch ? 'opens the list of apps on a phone' : 'copies its link on a computer'}`, async ({
		browser
	}) => {
		const context = await browser.newContext({
			hasTouch: touch,
			isMobile: touch,
			viewport: touch ? { width: 390, height: 800 } : { width: 1280, height: 800 },
			permissions: ['clipboard-read', 'clipboard-write']
		});
		const page = await context.newPage();
		// Stands in for the list of apps, which a test cannot see. The second time, it is closed.
		await page.addInitScript(() => {
			const shared: ShareData[] = [];
			Object.assign(window, { shared });
			navigator.share = (data) => {
				shared.push(data!);
				return shared.length > 1
					? Promise.reject(new DOMException('Closed', 'AbortError'))
					: Promise.resolve();
			};
		});
		const shared = () => page.evaluate(() => (window as unknown as { shared: ShareData[] }).shared);

		await page.goto(album);
		await page.evaluate(() => navigator.clipboard.writeText('before'));
		const name = await page.getByRole('heading', { level: 1 }).innerText();
		// The album's own button shares the whole album, from any section.
		await sections(page).getByRole('link', { name: 'ฟุตบอล' }).click();
		await expect(page).toHaveURL(/section=/);
		await page.getByRole('button', { name: 'แชร์' }).click();
		const whole = new URL(album, page.url()).href;
		if (touch) {
			await expect.poll(shared).toEqual([{ title: name, url: whole }]);
			await page.evaluate(() => ((window as unknown as { shared: ShareData[] }).shared.length = 0));
		} else {
			await expect(page.getByText('คัดลอกลิงก์แล้ว')).toBeVisible();
			expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(whole);
		}

		await tiles(page).nth(3).click();
		await expect(page).toHaveURL(/photo=/);
		const button = viewer(page).getByRole('button', { name: 'แชร์' });
		const copied = () => page.evaluate(() => navigator.clipboard.readText());
		if (touch) {
			await button.click();
			await expect.poll(shared).toEqual([{ title: name, url: page.url() }]);
			await button.click();
			await expect.poll(async () => (await shared()).length).toBe(2);
			await expect(button).toBeVisible();
			expect(await copied()).toBe('before');
		} else {
			await button.click();
			await expect(viewer(page).getByText('คัดลอกลิงก์แล้ว')).toBeVisible();
			expect(await copied()).toBe(page.url());
			expect(await shared()).toEqual([]);
		}
		await context.close();
	});
}

for (const width of [1280, 390]) {
	test(`the details open in a sheet, and only that closes, ${width}px`, async ({ page }) => {
		await page.setViewportSize({ width, height: 740 });
		await page.goto(album);
		await tiles(page).nth(2).click();
		const details = page.getByRole('button', { name: 'รายละเอียด' });
		const sheet = page.getByRole('dialog', { name: 'รายละเอียด' });
		const position = page.getByText('3 จาก 1204');

		const ways = [
			() => page.keyboard.press('Escape'),
			() => sheet.getByRole('button', { name: 'ปิด' }).click(),
			() => page.mouse.click(20, 100)
		];
		for (const close of ways) {
			await details.click();
			await expect(sheet.getByText('กล้อง')).toBeVisible();
			// On the right where there is room, and at the bottom on phones.
			await expect
				.poll(async () => {
					const box = (await sheet.boundingBox())!;
					return [Math.round(box.x + box.width), Math.round(box.y + box.height), box.x > 0];
				})
				.toEqual([width, 740, width > 640]);
			await close();
			await expect(sheet).toBeHidden();
			await expect(position).toBeVisible();
		}
		await expect(details).toBeFocused();

		// The photo in full screen works as before.
		await page.keyboard.press('ArrowRight');
		await expect(page.getByText('4 จาก 1204')).toBeVisible();
		await details.click();
		await expect(sheet).toBeVisible();
		await page.goBack();
		await expect(page.getByRole('dialog')).toHaveCount(0);
		await expect(page).toHaveURL(album);
	});
}

test('full screen shows the name of the album, cut when it is too long', async ({ page }) => {
	await page.setViewportSize({ width: 360, height: 740 });
	await page.goto(album);
	const name = await page.getByRole('heading', { level: 1 }).innerText();
	await tiles(page).nth(2).click();
	const title = viewer(page).getByRole('heading', { name });
	const number = viewer(page).getByText('3 จาก 1204');
	await expect(title).toBeVisible();
	const before = (await number.boundingBox())!;

	// No sample album has a name this long.
	const cut = await viewer(page)
		.getByRole('heading')
		.evaluate((element) => {
			element.textContent = 'พิธีมอบรางวัลที่ปู่ผู้ใหญ่ชื่นชม '.repeat(5);
			const { textOverflow } = getComputedStyle(element);
			// Thai marks above and below the letters need their room too.
			const whole = element.scrollHeight <= element.clientHeight;
			return { textOverflow, long: element.scrollWidth > element.clientWidth, whole };
		});
	expect(cut).toEqual({ textOverflow: 'ellipsis', long: true, whole: true });
	const { x, y } = (await number.boundingBox())!;
	expect({ x, y }).toEqual({ x: before.x, y: before.y });
	expect(await number.evaluate((text) => text.scrollWidth <= text.clientWidth)).toBe(true);
	const heading = (await viewer(page).getByRole('heading').boundingBox())!;
	const heart = (await viewer(page).getByRole('button', { name: 'ถูกใจ' }).boundingBox())!;
	expect(heading.x + heading.width).toBeLessThanOrEqual(heart.x);
	const close = (await viewer(page).getByRole('button', { name: 'ปิด' }).boundingBox())!;
	expect(close.x + close.width).toBeLessThanOrEqual(360);
});

const startSlideshow = async (page: Page) => {
	await page.addInitScript(() => localStorage.setItem('slideshow', '{"seconds":3}'));
	await page.goto(album);
	await page.getByRole('button', { name: 'สไลด์โชว์' }).click();
	await expect(viewer(page).getByRole('img')).toBeVisible();
};
/** The photo on screen, once the one before it has faded away. */
const slide = async (page: Page) => {
	await expect(viewer(page).getByRole('img')).toHaveCount(1);
	return (await viewer(page).getByRole('img').getAttribute('alt'))!;
};

test('the slideshow goes on by itself, waits when paused, and goes back', async ({ page }) => {
	await startSlideshow(page);
	const countdown = viewer(page).locator('[data-countdown]');
	const previous = viewer(page).getByRole('button', { name: 'รูปก่อนหน้า' });
	await expect(previous).toBeDisabled();
	const first = await slide(page);
	await expect(countdown).toHaveText('2');
	await expect(viewer(page).getByRole('img', { name: first, exact: true })).toHaveCount(0, {
		timeout: 6000
	});
	const second = await slide(page);

	await page.keyboard.press(' ');
	await expect(viewer(page).getByRole('button', { name: 'เล่นต่อ' })).toBeVisible();
	const left = await countdown.innerText();
	await page.waitForTimeout(3500);
	expect(await slide(page)).toBe(second);
	expect(await countdown.innerText()).toBe(left);

	// Back to the photo that was shown, and then on to the same one again.
	await previous.click();
	expect(await slide(page)).toBe(first);
	await expect(previous).toBeDisabled();
	await page.keyboard.press('ArrowRight');
	await expect(previous).toBeEnabled();
	expect(await slide(page)).toBe(second);
	await viewer(page).getByRole('button', { name: 'รูปถัดไป' }).click();
	await expect(viewer(page).getByRole('img', { name: second, exact: true })).toHaveCount(0);
	expect([first, second]).not.toContain(await slide(page));
});

test('the slideshow remembers its time, hides its buttons and closes', async ({ page }) => {
	await startSlideshow(page);
	const settings = viewer(page).getByRole('button', { name: 'ตั้งค่า' });
	await settings.click();
	await expect(page.getByRole('menuitemradio', { name: '3 วินาที' })).toBeChecked();
	await page.getByRole('menuitemradio', { name: '10 วินาที' }).click();
	await expect(viewer(page).locator('[data-countdown]')).toHaveText('10');
	expect(await page.evaluate(() => localStorage.getItem('slideshow'))).toBe(
		JSON.stringify({ seconds: 10, badge: false, badgeSize: 0.35 })
	);

	const shown = () =>
		viewer(page)
			.locator('[data-countdown]')
			.evaluate((element) => Number(getComputedStyle(element.parentElement!).opacity));
	await page.mouse.click(300, 300);
	await expect.poll(shown, { timeout: 6000 }).toBe(0);
	await page.mouse.move(310, 310);
	await expect.poll(shown).toBe(1);

	await page.keyboard.press('Escape');
	await expect(viewer(page)).toHaveCount(0);
	await expect(page).toHaveURL(album);
	const button = page.getByRole('button', { name: 'สไลด์โชว์' });
	await expect(button).toBeFocused();
	await button.click();
	await expect(viewer(page).getByRole('img')).toBeVisible();
	await page.goBack();
	await expect(viewer(page)).toHaveCount(0);
	await expect(page).toHaveURL(album);
});

/** Answers for the details of every photo. The slideshow takes them in a random order. */
const answerDetails = (page: Page, details: { camera: object; uploader: object | null }) =>
	page.route(/\/api\/v1\/photos\/[^/]+$/, (route) => route.fulfill({ json: details }));
const showBadge = async (page: Page) => {
	await page.getByRole('button', { name: 'สไลด์โชว์' }).click();
	await viewer(page).getByRole('button', { name: 'ตั้งค่า' }).click();
	await page.getByRole('menuitemcheckbox', { name: 'แสดงป้าย' }).click();
	// It covers the badge on a phone until it is gone.
	await expect(page.getByRole('menu')).toHaveCount(0);
	return viewer(page).locator('[data-badge]');
};
/** "Photo by" is on its own line, above the name. */
async function expectCredit(place: Locator, person: string) {
	const label = place.getByText('ภาพโดย', { exact: true });
	const named = place.getByText(person, { exact: true });
	await expect(label).toBeVisible();
	const [above, below] = [(await label.boundingBox())!, (await named.boundingBox())!];
	expect(above.y + above.height).toBeLessThanOrEqual(below.y + 1);
	expect(above.x).toBeCloseTo(below.x, 0);
}
const name = 'กีฬาสีสัมพันธ์ 2569';
const qrName = 'QR สำหรับเปิดอัลบั้มนี้';

for (const width of [360, 1280])
	test(`the badge names the album, the photographer and the camera at ${width} px`, async ({
		page
	}) => {
		await page.setViewportSize({ width, height: 740 });
		await answerDetails(page, {
			camera: { camera: 'Test One', lens: 'Lens 35', focalLength: 35, aperture: 2, iso: 400 },
			uploader: { name: 'คนถ่าย', username: null, avatarUrl: null }
		});
		await page.goto(`${album}?section=football`);
		const badge = await showBadge(page);
		await expect(badge).toContainText(name);
		await expectCredit(badge, 'คนถ่าย');
		// Without a profile picture, there is an initial.
		await expect(badge.locator('[data-slot=avatar]')).toHaveText('ค');
		await expect(badge).toContainText(/35 mm\s+f\/2\s+ISO 400/);
		await expect(badge).toContainText('Test One · Lens 35');

		// The code opens the whole album. It is drawn from the same address here to compare.
		const qr = badge.getByRole('img', { name: qrName });
		const { data } = encode(new URL(album, page.url()).href, { ecc: 'M', border: 0 });
		const dark = data.flat().filter(Boolean).length;
		const path = (await qr.locator('path').getAttribute('d'))!;
		expect(path.split('M').length - 1).toBe(dark);
		const [code, strip, image, next] = await Promise.all(
			[
				qr,
				badge,
				viewer(page).getByRole('img', { name: /^รูปที่/ }).last(),
				viewer(page).getByRole('button', { name: 'รูปถัดไป' })
			].map(async (part) => (await part.boundingBox())!)
		);
		expect(code.width).toBeGreaterThanOrEqual(96);
		expect(code.x + code.width).toBeLessThanOrEqual(width);
		// Neither the photo nor the buttons are under it.
		expect(image.y + image.height).toBeLessThanOrEqual(strip.y + 1);
		expect(next.y + next.height).toBeLessThanOrEqual(strip.y);

		// It is still there the next time.
		await page.reload();
		await page.getByRole('button', { name: 'สไลด์โชว์' }).click();
		await expect(badge).toBeVisible();
	});

for (const [width, height] of [
	[360, 740],
	[1280, 720]
])
	test(`the height of the badge can be dragged, within limits, at ${width} px`, async ({
		page
	}) => {
		await page.setViewportSize({ width, height });
		await answerDetails(page, {
			camera: { camera: 'Test One', lens: 'Lens 35', focalLength: 35, aperture: 2, iso: 400 },
			uploader: { name: 'คนถ่าย', username: null, avatarUrl: null }
		});
		await page.goto(album);
		const badge = await showBadge(page);
		await expect(badge).toContainText('Test One');
		const handle = badge.getByRole('slider', { name: 'ความสูงของป้าย' });
		const qr = badge.getByRole('img', { name: qrName });
		const tall = async () => (await badge.boundingBox())!.height;
		const drag = async (by: number) => {
			const { y } = (await badge.boundingBox())!;
			await page.mouse.move(width / 2, y + 5);
			await page.mouse.down();
			await page.mouse.move(width / 2, y + 5 + by / 2);
			await page.mouse.move(width / 2, y + 5 + by);
			await page.mouse.up();
		};

		// Only the code grows. The logo and the texts stay as they are.
		const fixed = () =>
			badge.evaluate((strip) =>
				[...strip.querySelectorAll('img, p')].map((part) => [
					part.tagName === 'IMG' ? part.clientHeight : 0,
					getComputedStyle(part).fontSize
				])
			);
		const parts = await fixed();
		const start = await tall();
		await drag(-20);
		await expect.poll(tall).toBeCloseTo(start + 20, 0);
		// The mouse leaves the keys to the slideshow.
		await expect(handle).not.toBeFocused();

		await drag(-600);
		await expect(handle).toHaveAttribute('aria-valuenow', '100');
		const tallest = await tall();
		expect(tallest).toBeLessThan(height * 0.4);
		expect(await fixed()).toEqual(parts);
		const { x, width: code } = (await qr.boundingBox())!;
		expect(x + code).toBeLessThanOrEqual(width);

		await drag(600);
		await expect(handle).toHaveAttribute('aria-valuenow', '0');
		expect(await tall()).toBeLessThan(start);
		expect(await fixed()).toEqual(parts);
		expect((await qr.boundingBox())!.width).toBeGreaterThanOrEqual(96);

		await handle.focus();
		await page.keyboard.press('End');
		await expect.poll(tall).toBeCloseTo(tallest, 0);
		await page.keyboard.press('ArrowDown');
		await expect(handle).toHaveAttribute('aria-valuenow', '90');

		await page.reload();
		await page.getByRole('button', { name: 'สไลด์โชว์' }).click();
		await expect(handle).toHaveAttribute('aria-valuenow', '90');
	});

test('the badge leaves out what is not known, and a hidden album has no code', async ({ page }) => {
	await answerDetails(page, { camera: {}, uploader: null });
	// Only staff can open a hidden album, so this turns an open one into one.
	await page.route(new RegExp(`${album}$`), async (route) => {
		const response = await route.fetch();
		const body = await response.text();
		const [open, hidden] = [false, true].map((is) => String.raw`\"hidden\":${is}`);
		expect(body).toContain(open);
		await route.fulfill({ response, body: body.replace(open, hidden) });
	});
	await page.goto(album);
	const answered = page.waitForResponse(/\/api\/v1\/photos\/[^/]+$/);
	const badge = await showBadge(page);
	await answered;
	await expect(badge).toBeVisible();
	await expect(badge).toHaveText(name);
	await expect(badge.getByRole('img', { name: qrName })).toHaveCount(0);
});

test('the slideshow and its buttons fit a phone, after a photo from a link', async ({ page }) => {
	await page.setViewportSize({ width: 360, height: 740 });
	const response = await page.request.get('/api/v1/albums/color-sports-2026/photos?limit=60');
	const { photos } = (await response.json()) as { photos: { id: string }[] };
	await page.goto(`${album}?photo=${photos[4].id}`);
	await viewer(page).getByRole('button', { name: 'ปิด' }).click();
	const start = page.getByRole('button', { name: 'สไลด์โชว์' });
	const [a, b] = [
		(await start.boundingBox())!,
		(await page.getByRole('button', { name: 'แชร์' }).boundingBox())!
	];
	expect(Math.round(a.width)).toBe(Math.round(b.width));
	expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360);

	await start.click();
	await expect(viewer(page)).toHaveCount(1);
	await expect(viewer(page).getByRole('img')).toBeVisible();
	const pause = viewer(page).getByRole('button', { name: 'หยุดชั่วคราว' });
	const icon = (await pause.locator('svg').boundingBox())!;
	const around = (await pause.boundingBox())!;
	expect(icon.x + icon.width / 2).toBeCloseTo(around.x + around.width / 2, 0);
	for (const button of await viewer(page).getByRole('button').all()) {
		const { x, width } = (await button.boundingBox())!;
		expect(x).toBeGreaterThanOrEqual(0);
		expect(x + width).toBeLessThanOrEqual(360);
	}
});

/** An empty map, so that the tests do not depend on another website. */
const answerMaps = (page: Page, status = 200) =>
	page.route('https://tiles.openfreemap.org/**', (route) =>
		route.fulfill({ status, json: { version: 8, sources: {}, layers: [] } })
	);
const openDetails = async (page: Page, index: number) => {
	await tiles(page).nth(index).click();
	await viewer(page).getByRole('button', { name: 'รายละเอียด' }).click();
	return page.getByRole('dialog', { name: 'รายละเอียด' });
};
const mapName = 'แผนที่ที่ถ่ายรูป';

for (const width of [360, 1280])
	test(`the details show where a photo was taken on a map at ${width} px`, async ({ page }) => {
		await page.setViewportSize({ width, height: 740 });
		await answerMaps(page);
		const asked: string[] = [];
		page.on('request', (request) => asked.push(request.url()));
		await oldestFirst(page);
		await page.goto(album);
		await expect(tiles(page).first()).toBeVisible();
		// The map is large, so it comes only when it is needed, and all of it from our own site.
		expect(asked.filter((url) => /openfreemap|maplibre/.test(url))).toEqual([]);

		const details = await openDetails(page, 1);
		const map = details.getByRole('group', { name: mapName });
		await expect(map.locator('canvas')).toBeVisible();
		await expect(map.locator('.maplibregl-marker')).toBeVisible();
		await map.getByRole('button', { name: 'ซูมเข้า' }).click();
		await expect(details.getByRole('link', { name: 'เปิดแผนที่' })).toBeVisible();
		const { x, width: size } = (await map.boundingBox())!;
		expect(x).toBeGreaterThanOrEqual(0);
		expect(x + size).toBeLessThanOrEqual(width);
		const hosts = new Set(asked.map((url) => new URL(url).host).filter(Boolean));
		hosts.delete(new URL(page.url()).host);
		expect([...hosts]).toEqual(['tiles.openfreemap.org']);
	});

test('without a place there is no map, and without the map there is still a link', async ({
	page
}) => {
	await answerMaps(page, 500);
	await oldestFirst(page);
	await page.goto(album);
	const details = await openDetails(page, 0);
	await expect(details).toContainText('IMG_0001.jpg');
	await expect(details).not.toContainText('สถานที่');
	await page.keyboard.press('Escape');
	await page.keyboard.press('Escape');
	await expect(viewer(page)).toHaveCount(0);

	const answered = page.waitForResponse('https://tiles.openfreemap.org/**');
	await openDetails(page, 1);
	await answered;
	await expect(details.getByRole('link', { name: 'เปิดแผนที่' })).toBeVisible();
	await expect(details.getByRole('group', { name: mapName })).toHaveCount(0);
});

for (const layout of ['grid', 'masonry'])
	test(`the mouse over a photo shows who took it in ${layout}`, async ({ page, context }) => {
		await context.addCookies([
			{ name: 'photo_layout', value: layout, url: test.info().project.use.baseURL! }
		]);
		await oldestFirst(page);
		await page.goto(album);
		// Every photographer took nine in a row. The third one does not want to be named.
		const [withPicture, withInitial, unnamed] = [0, 9, 18].map((n) => tiles(page).nth(n));
		await expect(withPicture).toBeVisible();
		await expect(page.getByText('ภาพโดย')).toHaveCount(0);

		await withPicture.hover();
		await expectCredit(withPicture, 'ช่างภาพตัวอย่าง');
		const picture = withPicture.locator('[data-slot=avatar] img');
		await expect(picture).toBeVisible();
		await expect(picture).toHaveJSProperty('complete', true);
		expect(await picture.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(
			0
		);

		await withInitial.hover();
		await expectCredit(withInitial, 'ช่างภาพคนที่สอง');
		await expect(withInitial.locator('[data-slot=avatar]')).toHaveText('ช');

		await unnamed.hover();
		await expect(unnamed).not.toContainText('ภาพโดย');
	});

for (const width of [360, 1280])
	test(`the way back to the top is there on the way up at ${width} px`, async ({ page }) => {
		await page.setViewportSize({ width, height: 740 });
		await page.goto(album);
		await expect(tiles(page).first()).toBeVisible();
		const button = page.getByRole('button', { name: 'กลับขึ้นบนสุด' });
		const scroll = async (by: number) => {
			await page.mouse.wheel(0, by);
			await page.waitForTimeout(200);
		};
		await page.mouse.move(width / 2, 400);
		// Not near the top, and not on the way down.
		await scroll(600);
		await scroll(-100);
		await expect(button).toHaveCount(0);
		await scroll(2000);
		await expect(button).toHaveCount(0);
		await scroll(-100);
		await expect(button).toBeVisible();
		// The first time it has its text, which then goes. The arrow stays where it is.
		const arrow = async () => (await button.locator('svg').boundingBox())!.x;
		const wide = async () => (await button.boundingBox())!.width;
		const arrowAt = await arrow();
		expect(await wide()).toBeGreaterThan(100);
		await expect.poll(wide).toBe(44);
		expect(await arrow()).toBeCloseTo(arrowAt, 0);
		const { x, y, width: size, height } = (await button.boundingBox())!;
		expect(x + size).toBeGreaterThan(width - 40);
		expect(x + size).toBeLessThan(width);
		expect(y + height).toBeGreaterThan(740 - 40);
		expect(y + height).toBeLessThan(740);
		await scroll(100);
		await expect(button).toHaveCount(0);
		await scroll(-100);
		expect(await wide()).toBe(44);

		// Everything at the top is back in its own place, as on a page that was just opened.
		await button.click();
		await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
		await expect(button).toHaveCount(0);
		await expect(page.getByRole('heading', { level: 1 })).toBeFocused();
		const places = () =>
			page
				.locator('[data-top-bar], [data-photo]:first-child')
				.evaluateAll((all) => all.slice(0, 3).map((part) => part.getBoundingClientRect().top));
		const after = await places();
		await page.reload();
		await expect(tiles(page).first()).toBeVisible();
		await page.evaluate(() => scrollTo(0, 0));
		await expect.poll(places).toEqual(after);
	});

test('shows the newest photos first, or the oldest when people choose that', async ({ page }) => {
	await page.goto(album);
	const first = () => tiles(page).first().getAttribute('data-photo');
	const newest = await first();
	const sort = page.getByRole('button', { name: 'เรียงรูปตาม' });
	await expect(sort).toContainText('ใหม่สุดก่อน');
	const list = async (query: string) => {
		const answer = await page.request.get(
			`/api/v1${new URL(page.url()).pathname.replace('/album/', '/albums/')}/photos?${query}`
		);
		return ((await answer.json()) as { photos: { id: string }[] }).photos.map(({ id }) => id);
	};
	const oldest = (await list('sort=oldest&limit=2'))[0];
	expect(newest).toBe((await list('limit=2'))[0]);
	expect(oldest).not.toBe(newest);

	// Other photos are at the chosen places then, so the choice goes away.
	let arrive!: () => void;
	const wait = new Promise<void>((done) => (arrive = done));
	await page.route(/\/api\/v1\/albums\//, async (route) => {
		await wait;
		await route.continue();
	});
	await page.getByRole('button', { name: 'เลือกรูป' }).click();
	await tiles(page).first().click();
	await sort.click();
	await page.getByRole('menuitemradio', { name: 'เก่าสุดก่อน' }).click();
	await expect(page.getByRole('menu')).toHaveCount(0);
	// The old photos are out of reach meanwhile.
	await expect(tiles(page).first()).toBeHidden();
	arrive();
	await expect.poll(first).toBe(oldest);
	await expect(tiles(page).first()).toBeVisible();
	await expect(page.getByRole('button', { name: 'เลือกรูป' })).toBeVisible();
	await page.unroute(/\/api\/v1\/albums\//);
	await sort.click();
	await page.getByRole('menuitemradio', { name: 'ใหม่สุดก่อน' }).click();
	await expect.poll(first).toBe(newest);

	// From further down, it goes back to the first photo.
	await page.mouse.wheel(0, 3000);
	await sort.click();
	await page.getByRole('menuitemradio', { name: 'เก่าสุดก่อน' }).click();
	await expect.poll(first).toBe(oldest);
	await expect(tiles(page).first()).toBeInViewport();

	// The photo in full screen follows the same order, and the choice stays.
	await tiles(page).first().click();
	await page.keyboard.press('ArrowRight');
	await expect(page).toHaveURL(new RegExp(`photo=${(await list('sort=oldest&limit=2'))[1]}`));
	await page.reload();
	await page.goto(album);
	expect(await first()).toBe(oldest);
	await expect(sort).toContainText('เก่าสุดก่อน');
});
