import { createHash, randomBytes } from 'node:crypto';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { logInWithCreasy } from './support/log-in';

type Storage = { photos: number; used: number };

test('stores a large photo while it comes in, and deletes it with its album', async ({ page }) => {
	await page.goto('/login');
	await logInWithCreasy(page, 'boss');
	await expect(page.getByRole('button', { name: 'บอส' })).toBeVisible();
	const { request } = page;

	const made = await request.post('/api/v1/albums', {
		data: { name: 'Upload Test', storage: 'local' }
	});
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
	// The answer comes before the whole file is sent, which can cut the connection off.
	await expect(async () =>
		expect((await upload({ name: 'b.jpg', checksum })).status()).toBe(200)
	).toPass();
	expect((await upload({ name: 'c.jpg', checksum: '0'.repeat(64) })).status()).toBe(422);
	expect(await storage()).toMatchObject({ photos: photo.length, used: photo.length });

	const other = await request.post('/api/v1/albums', {
		data: { name: 'Upload Test', storage: 'local' }
	});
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

test('people choose where the photos of an album go, and connect it on the way', async ({
	page
}) => {
	await page.goto('/login');
	await logInWithCreasy(page, 'boss');
	await page.getByRole('button', { name: 'บอส' }).click();
	await page.getByRole('menuitem', { name: 'บัญชีของฉัน' }).click();
	await page.getByRole('link', { name: 'ที่เก็บรูป' }).click();
	const main = page.getByRole('main');

	await main.getByRole('button', { name: 'เชื่อมต่อ' }).click();
	await page.getByRole('link', { name: 'cancel' }).click();
	await expect(page.getByRole('alert')).toContainText('ยังไม่ได้เชื่อมต่อ');
	await main.getByRole('button', { name: 'เชื่อมต่อ' }).click();
	await page.getByRole('link', { name: 'mali' }).click();
	await expect(page.getByRole('alert')).toContainText('คนละบัญชี');

	await page.goto('/studio');
	await page.getByRole('button', { name: 'สร้าง' }).click();
	await expect(page).toHaveURL('/studio/albums/new');
	const creasyFile = page.getByRole('radio', { name: /Creasy File/ });
	const create = page.getByRole('button', { name: 'สร้างอัลบั้ม' });
	await expect(page.getByRole('radio', { name: /Nextcloud/ })).toBeDisabled();
	await expect(create).toBeDisabled();
	// Nothing to fill in or to upload to yet.
	await expect(page.getByRole('textbox')).toHaveCount(1);
	await expect(page.locator('input[type=file]')).toHaveCount(0);
	await creasyFile.click();
	await main.getByRole('button', { name: 'เชื่อมต่อ' }).click();
	await page.getByRole('link', { name: 'cancel' }).click();
	await expect(page.getByRole('alert')).toContainText('ยังไม่ได้เชื่อมต่อ');
	await main.getByRole('button', { name: 'เชื่อมต่อ' }).click();
	await page.getByRole('link', { name: 'boss' }).click();
	await expect(creasyFile).toBeChecked();
	await expect(main.getByText('boss@example.com')).toBeVisible();
	await expect(main.getByText('เหลือ 5 GB จาก 5 GB')).toBeVisible();
	await create.click();
	await expect(page.getByRole('heading', { level: 1 })).toHaveText('อัลบั้มใหม่');
	await expect(page).toHaveURL(/albums\/[\w-]{36}/);
	const id = page.url().split('/').at(-1)!;

	const { request } = page;
	const warmUp = page.waitForResponse(/warm-up$/);
	await dropFiles(main, [await photoFile(page, 1), await photoFile(page, 2)]);
	await expect(page.getByText('อัปโหลดแล้ว 2 รูป')).toBeVisible();
	expect((await warmUp).status()).toBe(204);
	const listed = await request.get(`/api/internal/albums/${id}/photos`);
	const { photos } = (await listed.json()) as { photos: { id: string }[] };
	// This browser made the blur, and the two photos have different colours.
	const shown = await request.get(`/api/v1/albums/${id}/photos`);
	const blurs = ((await shown.json()) as { photos: { blurUrl: string }[] }).photos.map(
		({ blurUrl }) => blurUrl
	);
	expect(blurs).toEqual([1, 2].map(() => expect.stringMatching(/^data:image\/bmp;base64,/)));
	expect(new Set(blurs).size).toBe(2);
	const original = await request.get(`/api/v1/photos/${photos[0].id}/download`);
	expect(original.status()).toBe(200);
	expect((await original.body()).subarray(0, 2).toString('hex')).toBe('ffd8');

	const disconnect = page.getByRole('button', { name: 'ยกเลิกการเชื่อมต่อ' });
	await page.goto('/account/storage');
	await expect(disconnect).toBeDisabled();
	await expect(main.getByText('มี 1 อัลบั้มเก็บรูปไว้ที่นี่')).toBeVisible();
	// The page in another tab can be older than the album.
	const refused = await request.post('/account/storage?/disconnect', {
		headers: { origin: new URL(page.url()).origin, accept: 'application/json' },
		form: {}
	});
	expect(await refused.json()).toMatchObject({ type: 'failure', status: 409 });

	await request.delete(`/api/internal/albums/${id}`, { data: { name: 'อัลบั้มใหม่' } });
	await expect
		.poll(async () => {
			await page.goto('/account/storage');
			return main.getByText('รูปจากเว็บนี้').textContent();
		})
		.toMatch(/รูปจากเว็บนี้ 0/);
	const places = main.getByRole('listitem');
	await expect(places.filter({ hasText: 'Creasy File' })).toContainText('เชื่อมต่อแล้ว');
	await expect(places.filter({ hasText: 'Nextcloud' })).toContainText('กำลังพัฒนา');

	await disconnect.click();
	const dialog = page.getByRole('alertdialog');
	await expect(dialog).toContainText('ไฟล์ใน Creasy File ไม่ถูกลบ');
	await dialog.getByRole('button', { name: 'ยกเลิกการเชื่อมต่อ' }).click();
	await expect(dialog).toBeHidden();
	await expect(disconnect).toHaveCount(0);
	await main.getByRole('button', { name: 'เชื่อมต่อ' }).click();
	await page.getByRole('link', { name: 'boss' }).click();
	await expect(places.filter({ hasText: 'Creasy File' })).toContainText('boss@example.com');
});

// Its storage was connected in the test before.
test('makes an album, fills it and arranges it', async ({ page }) => {
	test.setTimeout(60_000);
	await page.goto('/login');
	await logInWithCreasy(page, 'boss');
	await page.getByRole('button', { name: 'บอส' }).click();
	await page.getByRole('menuitem', { name: 'สตูดิโอ' }).click();

	await page.getByRole('button', { name: 'สร้าง' }).click();
	await page.getByRole('radio', { name: /Creasy File/ }).click();
	await page.getByRole('button', { name: 'สร้างอัลบั้ม' }).click();
	const details = page.getByRole('complementary', { name: 'รายละเอียด' });
	const name = details.getByLabel('ชื่ออัลบั้ม', { exact: true });
	await expect(name).toBeFocused();
	await name.fill('Bench Night');
	// A date is where the page once broke.
	await details.getByLabel('วันจัดงาน').click();
	await page.getByRole('button', { name: /15/ }).first().click();
	await expect(details.getByLabel('วันจัดงาน')).toContainText('15');
	// Nothing changes before it is saved.
	const save = page.getByRole('button', { name: 'บันทึกการเปลี่ยนแปลง' });
	const undo = page.getByRole('button', { name: 'ยกเลิกการเปลี่ยนแปลง' });
	const title = page.getByRole('heading', { level: 1 });
	await expect(title).toHaveText('อัลบั้มใหม่');
	await save.click();
	await expect(title).toHaveText('Bench Night');
	await expect(page.getByText('บันทึกแล้ว', { exact: true })).toBeVisible();
	await expect(save).toBeDisabled();
	await expect(details.getByLabel('ลิงก์', { exact: true })).toHaveValue('bench-night');
	const saved = async () => {
		const answer = await page.request.get('/api/internal/albums/bench-night');
		const { photos, sections } = (await answer.json()) as {
			photos: number;
			sections: { name: string; photos: number }[];
		};
		return [photos, ...sections.map(({ name, photos }) => `${name} ${photos}`)].join(', ');
	};

	const photos = page.locator('[data-photo]');
	const sections = page.getByRole('navigation', { name: 'ช่วงงาน' });
	const uploads = page.getByRole('region', { name: 'การอัปโหลด' });
	const files = [await photoFile(page, 1), await photoFile(page, 2)];
	await dropFiles(page.getByRole('main'), [...files, { name: 'notes.txt', content: 'aGVsbG8=' }]);
	await expect(uploads.getByRole('heading')).toHaveText('อัปโหลดแล้ว 2 รูป');
	await expect(uploads).toContainText('ข้ามไฟล์ที่ไม่ใช่รูป 1 ไฟล์');
	await expect(photos).toHaveCount(2);
	// It stays open, because one file was no photo.
	await expect(uploads.getByRole('listitem')).toHaveCount(3);

	await page.getByRole('button', { name: 'จัดการช่วงงาน' }).click();
	await page.getByRole('textbox', { name: 'ช่วงงานใหม่' }).fill('Concert');
	await page.keyboard.press('Enter');
	await expect(page.getByLabel('ชื่อช่วงงาน Concert')).toBeVisible();
	await page.keyboard.press('Escape');
	await expect(page.getByRole('dialog')).toBeHidden();
	const concert = sections.getByRole('link', { name: 'Concert' });

	// By name: they are sent side by side, so either can be the first to arrive.
	await photos.and(page.getByTitle('photo-1.jpg')).dragTo(concert);
	await expect(concert).toContainText('1');

	// One is in the album already, so only its section is new.
	await dropFiles(concert, [files[1], await photoFile(page, 3)]);
	await expect(uploads.getByRole('heading')).toHaveText('อัปโหลดแล้ว 1 รูป');
	await expect(uploads).toContainText('ข้ามรูปซ้ำ 1 รูป');
	// Nothing went wrong, so it folds by itself.
	await expect(uploads.getByRole('listitem')).toHaveCount(0);
	await expect(concert).toContainText('3');
	await expect(photos).toHaveCount(3);
	// New photos are there at once, the section is not.
	expect(await saved()).toBe('3');

	// Another order is no change to the album, and keeps the changes that are there.
	const ids = () => photos.evaluateAll((all) => all.map((one) => one.getAttribute('data-photo')));
	const newest = await ids();
	const sort = page.getByRole('button', { name: 'เรียงรูปตาม' });
	await sort.click();
	await page.getByRole('menuitemradio', { name: 'เก่าสุดก่อน' }).click();
	await expect.poll(ids).toEqual(newest.toReversed());
	await expect(concert).toContainText('3');
	await sort.click();
	await page.getByRole('menuitemradio', { name: 'ใหม่สุดก่อน' }).click();
	await expect.poll(ids).toEqual(newest);

	// It can be opened before it is saved, and stays open when it is.
	await concert.click();
	await expect(photos).toHaveCount(3);
	await save.click();
	await expect(page).toHaveURL(/section=concert/);
	await expect(photos).toHaveCount(3);
	expect(await saved()).toBe('3, Concert 3');
	await sections.getByRole('link', { name: 'ทั้งหมด' }).click();
	await expect(page).not.toHaveURL(/section/);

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
	// Asks first, and does nothing when people change their mind.
	const dialog = page.getByRole('alertdialog');
	await menu.getByRole('menuitem', { name: 'ลบ' }).click();
	await expect(dialog).toHaveAccessibleName('ลบ 1 รูปถาวร');
	await expect(dialog.locator('img')).toHaveJSProperty('complete', true);
	await dialog.getByRole('button', { name: 'ยกเลิก' }).click();
	await expect(dialog).toBeHidden();
	await expect(photos).toHaveCount(3);

	// Going back to what was saved brings it all back.
	await undo.click();
	await dialog.getByRole('button', { name: 'ยกเลิกการเปลี่ยนแปลง' }).click();
	await expect(photos).toHaveCount(3);
	await expect(sections.getByRole('link', { name: 'Encore' })).toBeHidden();
	await expect(concert).toContainText('3');
	await expect(save).toBeDisabled();

	// Deleting does not wait for saving, and leaves other changes as they are.
	await name.fill('Last Night');
	await photos.first().click();
	await page.keyboard.press('Delete');
	await dialog.getByRole('button', { name: 'ลบ', exact: true }).click();
	await expect(page.getByText('ลบแล้ว 1 รูป')).toBeVisible();
	await expect(dialog).toBeHidden();
	await expect(photos).toHaveCount(2);
	await expect(concert).toContainText('2');
	await expect(page.getByRole('checkbox', { checked: true })).toHaveCount(0);
	await expect(name).toHaveValue('Last Night');
	await expect(save).toBeEnabled();
	expect(await saved()).toBe('2, Concert 2');

	// Asks before the changes are lost, but not between sections.
	await concert.click();
	await expect(page).toHaveURL(/section=concert/);
	await expect(photos).toHaveCount(2);
	const view = details.getByRole('link', { name: 'ดูหน้าอัลบั้ม' });
	await view.click();
	await dialog.getByRole('button', { name: 'แก้ต่อ' }).click();
	await expect(photos).toHaveCount(2);
	const asked = page.waitForEvent('dialog');
	await page.close({ runBeforeUnload: true });
	const question = await asked;
	expect(question.type()).toBe('beforeunload');
	await question.dismiss();
	await expect(photos).toHaveCount(2);

	await view.click();
	await dialog.getByRole('button', { name: 'บันทึก', exact: true }).click();
	// Its address followed the new name.
	await expect(page).toHaveURL('/album/last-night');
	await expect(page.getByRole('heading', { level: 1 })).toHaveText('Last Night');

	await page.getByRole('link', { name: 'แก้ไขในสตูดิโอ' }).click();
	await details.getByRole('button', { name: 'ลบอัลบั้ม' }).click();
	const typing = page.getByRole('dialog');
	await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
	await typing.getByRole('button', { name: 'คัดลอกชื่อ' }).click();
	await expect(typing.getByRole('status')).toHaveText('คัดลอกแล้ว');
	await typing.getByRole('textbox').focus();
	await page.keyboard.press('ControlOrMeta+v');
	await expect(typing.getByRole('textbox')).toHaveValue('Last Night');
	await typing.getByRole('button', { name: 'ลบอัลบั้ม' }).click();
	await expect(page).toHaveURL('/studio/albums');
	await expect(page.getByRole('link', { name: /Last Night/ })).toBeHidden();
});

test('stays with the photos that people picked when another order loads', async ({ page }) => {
	await page.goto('/login');
	await logInWithCreasy(page, 'boss');
	await expect(page.getByRole('button', { name: 'บอส' })).toBeVisible();
	const data = { name: 'Race', storage: 'local' };
	const made = await page.request.post('/api/v1/albums', { data });
	const { id } = (await made.json()) as { id: string };
	await page.goto(`/studio/albums/${id}`);
	const photos = page.locator('[data-photo]');
	const files = await Promise.all([1, 2, 3].map((mark) => photoFile(page, mark)));
	await expect(async () => {
		await dropFiles(page.getByRole('main'), files);
		await expect(photos).toHaveCount(3, { timeout: 3000 });
	}).toPass();
	// The numbers follow a little later, with a request of their own.
	const sortButton = page.getByRole('button', { name: 'เรียงรูปตาม' });
	await expect(sortButton).toBeEnabled();
	const ids = () => photos.evaluateAll((all) => all.map((one) => one.getAttribute('data-photo')));
	const newestFirst = await ids();
	const oldestFirst = newestFirst.toReversed();

	/** Asks for another order on a slow connection. Returns the way to let it arrive. */
	const sort = async (order: string) => {
		let arrive!: () => void;
		const wait = new Promise<void>((done) => (arrive = done));
		await page.route(/__data\.json/, async (route) => {
			await wait;
			await route.continue();
		});
		await sortButton.click();
		const asked = page.waitForRequest(/__data\.json/);
		await page.getByRole('menuitemradio', { name: order }).click();
		await asked;
		await expect(page.getByRole('menu')).toHaveCount(0);
		return async (expected: (string | null)[]) => {
			arrive();
			await expect.poll(ids).toEqual(expected);
			await page.unroute(/__data\.json/);
		};
	};
	const item = (name: string) => page.getByRole('menuitem', { name });

	let arrive = await sort('เก่าสุดก่อน');
	await photos.first().click({ button: 'right' });
	await item('ช่วงงานใหม่').click();
	const naming = page.getByRole('dialog');
	await naming.getByRole('textbox').fill('Start');
	await arrive(oldestFirst);
	await naming.getByRole('button', { name: 'เพิ่ม' }).click();
	const start = page.getByRole('navigation', { name: 'ช่วงงาน' }).getByRole('link', {
		name: 'Start'
	});
	await start.click();
	await expect.poll(ids).toEqual([newestFirst[0]]);
	await page.getByRole('link', { name: 'ทั้งหมด' }).click();
	await expect.poll(ids).toEqual(oldestFirst);

	// The menu is about a photo that is somewhere else now, so it closes.
	arrive = await sort('ใหม่สุดก่อน');
	await photos.first().click({ button: 'right' });
	await expect(item('ลบ')).toBeVisible();
	await arrive(newestFirst);
	await expect(page.getByRole('menu')).toBeHidden();

	arrive = await sort('เก่าสุดก่อน');
	await photos.first().click({ button: 'right' });
	await item('ลบ').click();
	const dialog = page.getByRole('alertdialog');
	await expect(dialog).toBeVisible();
	await arrive(oldestFirst);
	await dialog.getByRole('button', { name: 'ลบ', exact: true }).click();
	await expect(dialog).toBeHidden();
	await expect.poll(ids).toEqual(oldestFirst.slice(0, 2));
	await page.request.delete(`/api/internal/albums/${id}`, { data: { name: 'Race' } });
});

test('people can change how wide the panels are, and it stays that way', async ({ page }) => {
	await page.goto('/login');
	await logInWithCreasy(page, 'boss');
	await expect(page.getByRole('button', { name: 'บอส' })).toBeVisible();
	const made = await page.request.post('/api/v1/albums', {
		data: { name: 'Panels', storage: 'local' }
	});
	const { id } = (await made.json()) as { id: string };
	await page.setViewportSize({ width: 1400, height: 800 });
	await page.goto(`/studio/albums/${id}`);

	const list = page.getByRole('navigation', { name: 'อัลบั้มทั้งหมด' });
	const details = page.getByRole('complementary', { name: 'รายละเอียด' });
	const widths = async () =>
		[(await list.boundingBox())!, (await details.boundingBox())!].map(({ width }) =>
			Math.round(width / 5)
		);
	expect(await widths()).toEqual([58, 70]);
	const drag = async (name: string, by: number) => {
		const { x, y, height } = (await page.getByRole('separator', { name }).boundingBox())!;
		await page.mouse.move(x, y + height / 3);
		await page.mouse.down();
		await page.mouse.move(x + by, y + height / 3, { steps: 5 });
		await page.mouse.up();
	};
	await drag('ปรับความกว้าง: อัลบั้มทั้งหมด', 100);
	await drag('ปรับความกว้าง: รายละเอียด', -60);
	expect(await widths()).toEqual([78, 82]);
	await page.reload();
	expect(await widths()).toEqual([78, 82]);
	// Never so narrow that it cannot be used.
	await drag('ปรับความกว้าง: อัลบั้มทั้งหมด', -900);
	expect(await widths()).toEqual([48, 82]);
	await page.request.delete(`/api/internal/albums/${id}`, { data: { name: 'Panels' } });
});
