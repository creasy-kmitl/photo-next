import { expect, test, type Browser, type Page } from '@playwright/test';
import { logInWithCreasy } from './support/log-in';

// Each one goes on with the people as the last one left them.
test.describe.configure({ mode: 'serial' });

let boss: Page, nid: Page, fah: Page;

async function logIn(browser: Browser, person: string, returnTo = '/account') {
	const page = await (await browser.newContext()).newPage();
	await page.goto(`/login?returnTo=${returnTo}`);
	await logInWithCreasy(page, person);
	await expect(page).toHaveURL(returnTo);
	return page;
}

test.beforeAll(async ({ browser }) => {
	boss = await logIn(browser, 'boss');
	nid = await logIn(browser, 'nid');
	fah = await logIn(browser, 'fah');
});
test.afterAll(async () => {
	for (const page of [boss, nid, fah]) await page?.context().close();
});

/** Finds someone in the list of members and opens them. */
async function openPerson(page: Page, name: string) {
	await page.goto('/studio/members');
	const search = page.getByRole('textbox', { name: 'ชื่อ ชื่อผู้ใช้ หรืออีเมล' });
	// The page may still be starting, and then it does not notice the typing.
	await expect(async () => {
		await search.fill('');
		await search.fill(name);
		await expect(page).toHaveURL(/q=/, { timeout: 1000 });
	}).toPass();
	await page.getByRole('navigation', { name: 'สมาชิก' }).getByRole('link', { name }).click();
	await expect(page.getByRole('heading', { level: 1, name })).toBeVisible();
}

test('a super admin makes someone an admin', async () => {
	expect((await nid.goto('/studio/members'))?.status()).toBe(404);

	await boss.goto('/studio/albums');
	await boss
		.getByRole('navigation', { name: 'สตูดิโอ' })
		.getByRole('link', { name: 'สมาชิก' })
		.click();
	await expect(boss).toHaveURL('/studio/members');
	await openPerson(boss, 'นิด');
	await boss.getByLabel('Role ของ นิด').click();
	await boss.getByRole('option', { name: 'แอดมิน' }).click();
	const dialog = boss.getByRole('dialog');
	await dialog.getByRole('button', { name: 'เปลี่ยน role' }).click();
	await expect(dialog).toBeHidden();
	await expect(boss.getByText('นิด เป็นแอดมินแล้ว')).toBeVisible();
	await expect(boss.getByText('ผู้ใช้ทั่วไป → แอดมิน')).toBeVisible();

	expect((await nid.goto('/studio/members'))?.status()).toBe(200);
	await openPerson(nid, 'บอส');
	await expect(nid.getByLabel('Role ของ บอส')).toHaveCount(0);
	await expect(nid.getByRole('button', { name: 'ระงับบัญชี' })).toHaveCount(0);
});

test('the panels of an album fit beside the menu', async () => {
	await boss.setViewportSize({ width: 1024, height: 768 });
	await boss.goto('/studio/albums');
	await boss.locator('a[href^="/studio/albums/"]').first().click();
	const widths = () =>
		boss
			.locator('[data-pane]')
			.evaluateAll((panes) => panes.map((pane) => Math.round(pane.clientWidth)));
	await expect.poll(async () => (await widths()).length).toBe(4);
	await expect.poll(async () => (await widths())[0]).toBeLessThan(260);
	await expect.poll(async () => (await widths())[3]).toBeGreaterThan(290);
	await boss.setViewportSize({ width: 1280, height: 720 });
});

test('an admin suspends someone, who appeals', async () => {
	await openPerson(nid, 'ฟ้า');
	await nid.getByRole('button', { name: 'ระงับบัญชี' }).click();
	const dialog = nid.getByRole('dialog');
	const confirm = dialog.getByRole('button', { name: 'ระงับบัญชี' });
	await confirm.click();
	await expect(dialog.getByText('ใส่เหตุผลก่อน')).toBeVisible();
	await dialog.getByRole('textbox').fill('ใช้ชื่อของคนอื่น');
	await confirm.click();
	await expect(dialog).toBeHidden();

	await fah.goto('/');
	await expect(fah).toHaveURL('/account');
	await expect(fah.getByText('ใช้ชื่อของคนอื่น')).toBeVisible();
	await expect(fah.getByRole('button', { name: 'แก้ไข ชื่อที่แสดง' })).toHaveCount(0);
	const send = fah.getByRole('button', { name: 'ส่งคำร้อง' });
	await send.click();
	await expect(fah.getByText('เขียนคำร้องก่อน')).toBeVisible();
	await fah.getByRole('textbox').fill('เป็นชื่อจริงของฉัน');
	await send.click();
	await expect(fah.getByText('รอแอดมินตรวจ')).toBeVisible();

	await nid.goto('/studio/history');
	await nid.getByRole('link', { name: 'คำร้อง 1' }).click();
	await nid.getByRole('navigation', { name: 'คำร้อง' }).getByRole('link', { name: 'ฟ้า' }).click();
	await expect(nid.getByText('เป็นชื่อจริงของฉัน')).toBeVisible();
	await nid.getByRole('button', { name: 'ไม่รับคำร้อง' }).click();
	await dialog.getByRole('textbox').fill('ยังไม่มีหลักฐาน');
	await dialog.getByRole('button', { name: 'ไม่รับคำร้อง' }).click();
	await expect(dialog).toBeHidden();
	await expect(nid.getByText('ไม่มีคำร้องรอตรวจ')).toBeVisible();

	await fah.reload();
	await expect(fah.getByText('ยังไม่มีหลักฐาน')).toBeVisible();
	await expect(fah.getByText('ยื่นใหม่ได้')).toBeVisible();
	await expect(send).toHaveCount(0);

	await nid.getByRole('button', { name: 'เลิกระงับ' }).click();
	await dialog.getByRole('button', { name: 'เลิกระงับ' }).click();
	await expect(dialog).toBeHidden();
	await fah.goto('/');
	await expect(fah).toHaveURL('/');
});

test('logs out another device', async ({ browser }) => {
	const other = await logIn(browser, 'fah');
	await fah.goto('/account/sign-in');
	const devices = fah.getByRole('region', { name: 'อุปกรณ์ที่เข้าสู่ระบบอยู่' });
	await expect(devices.getByRole('listitem')).toHaveCount(2);
	await expect(devices.getByText('เครื่องนี้')).toHaveCount(1);
	// Although the other one logged in later.
	await expect(devices.getByRole('listitem').first()).toContainText('เครื่องนี้');
	await expect(fah.getByRole('button', { name: 'เลิกเชื่อม Creasy' })).toBeDisabled();

	const ask = fah.getByRole('alertdialog');
	await expect(async () => {
		await devices.getByRole('button', { name: 'ออก' }).click({ timeout: 1000 });
		await expect(ask).toBeVisible({ timeout: 1000 });
	}).toPass();
	await ask.getByRole('button', { name: 'ยกเลิก' }).click();
	await expect(ask).toHaveCount(0);
	await expect(devices.getByRole('listitem')).toHaveCount(2);
	await devices.getByRole('button', { name: 'ออก' }).click();
	await ask.getByRole('button', { name: 'ออก', exact: true }).click();
	await expect(ask).toHaveCount(0);
	await expect(devices.getByRole('listitem')).toHaveCount(1);
	await other.goto('/account');
	await expect(other).toHaveURL(/\/login/);
	await other.context().close();
});

test('someone deletes their own account', async () => {
	await fah.goto('/account/delete');
	await fah.getByRole('button', { name: 'ลบบัญชี' }).click();
	const dialog = fah.getByRole('dialog');
	const confirm = dialog.getByRole('button', { name: 'ลบบัญชี' });
	await confirm.click();
	await expect(dialog.getByText('ยังไม่ตรงกัน')).toBeVisible();
	await dialog.getByRole('textbox').fill('ฟ้า');
	await confirm.click();
	await expect(dialog.getByRole('heading', { name: 'ลบบัญชีแล้ว' })).toBeVisible();
	await dialog.getByRole('button', { name: 'กลับหน้าแรก' }).click();
	await expect(fah).toHaveURL('/');
	await expect(fah.getByRole('banner').getByRole('link', { name: 'เข้าสู่ระบบ' })).toBeVisible();

	await nid.goto('/studio/history');
	await expect(nid.getByRole('main').getByText('บัญชีที่ลบแล้ว').first()).toBeVisible();
	await boss.goto('/account/delete');
	await expect(boss.getByText('ซูเปอร์แอดมินลบบัญชีเองไม่ได้')).toBeVisible();
});

test('adds, renames and deletes a tag', async () => {
	await nid.goto('/studio/labels');
	const tags = nid.getByRole('region', { name: 'แท็ก' });
	const dialog = nid.getByRole('dialog');
	const name = dialog.getByRole('textbox', { name: 'ชื่อ', exact: true });
	const save = dialog.getByRole('button', { name: 'บันทึก' });

	// The page may still be starting, and then it does not notice the press.
	await expect(async () => {
		await tags.getByRole('button', { name: 'เพิ่ม' }).click({ timeout: 1000 });
		await expect(save).toBeVisible({ timeout: 1000 });
	}).toPass();
	await save.click();
	await expect(dialog.getByText('ใส่ชื่อก่อน')).toBeVisible();
	await name.fill('กลางคืน');
	await save.click();
	await expect(dialog.getByText('มีชื่อนี้แล้ว')).toBeVisible();
	await name.fill('ฝนตก');
	await save.click();
	await expect(dialog).toBeHidden();

	await tags.getByRole('button', { name: 'แก้ไข ฝนตก' }).click();
	await name.fill('วันฝนตก');
	await save.click();
	await expect(dialog).toBeHidden();
	await tags.getByRole('button', { name: 'แก้ไข วันฝนตก' }).click();
	await dialog.getByRole('button', { name: 'ลบแท็ก' }).click();
	await dialog.getByRole('button', { name: 'ลบ', exact: true }).click();
	await expect(dialog).toBeHidden();
	await expect(tags.getByText('วันฝนตก')).toHaveCount(0);
});
