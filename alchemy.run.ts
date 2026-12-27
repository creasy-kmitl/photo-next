import * as Cloudflare from '@alchemy.run/cloudflare';
import * as Alchemy from 'alchemy';
import * as Config from 'effect/Config';
import * as Effect from 'effect/Effect';
import * as Redacted from 'effect/Redacted';
import { devPort } from './scripts/dev-port';

const optional = (name: string) => Config.String(name).pipe(Config.withDefault(''));
const optionalSecret = (name: string) =>
	Config.Redacted(name).pipe(Config.withDefault(Redacted.make('')));

export const Database = Cloudflare.D1.Database('Database', { migrations: './drizzle' });

export const Files = Cloudflare.R2.Bucket('Files');

export const Website = Cloudflare.Website.SvelteKit('Website', {
	compatibility: { date: '2026-11-17' },
	env: {
		DB: Database,
		FILES: Files,
		// Opens HEIC photos for browsers that cannot. On this computer it cannot open them either.
		IMAGES: Cloudflare.Images.Images('IMAGES'),
		// Elysia sends error details to the client unless this is set.
		NODE_ENV: 'production',
		BETTER_AUTH_URL: process.env.DEV_PORT
			? `http://localhost:${devPort}`
			: Config.String('BETTER_AUTH_URL'),
		BETTER_AUTH_SECRET: Config.Redacted('BETTER_AUTH_SECRET'),
		// A login method without its ID and secret is hidden from the login page.
		GOOGLE_CLIENT_ID: optional('GOOGLE_CLIENT_ID'),
		GOOGLE_CLIENT_SECRET: optionalSecret('GOOGLE_CLIENT_SECRET'),
		CREASY_CLIENT_ID: optional('CREASY_CLIENT_ID'),
		CREASY_CLIENT_SECRET: optionalSecret('CREASY_CLIENT_SECRET'),
		CREASY_DISCOVERY_URL: 'https://api.creasy.club/api/auth/.well-known/openid-configuration',
		CREASY_FILE_URL: 'https://file-api.creasy.club',
		SUPER_ADMIN_EMAIL: optional('SUPER_ADMIN_EMAIL')
	},
	// Login works only on the port that Google knows, so never move to the next free one.
	dev: { port: devPort, strictPort: true }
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
