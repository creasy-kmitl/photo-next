import { drizzleAdapter } from '@better-auth/drizzle-adapter/relations-v2';
import { passkey } from '@better-auth/passkey';
import type { RequestEvent } from '@sveltejs/kit';
import { betterAuth } from 'better-auth';
import { genericOAuth } from 'better-auth/plugins/generic-oauth';
import { sveltekitCookies } from 'better-auth/svelte-kit';
import { siteName } from '../site-name';
import { createDb } from './db';
import * as schema from './db/schema';
import { promoteFirstSuperAdmin } from './super-admin';

type Env = App.Platform['env'];

type Options = {
	/**
	 * Load Creasy login. Better Auth fetches Creasy's settings each time it is created with
	 * this on, so only turn it on to start or finish a Creasy login.
	 */
	creasy?: boolean;
	/** Pass the event outside /api/auth, so that Better Auth can set cookies on the page. */
	event?: RequestEvent;
};

/** Creasy accounts made through EasyDonate can have an address here, which receives no email. */
const isPlaceholderEmail = (email: string) => email.toLowerCase().endsWith('@ezdn.invalid');

export const loginProviders = (env: Env) => ({
	google: Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET),
	creasy: Boolean(env.CREASY_CLIENT_ID && env.CREASY_CLIENT_SECRET)
});

export function createAuth(env: Env, { creasy = false, event }: Options = {}) {
	const db = createDb(env.DB);
	const enabled = loginProviders(env);

	return betterAuth({
		appName: siteName,
		baseURL: env.BETTER_AUTH_URL,
		secret: env.BETTER_AUTH_SECRET,
		database: drizzleAdapter(db, { provider: 'sqlite', schema }),
		user: {
			additionalFields: {
				// `input: false` stops people from setting these on themselves.
				role: { type: [...schema.roles], required: true, defaultValue: 'user', input: false },
				suspendedAt: { type: 'date', required: false, input: false },
				username: { type: 'string', required: false, input: false }
			}
		},
		// Names and pictures are changed through /api/internal/profile, which checks them. This one
		// would take any address as a picture.
		disabledPaths: ['/update-user'],
		// Leave `session.cookieCache` off: role and suspension must come from D1 on every request.
		account: {
			encryptOAuthTokens: true,
			// Only for a second account that someone adds while logged in, on the account page.
			accountLinking: { allowDifferentEmails: true }
			// Accounts with the same email merge only when both sides verified it. That is the
			// default, and adding `trustedProviders` would turn it off.
		},
		socialProviders: enabled.google
			? { google: { clientId: env.GOOGLE_CLIENT_ID, clientSecret: env.GOOGLE_CLIENT_SECRET } }
			: {},
		databaseHooks: {
			session: {
				create: { after: ({ userId }) => promoteFirstSuperAdmin(db, userId, env.SUPER_ADMIN_EMAIL) }
			}
		},
		onAPIError: { errorURL: new URL('/login', env.BETTER_AUTH_URL).href },
		advanced: {
			// Better Auth turns this check off by itself when NODE_ENV is "test".
			disableOriginCheck: false,
			// Rate limits count per visitor, and Cloudflare sets this header itself.
			ipAddress: { ipAddressHeaders: ['cf-connecting-ip'] }
		},
		plugins: [
			passkey({ rpName: siteName, rpID: env.PASSKEY_DOMAIN || undefined }),
			genericOAuth({
				config:
					creasy && enabled.creasy
						? [
								{
									providerId: 'creasy',
									discoveryUrl: env.CREASY_DISCOVERY_URL,
									requireIdTokenVerification: true,
									clientId: env.CREASY_CLIENT_ID,
									clientSecret: env.CREASY_CLIENT_SECRET,
									scopes: ['openid', 'profile', 'email'],
									mapProfileToUser: ({ sub, email, emailVerified }) =>
										emailVerified && email && !isPlaceholderEmail(email)
											? {}
											: // Emails are unique, so storing an unverified one would lock out its real
												// owner. Show an address to people only when `emailVerified` is true.
												{ email: `creasy-${sub}@unverified.invalid`, emailVerified: false }
								}
							]
						: []
			}),
			// Must stay last.
			sveltekitCookies(() => event as RequestEvent)
		]
	});
}

export type AuthUser = ReturnType<typeof createAuth>['$Infer']['Session']['user'];
