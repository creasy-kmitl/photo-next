import { betterAuth } from 'better-auth';

type AuthEnv = Pick<App.Platform['env'], 'BETTER_AUTH_URL' | 'BETTER_AUTH_SECRET'>;

// No database or sign-in method yet: Better Auth refuses the Drizzle adapter until the
// user, session, account and verification tables exist.
export const createAuth = (env: AuthEnv) =>
	betterAuth({
		appName: 'CreasyPhoto',
		baseURL: env.BETTER_AUTH_URL,
		secret: env.BETTER_AUTH_SECRET,
		// Rate limits count per visitor, and Cloudflare sets this header itself.
		advanced: { ipAddress: { ipAddressHeaders: ['cf-connecting-ip'] } }
	});
