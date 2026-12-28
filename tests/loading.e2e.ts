import { expect, test, type Locator, type Page } from '@playwright/test';
import { logInWithCreasy } from './support/log-in';

const album = '/album/color-sports-2026';

/** Holds back the data of every next page until the returned function is called. */
async function holdPages(page: Page) {
	let release = () => {};
	const released = new Promise<void>((resolve) => (release = resolve));
	await page.route(
		(url) => url.pathname.endsWith('__data.json') || url.pathname.startsWith('/api/v1/'),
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

test('the bar at the top says at once that a press worked', async ({ page }) => {
	await page.goto('/');
	const release = await holdPages(page);
	const bar = page.locator('[data-loading-bar]');
	await expect(bar).toHaveCount(0);
	await page.getByRole('main').locator('a[href*="/album/"]').first().click();
	await expect(bar).toBeVisible();

	release();
	await expect(page).toHaveURL(/\/album\//);
	await expect(bar).toHaveCount(0);
});

test('a category opens at once, with places for its albums', async ({ page }) => {
	await page.goto('/');
	const release = await holdPages(page);
	const albums = page.getByRole('main').locator('a[href*="/album/"]');
	const category = page.getByRole('link', { name: 'คอนเสิร์ต', exact: true });
	await category.click();
	await expect(category).toHaveAttribute('aria-current', 'true');
	await expect(page).toHaveURL('/?category=concert');
	await expect(page.locator('[data-skeletons]')).toBeVisible();
	await expect(albums.first()).toBeHidden();

	release();
	await expect(page.locator('[data-skeletons]')).toHaveCount(0);
	await expect(albums).toHaveCount(5);
	await expect(category).toHaveAttribute('aria-current', 'true');
});

test('an album opens at once, with what its card said', async ({ page }) => {
	await page.goto('/');
	const card = page.getByRole('main').locator('a[href^="/album/"]').first();
	const name = await card.getByRole('heading').innerText();
	const address = (await card.getAttribute('href'))!;
	const asked: string[] = [];
	page.on('request', (request) => asked.push(request.url()));
	const release = await holdPages(page);
	await card.click();
	await expect(page).toHaveURL(address);
	await expect(page.getByRole('heading', { level: 1 })).toHaveText(name);
	await expect(page).toHaveTitle(new RegExp(`^${name}`));
	await expect(page.locator('[data-skeletons]')).toBeVisible();

	release();
	await expect(page.locator('[data-photo]').first()).toBeVisible();
	await expect(page.locator('[data-skeletons]')).toHaveCount(0);
	expect(asked.filter((url) => url.includes('__data.json'))).toEqual([]);
});

test('the way back shows what was there, in the same place', async ({ page }) => {
	await page.goto('/');
	const cards = page.getByRole('main').locator('a[href^="/album/"]');
	await cards.nth(9).scrollIntoViewIfNeeded();
	const place = await page.evaluate(() => scrollY);
	expect(place).toBeGreaterThan(500);
	await cards.nth(9).click();
	await expect(page.locator('[data-photo]').first()).toBeVisible();

	// Nothing arrives, so all of this was here already.
	await holdPages(page);
	await page.goBack();
	await expect(cards).toHaveCount(12);
	await expect(cards.nth(9)).toBeInViewport();
	expect(await page.evaluate(() => scrollY)).toBe(place);
	await expect(page.locator('[data-skeletons]')).toHaveCount(0);
});

test('an album that is gone answers like on a first visit', async ({ page }) => {
	await page.goto('/');
	await page.route(
		(url) => url.pathname.startsWith('/api/v1/albums/'),
		(route) => route.fulfill({ status: 404, json: { status: 404 } })
	);
	await page.getByRole('main').locator('a[href^="/album/"]').first().click();
	await expect(page.getByRole('heading', { level: 1 })).toHaveText('ไม่พบหน้านี้');
	await expect(page.locator('[data-skeletons]')).toHaveCount(0);
});

test('the way back from the login page leads to the same place', async ({ page }) => {
	await page.goto('/');
	await expect(page.locator('#svelte-announcer')).toBeAttached();
	await page.evaluate(() => scrollTo({ top: 1000, behavior: 'instant' }));
	await page.evaluate(() => scrollTo({ top: 900, behavior: 'instant' }));
	const release = await holdPages(page);
	await page
		.getByRole('banner')
		.getByRole('link', { name: 'เข้าสู่ระบบ' })
		.evaluate((link: HTMLElement) => link.click());
	await expect(page.locator('[data-page-coming]')).toBeVisible();
	release();
	await expect(page.getByRole('heading', { name: 'เข้าสู่ระบบ' })).toBeVisible();
	await page.goBack();
	await expect.poll(() => page.evaluate(() => scrollY)).toBe(900);
});

test('without a connection an album offers to try again, and the list stays', async ({ page }) => {
	await page.goto('/');
	const cards = page.getByRole('main').locator('a[href^="/album/"]');
	await cards.first().click();
	await expect(page.locator('[data-photo]').first()).toBeVisible();

	await page.route('**/api/v1/**', (route) => route.abort());
	await page.goBack();
	const failed = page.waitForEvent('requestfailed');
	await expect(cards).toHaveCount(12);
	await failed.catch(() => {});
	await page.waitForTimeout(300);
	await expect(cards).toHaveCount(12);

	await cards.nth(1).click();
	await expect(page.getByRole('heading', { level: 1 })).toHaveText('เปิดหน้านี้ไม่ได้');
	await expect(page.getByRole('link', { name: 'ลองใหม่' })).toBeVisible();
});

test('an open photo stays the same when newer ones arrive', async ({ page }) => {
	await page.goto('/');
	const card = page.getByRole('main').locator('a[href^="/album/"]').first();
	await card.click();
	const photos = page.locator('[data-photo]');
	await expect(photos.first()).toBeVisible();
	const third = (await photos.nth(2).getAttribute('data-photo'))!;
	await page.goBack();
	await expect(card).toBeVisible();

	let release!: () => void;
	const released = new Promise<void>((resolve) => (release = resolve));
	await page.route(/\/api\/v1\/albums\/[^/]+\/photos\?/, async (route) => {
		const response = await route.fetch();
		const body = (await response.json()) as { photos: unknown[]; total: number };
		body.photos.shift();
		await released;
		await route.fulfill({ response, json: { ...body, total: body.total - 1 } });
	});
	await card.click();
	await photos.nth(2).click();
	await expect(page).toHaveURL(new RegExp(`photo=${third}`));
	const answered = page.waitForResponse(/\/photos\?/);
	release();
	await (await answered).finished();
	await page.waitForTimeout(300);
	await page.keyboard.press('Escape');
	await expect(page.getByRole('dialog')).toHaveCount(0);
	await expect(photos.nth(2)).toHaveAttribute('data-photo', third);
});

test('favorites ask for a login when it ended meanwhile', async ({ page }) => {
	await page.goto('/login?returnTo=/');
	await logInWithCreasy(page, 'nid');
	await page.goto(album);
	await expect(page.locator('#svelte-announcer')).toBeAttached();
	await page.context().clearCookies();
	await page.getByRole('link', { name: 'ภาพที่ถูกใจ' }).click();
	await expect(page.getByText('ฟีเจอร์นี้ต้องเข้าสู่ระบบก่อน')).toBeVisible();
	await expect(page.getByRole('heading', { name: 'เปิดหน้านี้ไม่ได้' })).toHaveCount(0);
});

for (const width of [390, 1280]) {
	test(`a section shows places for its photos from the first one at ${width}px`, async ({
		page
	}) => {
		await page.setViewportSize({ width, height: 800 });
		await page.goto(album);
		const sections = page.getByRole('navigation', { name: 'ช่วงงาน' });
		const section = sections.locator('a[href$="section=football"]');
		const places = page.locator('[data-skeletons]');
		const photos = page.locator('[data-photo]');
		await page.mouse.move(width / 2, 600);
		await page.mouse.wheel(0, 1500);
		await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(1000);

		const release = await holdPages(page);
		await section.click();
		await expect(section).toHaveAttribute('aria-current', 'true');
		await expect(sections.locator('[aria-current]')).toHaveCount(1);
		await expect(places).toBeVisible();
		await expect(photos.first()).toBeHidden();
		// Right below the row of sections, where the first photo will be.
		await expect.poll(async () => (await places.boundingBox())!.y).toBeCloseTo(128, 0);
		const { x, y } = (await places.boundingBox())!;

		release();
		await expect(page).toHaveURL(`${album}?section=football`);
		await expect(places).toHaveCount(0);
		const first = (await photos.first().boundingBox())!;
		expect([first.x, first.y]).toEqual([x, y]);
	});
}

test('another order of the photos waits in the same way', async ({ page }) => {
	await page.goto(album);
	const release = await holdPages(page);
	const sort = page.getByRole('button', { name: 'เรียงรูปตาม' });
	await sort.click();
	await page.getByRole('menuitemradio', { name: 'เก่าสุดก่อน' }).click();
	await expect(page.locator('[data-skeletons]')).toBeVisible();

	release();
	await expect(page.locator('[data-skeletons]')).toHaveCount(0);
	await expect(page.locator('[data-photo]').first()).toBeVisible();
});

test('an order that was here before shows at once, and a late answer does not replace it', async ({
	page
}) => {
	await page.goto(album);
	const first = page.locator('[data-photo]').first();
	const newest = (await first.getAttribute('data-photo'))!;
	const release = await holdPages(page);
	const sort = page.getByRole('button', { name: 'เรียงรูปตาม' });
	const places = page.locator('[data-skeletons]');
	const choose = async (order: string) => {
		await sort.click();
		await page.getByRole('menuitemradio', { name: order }).click();
	};
	await choose('เก่าสุดก่อน');
	await expect(places).toBeVisible();
	await choose('ใหม่สุดก่อน');
	await expect(places).toHaveCount(0);
	await expect(first).toHaveAttribute('data-photo', newest);

	const late = page.waitForResponse(/sort=oldest/);
	release();
	await (await late).finished();
	await page.waitForTimeout(200);
	await expect(first).toHaveAttribute('data-photo', newest);
	await expect(sort).toContainText('ใหม่สุดก่อน');
});

test('keys leave the old photos alone while others are on their way', async ({ page }) => {
	await page.goto(album);
	const release = await holdPages(page);
	const sections = page.getByRole('navigation', { name: 'ช่วงงาน' });
	await sections.locator('a[href$="section=football"]').click();
	await expect(page.locator('[data-skeletons]')).toBeVisible();
	await page.keyboard.press('Control+a');
	await expect(page.getByRole('button', { name: 'กำลังเลือก' })).toHaveCount(0);

	release();
	await expect(page.locator('[data-photo]').first()).toBeVisible();
	await page.keyboard.press('Control+a');
	await expect(page.getByRole('button', { name: 'กำลังเลือก' })).toHaveText('กำลังเลือก 199');
});

test('on the way back between sections the page stays where it is', async ({ page }) => {
	await page.goto(album);
	await page.getByRole('button', { name: 'รูปแบบการแสดงรูป' }).click();
	await page.getByRole('menuitemradio', { name: 'Grid' }).click();
	const newest = (await page.locator('[data-photo]').first().getAttribute('data-photo'))!;
	await page
		.getByRole('navigation', { name: 'ช่วงงาน' })
		.locator('a[href$="section=football"]')
		.click();
	await expect(page).toHaveURL(`${album}?section=football`);
	await expect(page.locator('[data-photo]').first()).not.toHaveAttribute('data-photo', newest);
	// Further down than the empty places reach.
	const place = 1800;
	await page.evaluate((top) => scrollTo({ top, behavior: 'instant' }), place);
	await expect.poll(() => page.evaluate(() => scrollY)).toBe(place);

	const release = await holdPages(page);
	await page.goBack();
	await expect(page.locator('[data-loading-bar]')).toBeVisible();
	await page.waitForTimeout(200);
	expect(await page.evaluate(() => scrollY)).toBe(place);
	release();
	await expect(page.locator('[data-loading-bar]')).toHaveCount(0);
	expect(await page.evaluate(() => scrollY)).toBe(place);
});

test('favorites without a login promise no photos', async ({ page }) => {
	await page.goto(album);
	const release = await holdPages(page);
	await page.getByRole('link', { name: 'ภาพที่ถูกใจ' }).click();
	await expect(page.locator('[data-loading-bar]')).toBeVisible();
	await expect(page.locator('[data-skeletons]')).toHaveCount(0);
	await expect(page.locator('[data-photo]').first()).toBeVisible();
	release();
	await expect(page.getByText('ฟีเจอร์นี้ต้องเข้าสู่ระบบก่อน')).toBeVisible();
});

test('a photo under the mouse fetches nothing ahead', async ({ page }) => {
	await page.goto(album);
	const asked: string[] = [];
	page.on('request', (request) => asked.push(request.url()));
	await page.locator('[data-photo]').nth(1).hover();
	await page.waitForTimeout(300);
	expect(asked.filter((url) => /__data\.json|\/api\//.test(url))).toEqual([]);
});

test('the login buttons wait together, and work again after coming back', async ({ page }) => {
	await page.goto('/login');
	// Stays on the page, as during a slow answer. The tests of the login itself send the form.
	await page.evaluate(() => addEventListener('submit', (event) => event.preventDefault()));
	const creasy = page.getByRole('button', { name: 'ใช้บัญชี Creasy' });
	const others = [
		page.getByRole('button', { name: 'ใช้บัญชี Google' }),
		page.getByRole('button', { name: 'ใช้ passkey' })
	];

	// Without the tick nothing is on its way.
	await creasy.click();
	await expect(creasy).toBeEnabled();

	await page.getByRole('checkbox', { name: 'รับทราบ' }).check();
	const { width } = (await creasy.boundingBox())!;
	await creasy.click();
	await expect(creasy).toBeDisabled();
	await expect(creasy).toHaveAttribute('aria-busy', 'true');
	await expect(creasy.locator('.animate-spin')).toBeVisible();
	expect((await creasy.boundingBox())!.width).toBe(width);
	for (const button of others) await expect(button).toBeDisabled();

	// What a browser does when it keeps the page and shows it again.
	await page.evaluate(() =>
		dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true }))
	);
	for (const button of [creasy, ...others]) await expect(button).toBeEnabled();
});

test('the login buttons come back when the next page never does', async ({ page }) => {
	await page.clock.install();
	await page.goto('/login');
	await page.evaluate(() => addEventListener('submit', (event) => event.preventDefault()));
	await page.getByRole('checkbox', { name: 'รับทราบ' }).check();
	const google = page.getByRole('button', { name: 'ใช้บัญชี Google' });
	await google.click();
	await page.clock.runFor(1000);
	await expect(google).toBeDisabled();
	await page.clock.runFor(10_000);
	await expect(google).toBeEnabled();
});

test('a cover that is still loading shows when its album becomes the first', async ({ page }) => {
	let release = () => {};
	const released = new Promise<void>((resolve) => (release = resolve));
	await page.goto('/');
	const cards = page.getByRole('main').locator('a[href*="/album/"]');
	// The server writes a shorter address, which changes once the page has started.
	await expect(cards.nth(1)).toHaveAttribute('href', /^\/album\//);
	const target = (await cards.nth(1).getAttribute('href'))!;
	const cover = page.locator(`a[href="${target}"] img`).first();
	const src = (await cover.getAttribute('src'))!;
	await page.route(
		(url) => url.href.endsWith(src),
		async (route) => {
			await released;
			await route.continue();
		}
	);
	await page.reload({ waitUntil: 'commit' });
	const name = await cards.nth(1).getByRole('heading').innerText();
	await expect.poll(() => cover.evaluate((image) => image.style.opacity)).toBe('0');
	await page.getByRole('textbox', { name: 'ค้นหาอัลบั้ม' }).fill(name);
	await expect(cards.first()).toHaveAttribute('href', target);
	release();
	await expect(cover).toHaveCSS('opacity', '1');
});

test('a search waits in the place of the albums, and leaves the search box', async ({ page }) => {
	await page.goto('/');
	const albums = page.getByRole('main').locator('a[href*="/album/"]');
	const release = await holdPages(page);
	const search = page.getByRole('textbox', { name: 'ค้นหาอัลบั้ม' });
	await search.fill('Freshy');
	await expect(page.locator('[data-skeletons]')).toBeVisible();
	await expect(albums.first()).toBeHidden();
	await expect(search).toBeFocused();

	release();
	await expect(albums.first()).toHaveAttribute('href', /freshy/);
	await expect(page.locator('[data-skeletons]')).toHaveCount(0);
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

/** Holds back pictures whose address matches until the returned function is called. */
async function holdPictures(page: Page, address: RegExp) {
	let release = () => {};
	const released = new Promise<void>((resolve) => (release = resolve));
	await page.route(address, async (route) => {
		await released;
		await route.continue();
	});
	return release;
}
const behind = (place: Locator) =>
	place.evaluate((element) => getComputedStyle(element).backgroundImage);
const opacity = (image: Locator) => image.evaluate((element) => getComputedStyle(element).opacity);

test('covers and photos are a blur until they are here', async ({ page }) => {
	let release = await holdPictures(page, /\/samples\/photos\//);
	await page.goto('/', { waitUntil: 'commit' });
	const card = page.locator('a[href="/album/color-sports-2026"]');
	expect(await behind(card.locator('div').first())).toMatch(
		/^url\("data:image\/svg\+xml,.*data:image\/bmp;base64,/
	);
	release();

	release = await holdPictures(page, /\/samples\/pictures\//);
	await card.click();
	const photo = page.locator('[data-photo]').first();
	await expect(photo).toBeVisible();
	expect(await behind(photo)).toMatch(/^url\("data:image\/svg\+xml,.*data:image\/bmp;base64,/);
	await expect.poll(() => opacity(photo.locator('img'))).toBe('0');
	release();
	await expect.poll(() => opacity(photo.locator('img'))).toBe('1');
});

test('a photo in full screen is its small copy, blurred, until the large one is here', async ({
	page
}) => {
	const release = await holdPictures(page, /\/samples\/pictures\/.*\.jpg$/);
	await page.goto(album);
	await page.locator('[data-photo]').nth(1).click();
	const large = page.getByRole('img', { name: 'รูปที่ 2', exact: true });
	const blur = large.locator('xpath=..').locator('[data-blur]');
	await expect(blur).toBeVisible();
	await expect(blur.locator('img')).toHaveAttribute('src', /\.webp$/);
	await expect.poll(() => opacity(large)).toBe('0');
	// It is where the photo will be.
	const [place, room] = [(await blur.boundingBox())!, (await large.boundingBox())!];
	expect(Math.abs(place.x + place.width / 2 - (room.x + room.width / 2))).toBeLessThan(1);
	expect(place.width).toBeLessThanOrEqual(room.width + 1);
	expect(place.height).toBeLessThanOrEqual(room.height + 1);

	release();
	await expect.poll(() => opacity(large)).toBe('1');
	await expect(blur).toBeHidden();
	const shape = await large.evaluate(
		(image: HTMLImageElement) => image.naturalWidth / image.naturalHeight
	);
	expect(place.width / place.height).toBeCloseTo(shape, 1);
});

test('when the large copy cannot be loaded, the small one is shown sharp', async ({ page }) => {
	await page.route(/\/samples\/pictures\/.*\.jpg$/, (route) => route.abort());
	await page.goto(album);
	await page.locator('[data-photo]').nth(1).click();
	const large = page.getByRole('img', { name: 'รูปที่ 2', exact: true });
	const small = large.locator('xpath=..').locator('[data-blur] img');
	await expect(small).toBeVisible();
	await expect(small).toHaveCSS('filter', 'none');
	await expect.poll(() => opacity(large)).toBe('0');
});
