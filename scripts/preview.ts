// Serves the production build in workerd, the Cloudflare Workers runtime, with a throwaway
// local D1 and R2. Run `bun run build` first. Nothing here reaches Cloudflare.
// It has the sample albums, unless started with --empty.
import { randomBytes } from 'node:crypto';
import { cpSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import * as NodeRuntime from '@effect/platform-node/NodeRuntime';
import * as NodeServices from '@effect/platform-node/NodeServices';
import { Credentials } from '@alchemy.run/cloudflare';
import { layerRuntime, Runtime } from '@alchemy.run/cloudflare-runtime/core';
import * as Assets from '@alchemy.run/cloudflare-runtime/core/bindings/assets/Assets';
import * as D1 from '@alchemy.run/cloudflare-runtime/core/bindings/d1/D1';
import * as Images from '@alchemy.run/cloudflare-runtime/core/bindings/images/Images';
import * as SendEmail from '@alchemy.run/cloudflare-runtime/core/bindings/send-email/SendEmail';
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
import { addSamples } from '../samples/albums';
import { createDb } from '../src/lib/server/db';
import { emailSender } from '../src/lib/server/email/sender';
import { openLocalD1 } from './local-d1';

const port = 4173;
const storage = { directory: mkdtempSync(join(tmpdir(), 'photo-next-preview-')) };
const client = '.svelte-kit/cloudflare';
const defaults: Record<string, string> = {
	CREASY_DISCOVERY_URL: 'https://api.creasy.club/api/auth/.well-known/openid-configuration',
	CREASY_FILE_URL: 'https://file-api.creasy.club'
};

process.on('exit', () => rmSync(storage.directory, { recursive: true, force: true }));
const d1 = await openLocalD1(storage);
if (!process.argv.includes('--empty')) await addSamples(createDb(d1.DB));
await d1.close();

// The build itself must not hold the sample pictures, so they go into a copy.
const assets = join(storage.directory, 'site');
cpSync(client, assets, { recursive: true });
for (const folder of ['photos', 'avatars', 'logos', 'pictures']) {
	cpSync(join('samples', folder), join(assets, 'samples', folder), { recursive: true });
}

// Bun reads these from .env. The end-to-end tests set their own.
const settings = [
	'GOOGLE_CLIENT_ID',
	'GOOGLE_CLIENT_SECRET',
	'CREASY_CLIENT_ID',
	'CREASY_CLIENT_SECRET',
	'CREASY_DISCOVERY_URL',
	'CREASY_FILE_URL',
	'SUPER_ADMIN_EMAIL',
	'SEARCHABLE'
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
			R2.local({ binding: 'FACES' }),
			Images.local({ binding: 'IMAGES' }),
			// Writes the emails to a file and logs where, instead of sending them.
			SendEmail.local({ binding: 'EMAIL', allowedSenderAddresses: [emailSender] }),
			Text.local('NODE_ENV', 'production'),
			Text.local('BETTER_AUTH_URL', `http://localhost:${port}`),
			Text.local('BETTER_AUTH_SECRET', randomBytes(32).toString('base64url')),
			Text.local('FACE_KEY', randomBytes(32).toString('base64url')),
			...settings
		],
		modules: modules.map(({ name, content }) => ({
			name,
			...(name.endsWith('.wasm')
				? { type: 'Wasm' as const, content: content as Uint8Array<ArrayBuffer> }
				: { type: 'ESModule' as const, content: content.toString() })
		})),
		assets: { directory: assets, headers: readFileSync(`${client}/_headers`, 'utf8') },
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
