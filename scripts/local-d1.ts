import { globSync, readFileSync } from 'node:fs';
import { PlatformProxy } from '@alchemy.run/cloudflare-runtime/core';
import * as D1 from '@alchemy.run/cloudflare-runtime/core/bindings/d1/D1';
import type { D1Database } from '@cloudflare/workers-types';

/** Starts a local D1 with every migration applied, through the same proxy as `bun run dev`. */
export async function openLocalD1(persist?: { directory: string }) {
	const proxy = await PlatformProxy.getPlatformProxy<{ DB: D1Database }>({
		bindings: [D1.local({ binding: 'DB' })],
		...(persist && { persist })
	});
	for (const file of globSync('drizzle/*/migration.sql').sort()) {
		const statements = readFileSync(file, 'utf8').split('--> statement-breakpoint');
		await proxy.env.DB.batch(statements.map((statement) => proxy.env.DB.prepare(statement)));
	}
	return { DB: proxy.env.DB, close: () => proxy.dispose() };
}
