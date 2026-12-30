import * as Cloudflare from '@alchemy.run/cloudflare';
import * as Alchemy from 'alchemy';
import * as Config from 'effect/Config';
import * as Effect from 'effect/Effect';
import * as Layer from 'effect/Layer';
import * as Redacted from 'effect/Redacted';
import { devPort } from './scripts/dev-port';
import { emailSender } from './src/lib/server/email/sender';
import { earlierHost, oldApiHost } from './src/lib/server/old-links';

const optional = (name: string) => Config.String(name).pipe(Config.withDefault(''));
const optionalSecret = (name: string) =>
	Config.Redacted(name).pipe(Config.withDefault(Redacted.make('')));

type Site = {
	host: string;
	/** Addresses from before, which only lead to `host`. See `src/lib/server/old-links.ts`. */
	oldHosts?: string[];
	passkeyDomain?: string;
	inAsia?: boolean;
};
/** Where each stage that runs on Cloudflare is served. Everything else runs on this computer. */
const sites: Record<string, Site> = {
	// Set `inAsia` in the same change that adds `scripts/move-to-asia.ts` to the deploy of the stage.
	// Without that, the site would start with an empty database.
	staging: { host: 'next.stg-photo.creasy.club', inAsia: true },
	production: {
		host: 'photo.creasy.club',
		oldHosts: [earlierHost, oldApiHost],
		inAsia: true,
		// Passkeys belong to it since before the site moved here. With another one they all stop working.
		passkeyDomain: 'photo.creasy.club'
	}
};
/** Empty for `bun run dev`, whatever its stage. */
const currentSite = Effect.gen(function* () {
	const { dev } = yield* Alchemy.AlchemyContext;
	return dev ? undefined : sites[yield* Alchemy.Stage];
});

/**
 * A deploy that would delete or replace one of these in production stops before it changes anything.
 * The same goes for a stage that has moved to Asia, so that going back to older code deletes nothing.
 */
const protect = Alchemy.RemovalPolicy.protect(
	Effect.gen(function* () {
		return (yield* Alchemy.Stage) === 'production' || Boolean((yield* currentSite)?.inAsia);
	})
);

/** Creasy. Other projects live there too, so this one keeps its state in a store of its own. */
const accountId = '4c7f0ddced4059062cf4ddbb74a316b9';

/**
 * Where the visitors are. A database or a bucket never moves, so these were made anew in Singapore,
 * by hand and with a name of their own, and `scripts/move-to-asia.ts` filled them. Cloudflare places
 * a new one near whoever makes it: `apac` alone may also mean Tokyo or Hong Kong.
 */
const inAsia = (what: string) =>
	Effect.map(Alchemy.Stage, (stage) => ({
		name: `photo-next-asia-${what}-${stage}`,
		hint: 'apac' as const
	}));
export const AsiaDatabase = Cloudflare.D1.Database(
	'AsiaDatabase',
	Effect.map(inAsia('database'), ({ name, hint }) => ({
		name,
		primaryLocationHint: hint,
		migrations: './drizzle'
	}))
).pipe(protect);
export const AsiaFiles = Cloudflare.R2.Bucket(
	'AsiaFiles',
	Effect.map(inAsia('files'), ({ name, hint }) => ({ name, locationHint: hint }))
).pipe(protect);

/** Only what was read from faces, encrypted with `FACE_KEY`. Nothing in it has a public address. */
export const AsiaFaces = Cloudflare.R2.Bucket(
	'AsiaFaces',
	Effect.map(inAsia('faces'), ({ name, hint }) => ({ name, locationHint: hint }))
).pipe(protect);

/**
 * What `bun run dev` uses, and a site that has not moved. For one that has, these are the old ones in
 * the United States: nothing uses them, and they stay until the owner says that they may go.
 */
export const Database = Cloudflare.D1.Database(
	'Database',
	// The old one is locked, so a migration that changes rows would fail there.
	Effect.map(currentSite, (site) => (site?.inAsia ? {} : { migrations: './drizzle' }))
).pipe(protect);
export const Files = Cloudflare.R2.Bucket('Files').pipe(protect);
/** Newer than the move to Asia, so it is only for `bun run dev`. */
export const Faces = Cloudflare.R2.Bucket('Faces').pipe(protect);

export const Website = Cloudflare.Website.SvelteKit(
	'Website',
	Effect.gen(function* () {
		const site = yield* currentSite;
		return {
			compatibility: { date: '2026-11-17' },
			domain: site && { name: site.host, aliases: site.oldHosts },
			// One address only, because login works on no other.
			workersDev: !site,
			env: {
				DB: site?.inAsia ? AsiaDatabase : Database,
				FILES: site?.inAsia ? AsiaFiles : Files,
				FACES: site?.inAsia ? AsiaFaces : Faces,
				// Opens HEIC photos for browsers that cannot. On this computer it cannot open them either.
				IMAGES: Cloudflare.Images.Images('IMAGES'),
				// Tells super admins about new requests. `bun run dev` writes the emails to .alchemy/local/email.
				EMAIL: Cloudflare.Email.SendEmail('EMAIL', { allowedSenderAddresses: [emailSender] }),
				// Elysia sends error details to the client unless this is set.
				NODE_ENV: 'production',
				BETTER_AUTH_URL: site
					? `https://${site.host}`
					: process.env.DEV_PORT
						? `http://localhost:${devPort}`
						: Config.String('BETTER_AUTH_URL'),
				// On Cloudflare it is made on the first deploy and then kept in the state.
				BETTER_AUTH_SECRET: site
					? yield* Alchemy.makeRandom('AuthSecret').pipe(protect)
					: Config.Redacted('BETTER_AUTH_SECRET'),
				// 32 random bytes. Without it there is no face search. A new one makes every saved face
				// unreadable, and then the studio has to look for them again.
				FACE_KEY: optionalSecret('FACE_KEY'),
				// Empty for the address itself.
				PASSKEY_DOMAIN: site?.passkeyDomain ?? '',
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
			Effect.map(currentSite, (site) =>
				site
					? Cloudflare.state({ workerName: 'photo-next-state', accountId })
					: // On disk, in .alchemy/.
						Alchemy.localState()
			)
		)
	},
	Effect.gen(function* () {
		// A plain `alchemy deploy` would otherwise put a site with the settings of this computer online.
		if (!(yield* Alchemy.AlchemyContext).dev && !(yield* currentSite))
			return yield* Effect.die(new Error(`Choose a stage: ${Object.keys(sites).join(', ')}`));
		if ((yield* currentSite)?.inAsia) {
			yield* Database;
			yield* Files;
		}
		const site = yield* Website;
		return { url: site.url };
	})
);
