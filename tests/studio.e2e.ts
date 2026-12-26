import { createHash, randomBytes } from 'node:crypto';
import { expect, test } from '@playwright/test';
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
