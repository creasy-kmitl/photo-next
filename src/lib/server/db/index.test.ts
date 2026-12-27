import { afterAll, beforeAll, expect, test } from 'vitest';
import { openLocalD1 } from '../../../../scripts/local-d1';
import { createDb } from './index';
import { setupCheck } from './schema';

// `bun run dev` reaches D1 through Alchemy's proxy, which broke batch until we patched it.
// See patches/. These tests go through that same proxy.
let d1: Awaited<ReturnType<typeof openLocalD1>>;
beforeAll(async () => void (d1 = await openLocalD1()), 30_000);
afterAll(() => d1.close());

const row = (id: number) => ({ id, message: `row ${id}` });
const ids = async () => (await createDb(d1.DB).select().from(setupCheck)).map(({ id }) => id);

test('a batch applies every statement and returns every result', async () => {
	const db = createDb(d1.DB);
	const [, , rows] = await db.batch([
		db.insert(setupCheck).values(row(2)),
		db.insert(setupCheck).values(row(3)),
		db.select().from(setupCheck)
	]);

	expect(rows.map(({ id }) => id)).toEqual([1, 2, 3]);
	expect(await ids()).toEqual([1, 2, 3]);
});

test('a batch with one failing statement changes nothing', async () => {
	const before = await ids();
	const db = createDb(d1.DB);
	const batch = db.batch([
		db.insert(setupCheck).values(row(4)),
		db.delete(setupCheck),
		db.insert(setupCheck).values([row(5), row(5)])
	]);

	await expect(batch).rejects.toThrow();
	expect(await ids()).toEqual(before);
});
