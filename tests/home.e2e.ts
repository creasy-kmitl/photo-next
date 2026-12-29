import { expect, test, type Page } from '@playwright/test';

// The preview server starts with the sample albums in samples/albums.ts.
const cards = (page: Page) => page.getByRole('main').locator('a[href*="/album/"]');
const pages = (page: Page) => page.getByRole('navigation', { name: 'หน้า', exact: true });
const search = (page: Page) => page.getByRole('textbox', { name: 'ค้นหาอัลบั้ม' });

test('shows published albums, newest first, in pages', async ({ page }) => {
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

	await pages(page).getByRole('link', { name: 'หน้า 2', exact: true }).click();
	await expect(page).toHaveURL('/?page=2');
	await expect(cards(page)).toHaveCount(12);
	await expect(cards(page).first()).toContainText('Acoustic Afternoon');
	await expect(page.getByRole('link', { name: 'หน้า 2', exact: true })).toHaveAttribute(
		'aria-current',
		'page'
	);
	await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
	await expect(page.getByText('Photo Walk')).toBeHidden();
	await expect(page.getByText('Valentine Market')).toBeHidden();

	await page.goBack();
	await expect(cards(page).first()).toContainText('Winter Market 2026');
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

test('sorts, keeps the order while searching, and starts again at page 1', async ({ page }) => {
	await page.goto('/?page=2');
	await page.getByRole('button', { name: 'เรียงตาม' }).click();
	await page.getByRole('menuitemradio', { name: 'รูปเยอะสุด' }).click();
	await expect(page).toHaveURL('/?sort=photos');
	await expect(cards(page).first()).toContainText('พิธีรับปริญญา 2569');

	await page.getByRole('link', { name: 'คอนเสิร์ต', exact: true }).click();
	await expect(page).toHaveURL('/?category=concert&sort=photos');
	await expect(cards(page).first()).toContainText('Freshy Night 2026');
	// Everything fits on one page.
	await expect(pages(page)).toBeHidden();

	await page.goto('/?sort=oldest');
	await expect(cards(page).first()).toContainText('พิธีรับปริญญา 2567');
});

test('shows the albums posted in one year, together with the other choices', async ({ page }) => {
	const pickYear = async (now: string, year: string) => {
		await page.getByRole('button', { name: `เรียงตาม ล่าสุด${now}`, exact: true }).click();
		await page.getByRole('menuitemradio', { name: year }).click();
	};
	await page.goto('/?page=2');
	await page.getByRole('button', { name: 'เรียงตาม' }).click();
	const years = page.getByRole('group', { name: 'ปีที่ลงอัลบั้ม' });
	await expect(years.getByRole('menuitemradio')).toHaveText(['ทุกปี', '2569', '2568', '2567']);
	await expect(page.getByRole('menuitemradio', { name: 'ทุกปี' })).toBeChecked();
	await page.getByRole('menuitemradio', { name: '2568' }).click();
	await expect(page).toHaveURL('/?year=2025');
	await expect(cards(page)).toHaveCount(2);

	await page.getByRole('link', { name: 'ค่ายและเวิร์กช็อป', exact: true }).click();
	await expect(page).toHaveURL('/?category=workshop&year=2025');
	await expect(cards(page)).toHaveCount(1);
	await expect(cards(page)).toContainText('Hack Night 2025');

	// The event was on 31 December 2025, and the album was posted in 2026.
	await page.goto('/?q=countdown');
	await expect(cards(page)).toHaveCount(1);
	await pickYear('', '2569');
	await expect(page).toHaveURL('/?q=countdown&year=2026');
	await expect(cards(page)).toHaveCount(1);
	await pickYear(' · 2569', '2568');
	await expect(page.getByText('ไม่พบอัลบั้มที่ตรงกัน')).toBeVisible();
	await pickYear(' · 2568', 'ทุกปี');
	await expect(page).toHaveURL('/?q=countdown');

	await page.goto('/?year=2026');
	await pages(page).getByRole('link', { name: 'หน้า 2', exact: true }).click();
	await expect(page).toHaveURL('/?year=2026&page=2');

	await page.getByRole('banner').getByRole('button', { name: 'ภาษา ไทย' }).click();
	await page.getByRole('menuitemradio', { name: 'English' }).click();
	await expect(page.getByRole('button', { name: 'Sort by Newest · 2026' })).toBeVisible();
});

test('keeps every choice made while the page is still loading', async ({ page }) => {
	await page.goto('/');
	const concert = page.getByRole('link', { name: 'คอนเสิร์ต', exact: true });
	const pickMostPhotos = async () => {
		await page.getByRole('button', { name: 'เรียงตาม' }).click();
		await page.getByRole('menuitemradio', { name: 'รูปเยอะสุด' }).click();
	};
	// Every new list takes a second, so the next choice always comes before it.
	await page.route('**/api/v1/albums?*', async (route) => {
		await new Promise((done) => setTimeout(done, 1000));
		await route.continue().catch(() => {});
	});

	await concert.click();
	await pickMostPhotos();
	await expect(page).toHaveURL('/?category=concert&sort=photos');

	await page.goto('/');
	await pickMostPhotos();
	await concert.click();
	await expect(page).toHaveURL('/?category=concert&sort=photos');

	await page.goto('/');
	await concert.click();
	await search(page).pressSequentially('music');
	await expect(page).toHaveURL('/?q=music&category=concert');
	await expect(search(page)).toHaveValue('music');
});

test('keeps what is typed right after a click, before the page starts to change', async ({
	page
}) => {
	await page.goto('/');
	const type = (text: string) =>
		search(page).evaluate((box: HTMLInputElement, value) => {
			// In one go, because SvelteKit waits a moment between a click and the change of page.
			document.querySelector<HTMLAnchorElement>('nav a[href*="category=concert"]')!.click();
			box.value = value;
			box.dispatchEvent(new Event('input', { bubbles: true }));
		}, text);

	await type('music');
	await expect(page).toHaveURL('/?q=music&category=concert');
	await expect(search(page)).toHaveValue('music');

	// A search that was about to start does not come back after a link that clears it.
	await search(page).evaluate((box: HTMLInputElement) => {
		box.value = 'sport';
		box.dispatchEvent(new Event('input', { bubbles: true }));
		document.querySelector<HTMLAnchorElement>('header a[href="/"]')!.click();
	});
	await expect(page).toHaveURL('/');
	await page.waitForTimeout(400);
	await expect(page).toHaveURL('/');
	await expect(search(page)).toHaveValue('');
});

/** Playwright scrolls the page to reach something in a bar that is still sliding in. */
const barToRest = (page: Page) =>
	expect
		.poll(async () => (await page.getByRole('banner').locator('[data-top-bar]').boundingBox())?.y)
		.toBe(0);

for (const viewport of [
	{ width: 1280, height: 800 },
	{ width: 390, height: 844 }
]) {
	test(`hides the bar on the way down and brings it back with the search and categories, ${viewport.width}px`, async ({
		page
	}) => {
		await page.setViewportSize(viewport);
		await page.goto('/');
		const header = page.getByRole('banner');
		const categories = page.getByRole('navigation', { name: 'หมวด' });
		const scrollBy = async (distance: number) => {
			await page.mouse.move(200, 500);
			await page.mouse.wheel(0, distance);
		};
		// Phones show it once people ask for it.
		await expect(search(page)).toHaveCount(viewport.width < 640 ? 0 : 1);

		await scrollBy(1000);
		await expect(header.getByRole('link').first()).not.toBeInViewport();
		await expect(categories).not.toBeInViewport();
		await scrollBy(-100);
		await expect(header.getByRole('link').first()).toBeInViewport();
		await expect(categories).toBeInViewport();
		await barToRest(page);

		// A choice in the bar shows the start of the new list, right below the bar.
		// Out of sight, and without a place, until the new list is here.
		const listTop = async () => Math.round((await cards(page).first().boundingBox())?.y ?? 0);
		await categories.getByRole('link', { name: 'ประเพณี' }).click();
		await expect(page).toHaveURL('/?category=culture');
		await expect.poll(listTop).toBe(120);
		await barToRest(page);

		const inBar = header.getByRole('textbox', { name: 'ค้นหาอัลบั้ม' });
		await inBar.pressSequentially('ลอย', { delay: 60 });
		await expect(page).toHaveURL(/q=.*&category=culture/);
		await expect(cards(page)).toHaveCount(1);
		await expect.poll(listTop).toBe(120);
		await expect(inBar).toBeFocused();

		// Typing carries on in the page's own box when it comes back.
		await page.evaluate(() => scrollTo(0, 0));
		await expect(search(page)).toHaveCount(1);
		await expect(search(page)).toBeFocused();
		await page.keyboard.type('ก');
		await expect(search(page)).toHaveValue('ลอยก');
	});
}

test('a list that takes long after a choice in the bar still starts right below it', async ({
	page
}) => {
	await page.goto('/');
	await page.mouse.move(200, 500);
	await page.mouse.wheel(0, 1000);
	await expect.poll(() => page.evaluate(() => scrollY)).toBe(1000);
	await page.mouse.wheel(0, -100);
	await expect.poll(() => page.evaluate(() => scrollY)).toBe(900);
	await barToRest(page);

	// Long enough for the empty places, which hide the old list.
	await page.route('**/api/v1/albums?*', async (route) => {
		await new Promise((resolve) => setTimeout(resolve, 1500));
		await route.continue();
	});
	const listTop = async () => Math.round((await cards(page).first().boundingBox())?.y ?? 0);
	await page.getByRole('link', { name: 'ประเพณี' }).click();
	await expect(page.getByRole('main').getByText('กำลังโหลด')).toBeVisible();
	await expect(page).toHaveURL('/?category=culture');
	await expect.poll(listTop).toBe(120);
	await barToRest(page);

	const inBar = page.getByRole('banner').getByRole('textbox', { name: 'ค้นหาอัลบั้ม' });
	await inBar.fill('ลอย');
	await expect(cards(page)).toHaveCount(1);
	await expect.poll(listTop).toBe(120);
	await expect(inBar).toBeFocused();
});

test('keeps the bar in sight for the keyboard and for less motion', async ({ page }) => {
	const logo = page.getByRole('banner').getByRole('link').first();
	const scrollDown = async () => {
		await page.mouse.move(200, 500);
		await page.mouse.wheel(0, 1000);
		await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(500);
	};
	await page.goto('/');
	await scrollDown();
	await expect(logo).not.toBeInViewport();
	await page.keyboard.press('Tab');
	await logo.focus();
	await expect(logo).toBeInViewport();

	await page.emulateMedia({ reducedMotion: 'reduce' });
	await page.goto('/');
	await scrollDown();
	await expect(logo).toBeInViewport();
});

test('goes to the last page when the address is past it', async ({ page }) => {
	await page.goto('/?sort=oldest&page=99');
	await expect(page).toHaveURL('/?sort=oldest&page=3');
	await expect(cards(page).last()).toContainText('Winter Market 2026');

	await page.goto('/?page=nonsense&sort=nonsense');
	await expect(cards(page).first()).toContainText('Winter Market 2026');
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

test('shows English names on the English page, or the Thai ones if there are none', async ({
	page
}) => {
	await page.goto('/');
	await expect(cards(page).nth(1)).toContainText('ดนตรีในสวน ครั้งที่ 8');
	await page.getByRole('banner').getByRole('button', { name: 'ภาษา ไทย' }).click();
	await page.getByRole('menuitemradio', { name: 'English' }).click();

	await expect(cards(page).nth(1)).toContainText('Music in the Park #8');
	await expect(cards(page).nth(1)).toContainText('Six student bands on the lawn');
	await page.getByRole('link', { name: 'Traditions' }).click();
	await expect(cards(page)).toHaveCount(3);
	await expect(cards(page).nth(0)).toContainText('Loy Krathong 2026');
	await expect(cards(page).nth(1)).toContainText('พิธีไหว้ครู 2569');
	// An English name with only a Thai description.
	await expect(cards(page).nth(2)).toContainText('Songkran 2026');
	await expect(cards(page).nth(2)).toContainText('สรงน้ำพระ');
});

test('searches without JavaScript', async ({ browser }) => {
	const context = await browser.newContext({ javaScriptEnabled: false });
	const page = await context.newPage();
	await page.goto('/?category=concert&sort=oldest');
	await search(page).fill('Rooftop');
	await search(page).press('Enter');
	await expect(cards(page)).toHaveCount(1);
	await expect(page).toHaveURL('/?category=concert&sort=oldest&q=Rooftop');

	await page.goto('/');
	await pages(page).getByRole('link', { name: 'หน้าถัดไป' }).click();
	await expect(cards(page)).toHaveCount(12);
	await context.close();
});

test('refuses broken queries', async ({ request }) => {
	for (const query of [
		'limit=0',
		'limit=51',
		'page=0',
		'page=x',
		'sort=name',
		'year=2569x',
		'year=69',
		`q=${'a'.repeat(101)}`
	]) {
		expect((await request.get(`/api/v1/albums?${query}`)).status(), query).toBe(422);
	}
});

for (const width of [1280, 390]) {
	test(`the menu of the albums keeps its size, ${width}px`, async ({ page }) => {
		await page.setViewportSize({ width, height: 800 });
		await page.goto('/');
		const menu = page.getByRole('button', { name: 'เรียงตาม' });
		const faces = page.getByRole('button', { name: 'ค้นหารูปด้วยใบหน้า' });
		const boxes = async () => [await faces.boundingBox(), await menu.boundingBox()];
		const before = await boxes();
		for (const [option, name] of [
			['2569', /ล่าสุด · 2569$/],
			['เก่าสุด', /เก่าสุด · 2569$/],
			['รูปเยอะสุด', /รูปเยอะสุด · 2569$/],
			['ทุกปี', /รูปเยอะสุด$/]
		] as const) {
			await menu.click();
			await page.getByRole('menuitemradio', { name: option }).click();
			await expect(page.getByRole('menu')).toHaveCount(0);
			if (width >= 640) await expect(menu).toHaveAccessibleName(name);
			expect(await boxes()).toEqual(before);
		}
	});
}

test('on phones the search box takes the place of the button to search by face', async ({
	page
}) => {
	await page.setViewportSize({ width: 390, height: 844 });
	await page.goto('/');
	await expect(page.locator('#svelte-announcer')).toBeAttached();
	const faces = page.getByRole('button', { name: 'ค้นหารูปด้วยใบหน้า' });
	const open = page.getByRole('button', { name: 'ค้นหาอัลบั้ม' });
	await open.click();
	await expect(search(page)).toBeFocused();
	await expect(faces).toBeHidden();
	await page.keyboard.press('Tab');
	await expect(faces).toBeVisible();

	await open.click();
	await search(page).fill('hack');
	await expect(page).toHaveURL('/?q=hack');
	await page.keyboard.press('Tab');
	await expect(search(page)).toBeVisible();
	await search(page).fill('');
	await expect(page).toHaveURL('/');
	await expect(search(page)).toBeFocused();

	await page.goto('/?q=hack');
	await page.getByRole('button', { name: 'ล้างคำค้นหา' }).click();
	await expect(page).toHaveURL('/');
	await expect(search(page)).toBeFocused();
});
