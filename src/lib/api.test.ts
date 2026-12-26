import { expect, test } from 'vitest';
import { createApi } from './api';

test('leaves dates as the texts that the API sends', async () => {
	const album = { name: '2026-12-31', date: '2026-12-26' };
	const answer = () => Promise.resolve(Response.json(album));
	const { data } = await createApi('http://localhost', answer).v1.albums({ album: 'any' }).get();
	expect(data).toEqual(album);
});
