// Runs the same production build as an Alchemy deploy, without touching Cloudflare.
import * as NodeRuntime from '@effect/platform-node/NodeRuntime';
import * as NodeServices from '@effect/platform-node/NodeServices';
import { Framework } from '@alchemy.run/frontend-frameworks/core';
import * as SvelteKit from '@alchemy.run/frontend-frameworks/sveltekit';
import * as Effect from 'effect/Effect';
import * as Layer from 'effect/Layer';

const build = Effect.gen(function* () {
	const framework = yield* Framework;
	yield* framework.build();
});

NodeRuntime.runMain(
	build.pipe(
		Effect.provide(
			SvelteKit.layer({ compatibilityDate: '2026-11-17' }).pipe(Layer.provide(NodeServices.layer))
		)
	)
);
