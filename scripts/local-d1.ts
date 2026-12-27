import { globSync, readFileSync } from 'node:fs';
import { PlatformProxy } from '@alchemy.run/cloudflare-runtime/core';
import * as D1 from '@alchemy.run/cloudflare-runtime/core/bindings/d1/D1';
import type { D1Database } from '@cloudflare/workers-types';

type Persist = { directory: string };

/** Connects to a local D1 through the same proxy as `bun run dev`. */
export async function connectLocalD1({ id, persist }: { id?: string; persist?: Persist } = {}) {
	const proxy = await PlatformProxy.getPlatformProxy<{ DB: D1Database }>({
		bindings: [D1.local({ binding: 'DB', ...(id && { id }) })],
		...(persist && { persist })
	});
	return { DB: proxy.env.DB, close: () => proxy.dispose() };
}

/** Starts a new local D1 with every migration applied. */
export async function openLocalD1(persist?: Persist) {
	const d1 = await connectLocalD1({ persist });
	for (const file of globSync('drizzle/*/migration.sql').sort()) {
		const statements = readFileSync(file, 'utf8').split('--> statement-breakpoint');
		await d1.DB.batch(statements.map((statement) => d1.DB.prepare(statement)));
	}
	return d1;
}
