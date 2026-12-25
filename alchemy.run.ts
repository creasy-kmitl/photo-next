import * as Cloudflare from '@alchemy.run/cloudflare';
import * as Alchemy from 'alchemy';
import * as Config from 'effect/Config';
import * as Effect from 'effect/Effect';

export const Database = Cloudflare.D1.Database('Database', { migrations: './drizzle' });

export const Files = Cloudflare.R2.Bucket('Files');

export const Website = Cloudflare.Website.SvelteKit('Website', {
	compatibility: { date: '2026-11-17' },
	env: {
		DB: Database,
		FILES: Files,
		// Elysia sends error details to the client unless this is set.
		NODE_ENV: 'production',
		BETTER_AUTH_URL: Config.String('BETTER_AUTH_URL'),
		BETTER_AUTH_SECRET: Config.Redacted('BETTER_AUTH_SECRET')
	},
	dev: { port: 5173 }
});

export type WebsiteEnv = Cloudflare.InferEnv<typeof Website>;

export default Alchemy.Stack(
	'photo-next',
	{
		providers: Cloudflare.providers(),
		// On-disk state in .alchemy/. Cloudflare.state() would create a Worker in the
		// logged-in account on first run, so it waits until the account is chosen.
		state: Alchemy.localState()
	},
	Effect.gen(function* () {
		const site = yield* Website;
		return { url: site.url };
	})
);
