import { expect, test, type Page } from '@playwright/test';

// Another time zone than the one of the server, because the visitor's own clock counts.
test.use({ timezoneId: 'Asia/Bangkok' });

const wall = (page: Page) => page.getByRole('dialog', { name: 'นับถอยหลังสู่ปี 2027' });
const bar = (page: Page) => page.locator('[data-new-year-bar]');
const sky = (page: Page) => page.locator('[data-new-year-fireworks]');
const openAt = async (page: Page, time: string, address = '/') => {
	await page.clock.install({ time: new Date(`${time}+07:00`) });
	await page.goto(address);
	// The part of the page that knows the time works now.
	await expect(page.locator('body')).toBeVisible();
};

test('counts down over the page, and leaves the bar and the fireworks behind', async ({ page }) => {
	await openAt(page, '2026-12-31T23:58:30');
	await expect(page.getByRole('main').getByRole('link').first()).toBeVisible();
	await expect(wall(page)).toBeHidden();
	await expect(bar(page)).toBeHidden();

	await page.clock.fastForward(35_000);
	await expect(wall(page)).toBeVisible();
	await expect(wall(page).getByText('อีก 60 วินาทีถึงปี 2027')).toBeAttached();
	await page.clock.fastForward(60_000);
	await expect(wall(page).getByText('Happy New Year 2027')).toBeAttached();
	await page.clock.fastForward(15_000);
	await expect(wall(page)).toBeHidden();
	await expect(bar(page)).toBeInViewport();
	await expect(sky(page)).toBeAttached();
});

test('can be skipped with Esc or the button, also after a reload', async ({ page }) => {
	await openAt(page, '2026-12-31T23:59:20');
	await expect(wall(page)).toBeVisible();
	await page.keyboard.press('Escape');
	await page.clock.runFor(1000);
	await expect(wall(page)).toBeHidden();
	await page.reload();
	await page.clock.runFor(1000);
	await expect(page.getByRole('main').getByRole('link').first()).toBeVisible();
	await expect(wall(page)).toBeHidden();

	await page.goto('/?newyear=30');
	await wall(page).getByRole('button', { name: 'ข้าม' }).click();
	await page.clock.runFor(1000);
	await expect(wall(page)).toBeHidden();
});

for (const way of ['Esc', 'the button'])
	test(`leaves an open photo as it was when skipped with ${way}`, async ({ page }) => {
		await openAt(page, '2026-12-31T23:58:30');
		await page.getByRole('main').locator('a[href*="/album/"]').first().click();
		await page.getByRole('main').locator('a[href*="photo"]').first().click();
		const photo = page.getByRole('dialog').first();
		await expect(photo).toBeVisible();
		await page.clock.fastForward(35_000);
		await expect(wall(page)).toBeVisible();
		if (way === 'Esc') await page.keyboard.press('Escape');
		else await wall(page).getByRole('button', { name: 'ข้าม' }).click();
		await page.clock.runFor(1000);
		await expect(wall(page)).toBeHidden();
		await expect(photo).toBeVisible();
	});

for (const [time, hasBar, hasSky] of [
	['2027-01-03T23:59:00', true, true],
	['2027-01-04T00:00:01', true, false],
	['2027-01-07T23:59:00', true, false],
	['2027-01-08T00:00:01', false, false]
] as const)
	test(`shows what belongs to ${time}`, async ({ page }) => {
		await openAt(page, time);
		await expect(sky(page)).toHaveCount(hasSky ? 1 : 0);
		await expect(bar(page)).toBeVisible({ visible: hasBar });
		await expect(wall(page)).toBeHidden();
	});

test('previews the site after midnight, where links still work', async ({ page }) => {
	await page.goto('/?newyear=0');
	await expect(bar(page)).toBeVisible();
	await expect(sky(page)).toBeAttached();
	await expect(wall(page)).toBeHidden();
	await bar(page).getByRole('button', { name: 'หยุดแถบวิ่งและพลุ' }).click();
	await expect(bar(page).getByRole('button', { name: 'เล่นแถบวิ่งและพลุต่อ' })).toBeVisible();
	await page.getByRole('main').locator('a[href*="/album/"]').first().click();
	await expect(page).toHaveURL(/\/album\//);
	await expect(bar(page)).toBeVisible();
});

test('keeps still for people who ask for less motion', async ({ page }) => {
	await page.emulateMedia({ reducedMotion: 'reduce' });
	await page.goto('/?newyear=0');
	await expect(bar(page)).toBeVisible();
	await expect(sky(page)).toHaveCount(0);
	await expect(bar(page).getByRole('button')).toBeHidden();
});
