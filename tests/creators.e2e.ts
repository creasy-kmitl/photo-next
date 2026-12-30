import { expect, test, type Browser, type Page } from '@playwright/test';
import { logInWithCreasy } from './support/log-in';

// Each one goes on where the last one stopped.
test.describe.configure({ mode: 'serial' });

let boss: Page, mai: Page, ploy: Page;

async function logIn(browser: Browser, person: string) {
	const page = await (await browser.newContext()).newPage();
	await page.goto('/login');
	await logInWithCreasy(page, person);
	await expect(page).toHaveURL('/');
	return page;
}

test.beforeAll(async ({ browser }) => {
	boss = await logIn(browser, 'boss');
	mai = await logIn(browser, 'mai');
	ploy = await logIn(browser, 'ploy');
});
test.afterAll(async () => {
	for (const page of [boss, mai, ploy]) await page?.context().close();
});

const accountMenu = (page: Page) => page.getByRole('button', { name: 'บัญชีของฉัน' });
async function openRequest(page: Page) {
	await accountMenu(page).click();
	await page.getByRole('menuitem', { name: 'ขอใช้ระบบ' }).click();
	return page.getByRole('dialog');
}

test('someone of KMITL asks to make albums', async () => {
	await accountMenu(ploy).click();
	await expect(ploy.getByRole('menuitem', { name: 'บัญชีของฉัน' })).toBeVisible();
	await expect(ploy.getByRole('menuitem', { name: 'ขอใช้ระบบ' })).toHaveCount(0);
	await ploy.keyboard.press('Escape');
	expect((await mai.goto('/studio/albums'))?.status()).toBe(404);
	await mai.goto('/');

	const dialog = await openRequest(mai);
	const send = dialog.getByRole('button', { name: 'ส่งคำขอ' });
	await dialog.getByLabel('อยากได้ทั้งหมดกี่อัลบั้ม').fill('0');
	await send.click();
	await expect(dialog.getByText('บอกว่าเป็นทีมไหน')).toBeVisible();
	await expect(dialog.getByText('ใส่ตัวเลข 1 ถึง 100')).toBeVisible();
	await dialog.getByLabel('ชมรม คณะ หรือทีม').fill('ชมรมถ่ายภาพ');
	await dialog.getByLabel('จะใช้ลงรูปงานอะไร').fill('งานเปิดโลกชมรม');
	await dialog.getByLabel('อยากได้ทั้งหมดกี่อัลบั้ม').fill('3');
	await send.click();
	await expect(dialog.getByText('ส่งคำขอแล้ว รอแอดมินตอบ')).toBeVisible();
	await dialog.getByRole('button', { name: 'ปิด' }).click();
	await expect(dialog).toBeHidden();
});

test('an admin refuses, and approves the next request with fewer albums', async () => {
	await boss.goto('/studio/albums');
	await boss.getByRole('link', { name: 'ขอใช้ระบบ 1' }).click();
	const main = boss.getByRole('main');
	await expect(main.getByText('งานเปิดโลกชมรม')).toBeVisible();
	await main.getByRole('button', { name: 'ไม่อนุมัติ' }).click();
	const dialog = boss.getByRole('dialog');
	await dialog.getByRole('button', { name: 'ไม่อนุมัติ' }).click();
	await expect(dialog.getByText('ใส่เหตุผลก่อน')).toBeVisible();
	await dialog.getByRole('textbox').fill('บอกวันงานด้วย');
	await dialog.getByRole('button', { name: 'ไม่อนุมัติ' }).click();
	await expect(dialog).toBeHidden();
	await expect(boss.getByText('ไม่มีคำขอ')).toBeVisible();

	const again = await openRequest(mai);
	await expect(again.getByText('บอกวันงานด้วย')).toBeVisible();
	await again.getByLabel('จะใช้ลงรูปงานอะไร').fill('งานเปิดโลกชมรม 12 มกราคม');
	await again.getByRole('button', { name: 'ส่งคำขอ' }).click();
	await expect(again.getByText('ส่งคำขอแล้ว รอแอดมินตอบ')).toBeVisible();

	await boss.reload();
	await expect(async () => {
		await main.getByLabel('ให้กี่อัลบั้ม').fill('1');
		await main.getByRole('button', { name: 'อนุมัติ', exact: true }).click({ timeout: 1000 });
		await expect(boss.getByText('อนุมัติคำขอของ ไม้ แล้ว')).toBeVisible({ timeout: 1000 });
	}).toPass();
	await boss.getByRole('radio', { name: 'อนุมัติแล้ว' }).click();
	await expect(main.getByText('บอส ตอบเมื่อ')).toBeVisible();
});

let album: string;
test('a creator makes one album and invites someone', async () => {
	const made = await mai.request.post('/api/v1/albums', {
		data: { name: 'เปิดโลกชมรม', storage: 'local' }
	});
	album = ((await made.json()) as { id: string }).id;
	await mai.goto('/studio/albums/new');
	await expect(mai.getByText('สร้างครบจำนวนแล้ว')).toBeVisible();

	await mai.goto(`/studio/albums/${album}`);
	const dialog = mai.getByRole('dialog');
	await expect(async () => {
		await mai.getByRole('button', { name: 'เชิญ' }).click({ timeout: 1000 });
		await expect(dialog.getByText('เจ้าของ')).toBeVisible({ timeout: 1000 });
	}).toPass();
	const who = dialog.getByLabel('ชื่อผู้ใช้หรืออีเมล');
	await who.fill('nobody');
	await dialog.getByRole('button', { name: 'เพิ่ม' }).click();
	await expect(dialog.getByText('ไม่พบคนนี้')).toBeVisible();
	await who.fill('ploy@example.com');
	await dialog.getByRole('button', { name: 'เพิ่ม' }).click();
	await expect(dialog.getByRole('listitem')).toHaveCount(2);
	await expect(dialog.getByRole('listitem').last()).toContainText('พลอย');
});

test('someone who was invited helps with only that album, and leaves', async () => {
	await ploy.goto('/');
	await accountMenu(ploy).click();
	await ploy.getByRole('menuitem', { name: 'สตูดิโอ' }).click();
	const list = ploy.locator(`a[href^="/studio/albums/"]`);
	await expect(list).toHaveCount(1);
	await list.click();
	await expect(ploy.getByRole('heading', { name: 'เปิดโลกชมรม' }).first()).toBeVisible();
	await expect(ploy.getByRole('button', { name: 'เชิญ' })).toHaveCount(0);
	await expect(ploy.getByRole('button', { name: 'ลบอัลบั้ม' })).toHaveCount(0);
	await expect(ploy.getByRole('button', { name: 'ใครเห็นอัลบั้มนี้' })).toBeDisabled();

	const dialog = ploy.getByRole('alertdialog');
	await expect(async () => {
		await ploy.getByRole('button', { name: 'เลิกช่วยอัลบั้มนี้' }).click({ timeout: 1000 });
		await expect(dialog).toBeVisible({ timeout: 1000 });
	}).toPass();
	await dialog.getByRole('button', { name: 'เลิกช่วยอัลบั้มนี้' }).click();
	await expect(ploy).not.toHaveURL(new RegExp(album));
	expect((await ploy.goto(`/studio/albums/${album}`))?.status()).toBe(404);

	const gone = await mai.request.delete(`/api/internal/albums/${album}`, {
		data: { name: 'เปิดโลกชมรม' }
	});
	expect(gone.ok()).toBe(true);
});
