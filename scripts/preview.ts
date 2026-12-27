// Serves the production build in workerd, the Cloudflare Workers runtime, with a throwaway
// local D1 and R2. Run `bun run build` first. Nothing here reaches Cloudflare.
import { randomBytes } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import * as NodeRuntime from '@effect/platform-node/NodeRuntime';
import * as NodeServices from '@effect/platform-node/NodeServices';
import { Credentials } from '@alchemy.run/cloudflare';
import { layerRuntime, Runtime } from '@alchemy.run/cloudflare-runtime/core';
import * as Assets from '@alchemy.run/cloudflare-runtime/core/bindings/assets/Assets';
import * as D1 from '@alchemy.run/cloudflare-runtime/core/bindings/d1/D1';
import * as R2 from '@alchemy.run/cloudflare-runtime/core/bindings/r2-bucket/R2Bucket';
import * as Text from '@alchemy.run/cloudflare-runtime/core/bindings/Text';
import * as WorkerProxy from '@alchemy.run/cloudflare-runtime/core/proxy/WorkerProxy';
import {
	readServerModulesFromDisk,
	sortServerModules
} from '@alchemy.run/frontend-frameworks/core';
import * as Effect from 'effect/Effect';
import * as FetchHttpClient from 'effect/http/FetchHttpClient';
import * as Layer from 'effect/Layer';
import { openLocalD1 } from './local-d1';

const port = 4173;
const storage = { directory: mkdtempSync(join(tmpdir(), 'photo-next-preview-')) };
const client = '.svelte-kit/cloudflare';
const defaults: Record<string, string> = {
	CREASY_DISCOVERY_URL: 'https://api.creasy.club/api/auth/.well-known/openid-configuration'
};

process.on('exit', () => rmSync(storage.directory, { recursive: true, force: true }));
await (await openLocalD1(storage)).close();

// Bun reads these from .env. The end-to-end tests set their own.
const loginSettings = [
	'GOOGLE_CLIENT_ID',
	'GOOGLE_CLIENT_SECRET',
	'CREASY_CLIENT_ID',
	'CREASY_CLIENT_SECRET',
	'CREASY_DISCOVERY_URL',
	'SUPER_ADMIN_EMAIL'
].map((name) => Text.local(name, process.env[name] ?? defaults[name] ?? ''));

const preview = Effect.gen(function* () {
	const runtime = yield* Runtime;
	const proxy = yield* (yield* WorkerProxy.WorkerProxy).serve({ port, strictPort: true });
	const modules = sortServerModules(
		yield* readServerModulesFromDisk({ directory: 'dist/server', prefix: 'server' }),
		'server/index.js'
	);
	const upstream = yield* runtime.start({
		name: 'photo-next',
		compatibilityDate: '2026-11-17',
		compatibilityFlags: [],
		bindings: [
			Assets.local('ASSETS'),
			D1.local({ binding: 'DB' }),
			R2.local({ binding: 'FILES' }),
			Text.local('NODE_ENV', 'production'),
			Text.local('BETTER_AUTH_URL', `http://localhost:${port}`),
			Text.local('BETTER_AUTH_SECRET', randomBytes(32).toString('base64url')),
			...loginSettings
		],
		modules: modules.map(({ name, content }) => ({
			name,
			type: 'ESModule' as const,
			content: content.toString()
		})),
		assets: { directory: client, headers: readFileSync(`${client}/_headers`, 'utf8') },
		logging: { verbose: true }
	});
	yield* proxy.set(upstream);
	console.log(`Preview: ${proxy.url.href}`);
	return yield* Effect.never;
});

const noCredentials = Layer.succeed(
	Credentials,
	Effect.die(
		new Error('The preview must stay local, but something asked for Cloudflare credentials.')
	)
);

NodeRuntime.runMain(
	Effect.scoped(preview).pipe(
		Effect.provide(
			layerRuntime({ api: { accountId: 'local' }, storage }).pipe(
				Layer.provideMerge(Layer.mergeAll(NodeServices.layer, FetchHttpClient.layer, noCredentials))
			)
		)
	)
);
