import { error, redirect } from '@sveltejs/kit';
import { createAuth } from '#lib/server/auth.js';
import { createDb } from '#lib/server/db/index.js';
import { withEnv } from '#lib/server/env.js';
import { requireUser } from '#lib/server/require-user.js';
import { connectProblems } from '#lib/server/storage/connect-creasy-file.js';
import { mayConnectStorage, startStorageConnection } from '#lib/server/storage/connect-page.js';
import { ownCreasyFile } from '#lib/server/storage/own.js';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async (event) => {
	const user = requireUser(event);
	const { section } = event.params;
	const account = {
		username: user.username ?? '',
		suspended: user.suspendedAt != null,
		hasStorage: await mayConnectStorage(event, user)
	};
	const nothing = { account, passkeys: [], storage: null };
	if (section === undefined || section === 'profile') return nothing;

	const { env, ctx } = event.platform!;
	if (section === 'storage' && account.hasStorage) {
		const problem = event.url.searchParams.get('problem');
		const connection = await withEnv(
			env,
			() => ownCreasyFile(createDb(env.DB), user.id),
			user,
			(work) => ctx.waitUntil(work)
		);
		const known = connectProblems.find((name) => name === problem) ?? null;
		return { ...nothing, storage: { connection, problem: known } };
	}
	if (section !== 'sign-in') error(404);

	const auth = createAuth(env, { event });
	const passkeys = await auth.api.listPasskeys({ headers: event.request.headers });
	return { ...nothing, passkeys: passkeys.map(({ id, createdAt }) => ({ id, createdAt })) };
};

export const actions: Actions = {
	connect: (event) => startStorageConnection(event, requireUser(event)),
	// The account menu on every page sends its form here.
	logout: async (event) => {
		const auth = createAuth(event.platform!.env, { event });
		await auth.api.signOut({ headers: event.request.headers });
		redirect(303, '/');
	}
};
