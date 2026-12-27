import * as Cloudflare from '@alchemy.run/cloudflare';
import * as Alchemy from 'alchemy';
import * as Config from 'effect/Config';
import * as Effect from 'effect/Effect';
import * as Layer from 'effect/Layer';
import * as Redacted from 'effect/Redacted';
import { devPort } from './scripts/dev-port';

const optional = (name: string) => Config.String(name).pipe(Config.withDefault(''));
const optionalSecret = (name: string) =>
	Config.Redacted(name).pipe(Config.withDefault(Redacted.make('')));

/** Where each stage that runs on Cloudflare is served. Everything else runs on this computer. */
const hosts: Record<string, string> = {
	staging: 'next.stg-photo.creasy.club'
};
/** Empty for `bun run dev`, whatever its stage. */
const currentHost = Effect.gen(function* () {
	const { dev } = yield* Alchemy.AlchemyContext;
	return dev ? undefined : hosts[yield* Alchemy.Stage];
});

/** Creasy. Other projects live there too, so this one keeps its state in a store of its own. */
const accountId = '4c7f0ddced4059062cf4ddbb74a316b9';

export const Database = Cloudflare.D1.Database('Database', { migrations: './drizzle' });

export const Files = Cloudflare.R2.Bucket('Files');

export const Website = Cloudflare.Website.SvelteKit(
	'Website',
	Effect.gen(function* () {
		const host = yield* currentHost;
		return {
			compatibility: { date: '2026-11-17' },
			domain: host,
			// One address only, because login works on no other.
			workersDev: !host,
			env: {
				DB: Database,
				FILES: Files,
				// Opens HEIC photos for browsers that cannot. On this computer it cannot open them either.
				IMAGES: Cloudflare.Images.Images('IMAGES'),
				// Elysia sends error details to the client unless this is set.
				NODE_ENV: 'production',
				BETTER_AUTH_URL: host
					? `https://${host}`
					: process.env.DEV_PORT
						? `http://localhost:${devPort}`
						: Config.String('BETTER_AUTH_URL'),
				// On Cloudflare it is made on the first deploy and then kept in the state.
				BETTER_AUTH_SECRET: host
					? yield* Alchemy.makeRandom('AuthSecret')
					: Config.Redacted('BETTER_AUTH_SECRET'),
				// A login method without its ID and secret is hidden from the login page.
				GOOGLE_CLIENT_ID: optional('GOOGLE_CLIENT_ID'),
				GOOGLE_CLIENT_SECRET: optionalSecret('GOOGLE_CLIENT_SECRET'),
				CREASY_CLIENT_ID: optional('CREASY_CLIENT_ID'),
				CREASY_CLIENT_SECRET: optionalSecret('CREASY_CLIENT_SECRET'),
				CREASY_DISCOVERY_URL: 'https://api.creasy.club/api/auth/.well-known/openid-configuration',
				CREASY_FILE_URL: 'https://file-api.creasy.club',
				SUPER_ADMIN_EMAIL: optional('SUPER_ADMIN_EMAIL'),
				// Lets search engines list the site. See `src/lib/server/searchable.ts`.
				SEARCHABLE: (yield* Alchemy.Stage) === 'production' ? 'yes' : ''
			},
			// Login works only on the port that Google knows, so never move to the next free one.
			dev: { port: devPort, strictPort: true }
		};
	})
);

export type WebsiteEnv = Cloudflare.InferEnv<typeof Website>;

export default Alchemy.Stack(
	'photo-next',
	{
		providers: Cloudflare.providers(),
		state: Layer.unwrap(
			Effect.map(currentHost, (host) =>
				host
					? Cloudflare.state({ workerName: 'photo-next-state', accountId })
					: // On disk, in .alchemy/.
						Alchemy.localState()
			)
		)
	},
	Effect.gen(function* () {
		// A plain `alchemy deploy` would otherwise put a site with the settings of this computer online.
		if (!(yield* Alchemy.AlchemyContext).dev && !(yield* currentHost))
			return yield* Effect.die(new Error(`Choose a stage: ${Object.keys(hosts).join(', ')}`));
		const site = yield* Website;
		return { url: site.url };
	})
);
