import { readFileSync, writeFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { logInWithCreasy } from './support/log-in';

/** One of our drawings in which the models see a face. */
const drawing = `data:image/svg+xml;base64,${readFileSync('src/lib/assets/crew.svg').toString('base64')}`;

/** A camera in front of the drawing, or of nothing. */
const putCamera = (page: Page, picture = drawing) =>
	page.addInitScript((picture) => {
		navigator.mediaDevices.getUserMedia = async () => {
			const canvas = Object.assign(document.createElement('canvas'), { width: 1067, height: 1200 });
			const context = canvas.getContext('2d')!;
			const image = new Image();
			image.src = picture;
			await image.decode();
			const draw = () => {
				context.fillStyle = 'lightblue';
				context.fillRect(0, 0, canvas.width, canvas.height);
				context.drawImage(image, 0, 0, canvas.width, canvas.height);
			};
			draw();
			setInterval(draw, 50);
			return canvas.captureStream(20);
		};
	}, picture);
const nothing = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"/>')}`;

const photoFile = async (page: Page, name: string, picture?: string) => {
	const content = await page.evaluate(async (picture) => {
		const canvas = Object.assign(document.createElement('canvas'), { width: 1867, height: 2100 });
		const context = canvas.getContext('2d')!;
		context.fillStyle = 'lightblue';
		context.fillRect(0, 0, canvas.width, canvas.height);
		if (picture) {
			const image = new Image();
			image.src = picture;
			await image.decode();
			context.drawImage(image, 0, 0, canvas.width, canvas.height);
		}
		return canvas.toDataURL('image/jpeg').split(',')[1];
	}, picture);
	const path = test.info().outputPath(name);
	writeFileSync(path, content, 'base64');
	return path;
};

async function search(page: Page, name: string) {
	const box = page.getByRole('dialog', { name });
	await box.getByRole('button', { name: 'เปิดกล้อง' }).click();
	await expect(box).toContainText('ติ๊กยินยอมก่อนเปิดกล้อง');
	await box.getByRole('checkbox', { name: 'ยินยอม' }).check();
	await box.getByRole('button', { name: 'เปิดกล้อง' }).click();
	await page.getByRole('button', { name: 'ถ่ายแล้วค้นหา' }).click();
	return box;
}

test('finds people by a selfie and in a photo, once an album is open for it', async ({ page }) => {
	test.setTimeout(60_000);
	await putCamera(page);
	await page.goto('/login?to=/studio/albums');
	await logInWithCreasy(page, 'boss');
	const { request } = page;
	const made = await request.post('/api/v1/albums', {
		data: { name: 'Faces Test', storage: 'local' }
	});
	const { id, slug } = (await made.json()) as { id: string; slug: string };
	await page.goto(`/studio/albums/${id}`);
	await expect(page.locator('#svelte-announcer')).toBeAttached();
	await page
		.locator('input[type=file][multiple]')
		.first()
		.setInputFiles([
			await photoFile(page, 'crew.jpg', drawing),
			await photoFile(page, 'nobody.jpg')
		]);
	await expect
		.poll(async () => {
			const answer = await request.get(`/api/v1/albums/${id}/photos`);
			return ((await answer.json()) as { total: number }).total;
		})
		.toBe(2);

	await test.step('prepares the photos in the studio', async () => {
		await request.patch(`/api/v1/albums/${id}`, { data: { visibility: 'unlist' } });
		await page.reload();
		await page.getByRole('switch', { name: 'ค้นหาด้วยใบหน้า' }).click();
		await page.getByRole('button', { name: 'บันทึก' }).click();
		await expect(page.getByText('พร้อมค้นหาแล้ว')).toBeVisible({ timeout: 30_000 });
		await expect(page.getByText('2 จาก 2')).toBeVisible();
	});

	const results = page.getByRole('link', { name: /^รูปที่ \d/ });
	await test.step('by a selfie in the album', async () => {
		await page.goto(`/album/${slug}`);
		await expect(results).toHaveCount(2);
		await page.getByRole('button', { name: 'หารูปของฉัน' }).click();
		await search(page, 'หารูปของฉัน');
		await expect(page.getByRole('dialog', { name: 'กำลังหาคุณ' })).toBeVisible();
		const mine = page.getByRole('button', { name: 'รูปของฉัน' });
		await expect(mine).toContainText('1 รูป', { timeout: 20_000 });
		await expect(mine).toHaveAttribute('aria-current', 'true');
		await expect(results).toHaveCount(1);
		await page.goBack();
		await expect(results).toHaveCount(2);
		await mine.click();
		await expect(results).toHaveCount(1);
	});

	await test.step('by a face in a photo', async () => {
		await results.first().click();
		const viewer = page.getByRole('dialog');
		await viewer.getByRole('button', { name: 'ค้นหาด้วยใบหน้า' }).click();
		await expect(viewer).toContainText('แตะหน้าคนที่อยากหา');
		await page.keyboard.press('Escape');
		await expect(viewer).not.toContainText('แตะหน้าคนที่อยากหา');
		await viewer.getByRole('button', { name: 'ค้นหาด้วยใบหน้า' }).click();
		await viewer.getByRole('button', { name: 'หาคนนี้ คนที่ 1' }).click();
		await expect(page.getByRole('button', { name: 'คนที่เลือก' })).toContainText('1 รูป');
		await expect(viewer).toHaveCount(0);
		await expect(results).toHaveCount(1);

		// Both buttons push the sections further right. Only their row may scroll there, not the page.
		const size = page.viewportSize()!;
		await page.setViewportSize({ width: 360, height: 760 });
		const favorites = page.getByRole('link', { name: 'ภาพที่ถูกใจ' });
		expect((await favorites.boundingBox())!.x).toBeGreaterThan(360);
		expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360);
		await page.setViewportSize(size);

		const picture = page.getByRole('button', { name: 'คนที่เลือก' }).locator('img');
		const first = await picture.getAttribute('src');
		await results.first().click();
		await viewer.getByRole('button', { name: 'ค้นหาด้วยใบหน้า' }).click();
		await viewer.getByRole('button', { name: 'หาคนนี้ คนที่ 2' }).click();
		await expect(viewer).toHaveCount(0);
		await expect(picture).not.toHaveAttribute('src', first!);
		await page.goBack();
		await expect(picture).toHaveAttribute('src', first!);
	});

	await test.step('forgets what it found when the page loads again', async () => {
		await results.first().click();
		await expect(page.getByRole('dialog')).toBeVisible();
		await page.goBack();
		await page.reload();
		await expect(page.getByRole('button', { name: 'หารูปของฉัน' })).toBeVisible();
		await page.goForward();
		await expect(page).toHaveURL(/photo=/);
		await expect(results).toHaveCount(2);
		await expect(page.getByRole('dialog')).toHaveCount(0);
	});

	await test.step('in all albums, from the home page', async () => {
		// The album is in no list, or it would turn up in the tests of the home page.
		await page.route('**/api/internal/face-search', async (route) => {
			const wanted = route.request().postDataJSON() as object | null;
			if (!wanted) return route.continue();
			const answer = await route.fetch({ postData: { ...wanted, album: slug } });
			await route.fulfill({ response: answer });
		});
		await page.goto('/');
		await page.getByRole('button', { name: 'ค้นหารูปด้วยใบหน้า' }).click();
		await expect(page.getByRole('dialog')).toContainText('ค้นได้เฉพาะอัลบั้มที่เปิด');
		await search(page, 'ค้นหารูปด้วยใบหน้า');
		await expect(page).toHaveURL('/my-photos', { timeout: 20_000 });
		await expect(page.getByText('1 รูป ใน 1 อัลบั้ม')).toBeVisible();
		await page.getByRole('button', { name: 'ดู 1 รูป' }).click();
		await expect(page).toHaveURL(`/album/${slug}`);
		await expect(results).toHaveCount(1);
	});

	await test.step('deletes what it kept when it is turned off', async () => {
		await request.patch(`/api/v1/albums/${id}`, { data: { faceSearch: false } });
		await page.goto(`/album/${slug}`);
		await expect(results).toHaveCount(2);
		await expect(page.getByRole('button', { name: 'หารูปของฉัน' })).toHaveCount(0);
		const answer = await request.post('/api/internal/face-search', {
			data: { album: slug, vector: btoa('a'.repeat(128)) }
		});
		expect(answer.status()).toBe(404);
	});
	await request.delete(`/api/internal/albums/${id}`, { data: { name: 'Faces Test' } });
});

test('asks people to log in first, and says when it sees no face or no camera', async ({
	page
}) => {
	test.setTimeout(45_000);
	await putCamera(page, nothing);
	await page.goto('/album/hack-night-2026');
	await expect(page.locator('#svelte-announcer')).toBeAttached();
	await page.getByRole('button', { name: 'หารูปของฉัน' }).click();
	const login = page.getByRole('dialog', { name: 'ค้นหาด้วยใบหน้าต้องเข้าสู่ระบบก่อน' });
	await login.getByRole('link', { name: 'เข้าสู่ระบบ' }).click();
	await logInWithCreasy(page, 'boss');
	await expect(page).toHaveURL('/album/hack-night-2026');

	await page.getByRole('button', { name: 'หารูปของฉัน' }).click();
	const box = await search(page, 'หารูปของฉัน');
	await expect(box.getByRole('alert')).toContainText('มองไม่เห็นหน้า', { timeout: 20_000 });
	await page.evaluate(() => {
		navigator.mediaDevices.getUserMedia = () => Promise.reject(new Error('Not allowed'));
	});
	await page.keyboard.press('Escape');
	await page.getByRole('button', { name: 'หารูปของฉัน' }).click();
	await box.getByRole('checkbox', { name: 'ยินยอม' }).check();
	await box.getByRole('button', { name: 'เปิดกล้อง' }).click();
	await expect(box.getByRole('alert')).toContainText('เปิดกล้องไม่ได้');
});
