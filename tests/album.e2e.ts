import { expect, test, type Page } from '@playwright/test';

// The preview server starts with the sample albums in samples/albums.ts.
const album = '/album/color-sports-2026';
const tiles = (page: Page) => page.locator('main [data-photo]');
const sections = (page: Page) => page.getByRole('navigation', { name: 'ช่วงงาน' });
const viewer = (page: Page) => page.getByRole('dialog');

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
	await expect(tiles(page).first()).toBeInViewport();
	expect(await tiles(page).first().getAttribute('data-photo')).not.toBe(first);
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
				.nth(back ? 0 : 1);
			await section.click();
			await expect(section).toHaveAttribute('aria-current', 'true');
			await page.waitForTimeout(300);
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
		await expect(link).toContainText(/\d รูป/);
	}
	const pictures = sections(page).getByRole('link').locator('img');
	await expect(sections(page).getByRole('link')).toHaveCount(5);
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
	await viewer(page).getByRole('button', { name: 'รายละเอียด' }).click();
	await expect(viewer(page).getByText('กล้อง')).toBeVisible();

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
	await page.goto(album);
	await tiles(page).first().click();
	const one = page.waitForEvent('download');
	await viewer(page).getByRole('link', { name: 'ดาวน์โหลด' }).click();
	expect((await one).suggestedFilename()).toMatch(/\.jpe?g$/i);
	await page.keyboard.press('Escape');
	await expect(viewer(page)).toBeHidden();

	const names: string[] = [];
	page.on('download', (download) => names.push(download.suggestedFilename()));
	await page.getByRole('button', { name: 'เลือกรูป' }).click();
	await page.getByRole('checkbox', { name: 'รูปที่ 1', exact: true }).click();
	await page.getByRole('checkbox', { name: 'รูปที่ 2', exact: true }).click();
	await expect(page.getByRole('button', { name: 'กำลังเลือก 2' })).toBeVisible();
	await page.getByRole('button', { name: 'ดาวน์โหลด' }).click();
	await expect.poll(() => new Set(names).size).toBe(2);
});

test('the button to choose photos stays, counts them, and stops choosing', async ({ page }) => {
	await page.goto(album);
	const start = page.getByRole('button', { name: 'เลือกรูป' });
	const choosing = page.getByRole('button', { name: 'กำลังเลือก' });
	const download = page.getByRole('button', { name: 'ดาวน์โหลด' });
	await start.click();
	await expect(choosing).toHaveText('กำลังเลือก 0');
	await expect(choosing).toHaveAttribute('aria-pressed', 'true');
	await expect(download).toBeHidden();
	await page.getByRole('checkbox', { name: 'รูปที่ 1', exact: true }).click();
	await page.getByRole('checkbox', { name: 'รูปที่ 3', exact: true }).click();
	await expect(choosing).toHaveText('กำลังเลือก 2');
	await expect(download).toBeVisible();

	await choosing.click();
	await expect(start).toHaveAttribute('aria-pressed', 'false');
	await expect(download).toBeHidden();
	await expect(page.getByRole('checkbox')).toHaveCount(0);
});

const layoutMenu = (page: Page) => page.getByRole('button', { name: 'รูปแบบการแสดงรูป' });
async function chooseLayout(page: Page, name: 'Grid' | 'Masonry') {
	await layoutMenu(page).click();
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
		await expect(layoutMenu(page)).toContainText('Grid');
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
				leftOver: all[0].parentElement!.getBoundingClientRect().bottom - end,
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
	expect(await edges(page)).toHaveLength(3);
	await page.goto('/album/winter-market-2026');
	await expect(layoutMenu(page)).toContainText('Masonry');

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
	await expect(layoutMenu(page)).toContainText('Grid');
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
