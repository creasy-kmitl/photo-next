import { error, fail, redirect, type RequestEvent } from '@sveltejs/kit';
import { isAPIError } from 'better-auth/api';
import { and, desc, eq, gt, ne } from 'drizzle-orm';
import { deviceName } from '../device-name';
import { createAuth, loginProviders } from './auth';
import { createDb } from './db';
import { account, session } from './db/schema';

export const linkProblems = ['cancelled', 'taken', 'unverified', 'failed'] as const;
export type LinkProblem = (typeof linkProblems)[number];

const page = '/account/sign-in';
const providers = ['google', 'creasy'] as const;
type Provider = (typeof providers)[number];

const linked = (db: ReturnType<typeof createDb>, userId: string) =>
	db
		.select({ id: account.id, provider: account.providerId })
		.from(account)
		.where(eq(account.userId, userId));

async function currentSession(event: RequestEvent) {
	const auth = createAuth(event.platform!.env, { event });
	const found = await auth.api.getSession({ headers: event.request.headers });
	if (!found || found.user.suspendedAt) error(403);
	return { auth, id: found.session.id, userId: found.user.id };
}

/** Every way to log in that the person has, and where they are logged in now. */
export async function readSignIn(event: RequestEvent) {
	const { env } = event.platform!;
	const db = createDb(env.DB);
	const { auth, id, userId } = await currentSession(event);
	const [accounts, passkeys, sessions] = await Promise.all([
		linked(db, userId),
		auth.api.listPasskeys({ headers: event.request.headers }),
		db
			.select({ id: session.id, userAgent: session.userAgent, usedAt: session.updatedAt })
			.from(session)
			.where(and(eq(session.userId, userId), gt(session.expiresAt, new Date())))
			// The device in use first, however many there are.
			.orderBy(desc(eq(session.id, id)), desc(session.updatedAt))
	]);
	const on = loginProviders(env);
	const problem = event.url.searchParams.get('error');
	return {
		accounts: providers
			.map((provider) => ({ provider, linked: accounts.some((one) => one.provider === provider) }))
			.filter(({ provider, linked }) => linked || on[provider]),
		/** The last one cannot be taken off. */
		onlyOne: accounts.length < 2,
		passkeys: passkeys.map(({ id, createdAt }) => ({ id, createdAt })),
		// Never the token: whoever has it is logged in.
		devices: sessions.map((one) => ({
			id: one.id,
			usedAt: one.usedAt,
			current: one.id === id,
			...deviceName(one.userAgent)
		})),
		problem: problem === null ? null : linkProblem(problem)
	};
}
export type SignIn = Awaited<ReturnType<typeof readSignIn>>;

function linkProblem(code: string): LinkProblem {
	switch (code) {
		case 'access_denied':
			return 'cancelled';
		case 'account_already_linked_to_different_user':
			return 'taken';
		case 'unable_to_link_account':
			return 'unverified';
		default:
			return 'failed';
	}
}

const readProvider = (form: FormData): Provider =>
	providers.find((provider) => provider === form.get('provider')) ?? error(400);

export const signInActions = {
	/** Sends the person to Google or Creasy, to add that account to this one. */
	link: async (event: RequestEvent) => {
		const { env } = event.platform!;
		const { userId } = await currentSession(event);
		const provider = readProvider(await event.request.formData());
		const have = await linked(createDb(env.DB), userId);
		if (have.some((one) => one.provider === provider)) redirect(303, page);

		const back = new URL(page, env.BETTER_AUTH_URL).href;
		let destination: string | undefined;
		try {
			const auth = createAuth(env, { event, creasy: provider === 'creasy' });
			const { url } = await auth.api.linkSocialAccount({
				body: { provider, callbackURL: back, errorCallbackURL: back },
				headers: event.request.headers
			});
			destination = url;
		} catch (cause) {
			if (!isAPIError(cause)) throw cause;
			console.error(`Could not start linking ${provider}: ${cause.message}`);
		}
		if (!destination) redirect(303, `${page}?error=unavailable`);
		redirect(303, destination, { external: true });
	},
	unlink: async (event: RequestEvent) => {
		const { env } = event.platform!;
		const { auth, userId } = await currentSession(event);
		const provider = readProvider(await event.request.formData());
		const have = await linked(createDb(env.DB), userId);
		const one = have.find((one) => one.provider === provider);
		if (!one) return;
		try {
			// Also refuses the last one, and someone who logged in more than a day ago.
			await auth.api.unlinkAccount({
				body: { accountId: one.id },
				headers: event.request.headers
			});
		} catch (cause) {
			if (!isAPIError(cause)) throw cause;
			return fail(400, { failed: true });
		}
	},
	/** Without `device`: every device but this one. */
	logOutDevice: async (event: RequestEvent) => {
		const { id, userId } = await currentSession(event);
		const device = (await event.request.formData()).get('device');
		await createDb(event.platform!.env.DB)
			.delete(session)
			.where(
				and(
					eq(session.userId, userId),
					ne(session.id, id),
					typeof device === 'string' ? eq(session.id, device) : undefined
				)
			);
	}
};
