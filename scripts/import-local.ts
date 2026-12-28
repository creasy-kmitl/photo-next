// Puts the rows and pictures that `import-creasy-photo.ts` made in the database and files of
// `bun run dev` on this computer. Start that once before, and stop it while this runs.
import { globSync, readFileSync } from 'node:fs';
import { PlatformProxy } from '@alchemy.run/cloudflare-runtime/core';
import * as D1 from '@alchemy.run/cloudflare-runtime/core/bindings/d1/D1';
import * as R2 from '@alchemy.run/cloudflare-runtime/core/bindings/r2-bucket/R2Bucket';
import type { D1Database, R2Bucket } from '@cloudflare/workers-types';

type Statement = { table: string; rows: number; sql: string; params: string[] };
type File = { key: string; path: string; type: string; atCreasyFile: boolean };

function stateOf(name: string) {
	const [path] = globSync(`.alchemy/state/photo-next/dev_*/${name}.json`);
	const state = JSON.parse(readFileSync(path, 'utf8')) as {
		providerMode: string;
		attr: Record<string, string>;
	};
	if (state.providerMode !== 'local') throw new Error(`${name} is not on this computer`);
	return state.attr;
}

export async function importLocally(statements: Statement[], files: File[]) {
	const { env, dispose } = await PlatformProxy.getPlatformProxy<{
		DB: D1Database;
		FILES: R2Bucket;
	}>({
		bindings: [
			D1.local({ binding: 'DB', id: stateOf('Database').databaseId }),
			R2.local({ binding: 'FILES', id: stateOf('Files').bucketName })
		],
		persist: { directory: '.alchemy/local' }
	});
	try {
		// Pictures first, so that no row ever points at one that is missing.
		const waiting = files.filter(({ atCreasyFile }) => !atCreasyFile);
		const put = async () => {
			for (let file = waiting.pop(); file; file = waiting.pop())
				if (!(await env.FILES.head(file.key)))
					await env.FILES.put(file.key, readFileSync(file.path), {
						httpMetadata: { contentType: file.type }
					});
		};
		await Promise.all(Array.from({ length: 8 }, put));
		await env.DB.batch(statements.map(({ sql, params }) => env.DB.prepare(sql).bind(...params)));
	} finally {
		await dispose();
	}
}
