import { createHash, randomBytes } from 'node:crypto';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { logInWithCreasy } from './support/log-in';

type Storage = { photos: number; used: number };

test('stores a large photo while it comes in, and deletes it with its album', async ({ page }) => {
	await page.goto('/login');
	await logInWithCreasy(page, 'boss');
	await expect(page.getByRole('button', { name: 'บอส' })).toBeVisible();
	const { request } = page;

	const made = await request.post('/api/v1/albums', { data: { name: 'Upload Test' } });
	expect(made.status()).toBe(201);
	const { id, slug } = (await made.json()) as { id: string; slug: string };
	expect(slug).toBe('upload-test');
	const storage = async (album = id) =>
		(await (await request.get(`/api/internal/albums/${album}/storage`)).json()) as Storage;

	const photo = randomBytes(20 * 1024 ** 2);
	const checksum = createHash('sha256').update(photo).digest('hex');
	const upload = (query: Record<string, string>) =>
		request.post(`/api/v1/albums/${id}/photos?${new URLSearchParams(query)}`, {
			data: photo,
			headers: { 'content-type': 'image/jpeg' }
		});

	expect((await upload({ name: 'a.jpg', checksum })).status()).toBe(201);
	expect(await storage()).toMatchObject({ photos: photo.length, used: photo.length });
	expect((await upload({ name: 'b.jpg', checksum })).status()).toBe(200);
	expect((await upload({ name: 'c.jpg', checksum: '0'.repeat(64) })).status()).toBe(422);
	expect(await storage()).toMatchObject({ photos: photo.length, used: photo.length });

	const other = await request.post('/api/v1/albums', { data: { name: 'Upload Test' } });
	const { id: otherId } = (await other.json()) as { id: string };
	const gone = await request.delete(`/api/internal/albums/${id}`, {
		data: { name: 'Upload Test' }
	});
	expect(await gone.json()).toEqual({ deleted: 1 });
	await expect.poll(() => storage(otherId)).toMatchObject({ photos: 0, used: 0 });
});

type File64 = { name: string; content: string };

/** A real JPEG. Every `mark` makes another photo. */
const photoFile = (page: Page, mark: number): Promise<File64> =>
	page.evaluate((mark) => {
		const canvas = Object.assign(document.createElement('canvas'), { width: 1200, height: 800 });
		const context = canvas.getContext('2d')!;
		context.fillStyle = `hsl(${mark * 60} 80% 50%)`;
		context.fillRect(0, 0, 1200, 800);
		const content = canvas.toDataURL('image/jpeg').split(',')[1];
		return { name: `photo-${mark}.jpg`, content };
	}, mark);

/** Drags files from outside the page and drops them. */
async function dropFiles(place: Locator, files: File64[]) {
	const dataTransfer = await place.page().evaluateHandle((files) => {
		const data = new DataTransfer();
		for (const { name, content } of files) {
			const bytes = Uint8Array.from(atob(content), (letter) => letter.charCodeAt(0));
			data.items.add(new File([bytes], name));
		}
		return data;
	}, files);
	await place.dispatchEvent('dragover', { dataTransfer });
	await place.dispatchEvent('drop', { dataTransfer });
}

/** While photos are chosen, the sections only show once something is dragged. */
async function dragPhoto(photo: Locator, section: Locator) {
	const { mouse } = photo.page();
	await photo.hover();
	await mouse.down();
	const { x, y } = (await photo.boundingBox())!;
	await mouse.move(x + 5, y + 5, { steps: 4 });
	await section.hover();
	await section.hover();
	await mouse.up();
}

test('asks visitors to log in, and hides the studio from everyone below staff', async ({
	page
}) => {
	await page.goto('/studio');
	await expect(page).toHaveURL('/studio/albums');
	await page.getByRole('main').getByRole('link', { name: 'เข้าสู่ระบบ' }).click();
	await logInWithCreasy(page, 'ploy');
	await expect(page.getByRole('heading', { name: 'ไม่พบหน้านี้' })).toBeVisible();
	await page.getByRole('button', { name: 'พลอย' }).click();
	await expect(page.getByRole('menuitem', { name: 'บัญชีของฉัน' })).toBeVisible();
	await expect(page.getByRole('menuitem', { name: 'สตูดิโอ' })).toBeHidden();
});

test('makes an album, fills it and arranges it', async ({ page }) => {
	test.setTimeout(60_000);
	await page.goto('/login');
	await logInWithCreasy(page, 'boss');
	await page.getByRole('button', { name: 'บอส' }).click();
	await page.getByRole('menuitem', { name: 'สตูดิโอ' }).click();

	await page.getByRole('button', { name: 'สร้าง' }).click();
	const details = page.getByRole('complementary', { name: 'รายละเอียด' });
	const name = details.getByLabel('ชื่ออัลบั้ม', { exact: true });
	await expect(name).toBeFocused();
	await name.fill('Bench Night');
	await expect(page.getByRole('heading', { name: 'Bench Night', level: 1 })).toBeVisible();
	await expect(details.getByLabel('ลิงก์', { exact: true })).toHaveValue('bench-night');

	// A date is where the page once broke.
	await details.getByLabel('วันจัดงาน').click();
	await page.getByRole('button', { name: /15/ }).first().click();
	await expect(details.getByLabel('วันจัดงาน')).toContainText('15');
	await expect(details.getByText('บันทึกแล้ว')).toBeVisible();

	const photos = page.locator('[data-photo]');
	const sections = page.getByRole('navigation', { name: 'ช่วงงาน' });
	const uploads = page.getByRole('region', { name: 'การอัปโหลด' });
	const files = [await photoFile(page, 1), await photoFile(page, 2)];
	await dropFiles(page.getByRole('main'), [...files, { name: 'notes.txt', content: 'aGVsbG8=' }]);
	await expect(uploads.getByRole('heading')).toHaveText('อัปโหลดแล้ว 2 รูป');
	await expect(uploads).toContainText('ข้ามไฟล์ที่ไม่ใช่รูป 1 ไฟล์');
	await expect(photos).toHaveCount(2);

	await page.getByRole('button', { name: 'จัดการช่วงงาน' }).click();
	await page.getByRole('textbox', { name: 'ช่วงงานใหม่' }).fill('Concert');
	await page.keyboard.press('Enter');
	await expect(page.getByLabel('ชื่อช่วงงาน Concert')).toBeVisible();
	await page.keyboard.press('Escape');
	await expect(page.getByRole('dialog')).toBeHidden();
	const concert = sections.getByRole('link', { name: 'Concert' });

	await photos.first().dragTo(concert);
	await expect(concert).toContainText('1');

	// One is in the album already, so only its section is new.
	await dropFiles(concert, [files[1], await photoFile(page, 3)]);
	await expect(uploads.getByRole('heading')).toHaveText('อัปโหลดแล้ว 1 รูป');
	await expect(uploads).toContainText('ข้ามรูปซ้ำ 1 รูป');
	await expect(concert).toContainText('3');
	await expect(photos).toHaveCount(3);

	await photos.first().click();
	await page.keyboard.press('ControlOrMeta+a');
	await page.getByRole('button', { name: 'จัดรูป' }).click();
	await page.getByRole('menuitemcheckbox', { name: 'Concert', checked: true }).click();
	// Nothing is chosen any more, so the sections are back.
	await expect(concert).toContainText('0');
	await expect(page.getByRole('menu')).toBeHidden();
	await expect(page.getByRole('checkbox', { checked: true })).toHaveCount(0);

	// The chosen photos go into a section that is made for them.
	await photos.first().click();
	await photos.nth(1).click();
	await page.getByRole('button', { name: 'จัดรูป' }).click();
	await page.getByRole('menuitem', { name: 'ช่วงงานใหม่' }).click();
	await page.getByRole('textbox', { name: 'ชื่อช่วงงาน' }).fill('Backstage');
	await page.keyboard.press('Enter');
	await expect(sections.getByRole('link', { name: 'Backstage' })).toContainText('2');

	// Dragging chosen photos ends the choice too. One that was not chosen leaves it alone.
	await photos.first().click();
	await photos.nth(1).click();
	await dragPhoto(photos.nth(2), concert);
	await expect(page.getByRole('button', { name: 'กำลังเลือก 2' })).toBeVisible();
	await dragPhoto(photos.first(), concert);
	await expect(concert).toContainText('3');

	// A right click on a chosen photo is about all of them.
	const menu = page.getByRole('menu');
	await photos.first().click();
	await photos.nth(1).click();
	await photos.nth(1).click({ button: 'right' });
	await expect(menu).toContainText('2 รูป');
	await expect(menu.getByRole('menuitem', { name: 'ใช้เป็นภาพปก' })).toBeDisabled();
	await menu.getByRole('menuitemcheckbox', { name: 'Concert', checked: true }).click();
	await expect(concert).toContainText('1');
	await expect(page.getByRole('checkbox', { checked: true })).toHaveCount(0);

	// On any other photo it is about that one, and the chosen ones stay.
	await photos.first().click();
	await photos.nth(2).click({ button: 'right' });
	await expect(menu).toContainText('1 รูป');
	await menu.getByRole('menuitem', { name: 'ช่วงงานใหม่' }).click();
	await page.getByRole('textbox', { name: 'ชื่อช่วงงาน' }).fill('Encore');
	await page.keyboard.press('Enter');
	await expect(page.getByRole('button', { name: 'กำลังเลือก 1' })).toBeVisible();
	await photos.first().click({ button: 'right' });
	await menu.getByRole('menuitem', { name: 'เลิกเลือกรูป' }).click();
	await expect(sections.getByRole('link', { name: 'Encore' })).toContainText('1');

	// It works without choosing first. Leaving it goes back to the photo.
	await photos.first().click({ button: 'right' });
	await page.keyboard.press('Escape');
	await expect(menu).toBeHidden();
	await expect(photos.first().getByRole('checkbox')).toBeFocused();
	await photos.first().click({ button: 'right' });
	await menu.getByRole('menuitem', { name: 'ลบ' }).click();
	await expect(page.getByRole('alertdialog')).toContainText('ลบ 1 รูปถาวร');
	await page.getByRole('button', { name: 'ลบรูป' }).click();
	await expect(photos).toHaveCount(2);

	await photos.first().click();
	await page.keyboard.press('Delete');
	await page.getByRole('button', { name: 'ลบรูป' }).click();
	await expect(photos).toHaveCount(1);

	await page.goto('/album/bench-night');
	await page.getByRole('link', { name: 'แก้ไขในสตูดิโอ' }).click();
	await details.getByRole('button', { name: 'ลบอัลบั้ม' }).click();
	const dialog = page.getByRole('dialog');
	await dialog.getByRole('textbox').fill('Bench Night');
	await dialog.getByRole('button', { name: 'ลบอัลบั้ม' }).click();
	await expect(page).toHaveURL('/studio/albums');
	await expect(page.getByRole('link', { name: /Bench Night/ })).toBeHidden();
});
