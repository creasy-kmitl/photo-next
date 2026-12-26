import { expect, test, type Page } from '@playwright/test';
import { logInWithCreasy } from './support/log-in';

// They change the same person.
test.describe.configure({ mode: 'serial' });

async function open(page: Page, path = '/account') {
	await page.goto(`/login?returnTo=${path}`);
	await logInWithCreasy(page, 'mali');
	await expect(page).toHaveURL(path);
}

test('changes the username and the name one at a time, and a new login keeps them', async ({
	page
}) => {
	await open(page);
	await expect(page.getByText('ยังไม่ได้ตั้ง')).toBeVisible();
	const dialog = page.getByRole('dialog');

	await page.getByRole('button', { name: 'แก้ไข ชื่อผู้ใช้' }).click();
	const username = dialog.getByRole('textbox', { name: 'ชื่อผู้ใช้' });
	const save = dialog.getByRole('button', { name: 'บันทึก' });
	await save.click();
	await expect(username).toHaveAttribute('aria-invalid', 'true');
	await username.fill('admin');
	await expect(dialog.getByText('ชื่อนี้สงวนไว้')).toBeVisible();
	await username.fill('sample.one');
	await expect(dialog.getByText('มีคนใช้ชื่อนี้แล้ว')).toBeVisible();
	await username.fill('Mali.Photo');
	await expect(dialog.getByText('ใช้ชื่อนี้ได้')).toBeVisible();
	await save.click();
	await expect(dialog).toBeHidden();
	await expect(page.getByText('@mali.photo')).toBeVisible();

	await page.getByRole('button', { name: 'แก้ไข ชื่อที่แสดง' }).click();
	const name = dialog.getByRole('textbox', { name: 'ชื่อที่แสดง' });
	await name.fill(' ');
	await save.click();
	await expect(dialog.getByText('ใส่ชื่อที่จะให้คนอื่นเห็น')).toBeVisible();
	await name.fill('มะลิ ลา');
	await name.press('Enter');
	await expect(dialog).toBeHidden();
	const menu = page.getByRole('banner').getByRole('button', { name: 'บัญชีของฉัน มะลิ ลา' });
	await expect(menu).toBeVisible();

	await menu.click();
	await page.getByRole('menuitem', { name: 'ออกจากระบบ' }).click();
	await expect(page).toHaveURL('/');
	await open(page);
	await expect(menu).toBeVisible();
	await expect(page.getByText('@mali.photo')).toBeVisible();
});

test('cuts and shows a new picture, and removes it again', async ({ page }) => {
	await open(page, '/account/profile');
	const shown = page.locator('main img');
	const input = page.locator('input[type=file]');

	// The page may still be starting, and then it does not notice the file.
	await expect(async () => {
		await input.setInputFiles('package.json');
		await expect(page.getByRole('alert')).toContainText('เปิดรูปนี้ไม่ได้', { timeout: 500 });
	}).toPass();

	// One of the drawings that `bun run preview` makes.
	await input.setInputFiles('samples/pictures/graduates-portrait-day/0.jpg');
	await page.getByRole('slider', { name: 'ซูม' }).press('ArrowRight');
	await page.getByRole('button', { name: 'ใช้รูปนี้' }).click();
	await expect(page.getByRole('dialog')).toBeHidden();
	await expect(shown).toHaveAttribute('src', /^\/files\/avatar\/[\w-]+\.jpg$/);
	const address = (await shown.getAttribute('src'))!;
	const response = await page.request.get(address);
	expect(response.headers()).toMatchObject({
		'content-type': 'image/jpeg',
		'cache-control': 'private, max-age=31536000, immutable'
	});
	expect(await shown.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBe(512);

	await page.getByRole('button', { name: 'ลบรูป' }).click();
	await expect(shown).toHaveCount(0);
	expect((await page.request.get(address)).status()).toBe(404);
});

test('phones start with the menu, and wider screens show the first section beside it', async ({
	page
}) => {
	await open(page);
	const profile = page.getByRole('heading', { name: 'โปรไฟล์', exact: true });
	const menu = page.getByRole('navigation', { name: 'บัญชีของฉัน' });
	await expect(menu).toBeVisible();
	await expect(profile).toBeVisible();

	await page.setViewportSize({ width: 360, height: 740 });
	await expect(profile).toBeHidden();
	await menu.getByRole('link', { name: 'วิธีเข้าสู่ระบบ' }).click();
	await expect(page).toHaveURL('/account/sign-in');
	await expect(menu).toBeHidden();
	await expect(page.getByText('mali@example.com')).toBeVisible();
	expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360);
	await page.getByRole('main').getByRole('link', { name: 'บัญชีของฉัน' }).click();
	await expect(menu).toBeVisible();

	expect((await page.goto('/account/nothing'))?.status()).toBe(404);
});
