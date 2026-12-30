import { error, redirect } from '@sveltejs/kit';
import { eq } from 'drizzle-orm';
import { deleteWord } from '#lib/delete-word.js';
import { addsPhotos } from '#lib/server/album-access.js';
import { createAuth } from '#lib/server/auth.js';
import { createDb } from '#lib/server/db/index.js';
import { user as users } from '#lib/server/db/schema.js';
import { storageInUse } from '#lib/server/delete-account.js';
import { withEnv } from '#lib/server/env.js';
import { readSuspension } from '#lib/server/people.js';
import { requireUser } from '#lib/server/require-user.js';
import { readSignIn, signInActions } from '#lib/server/sign-in.js';
import { connectProblems } from '#lib/server/storage/connect-creasy-file.js';
import {
	endStorageConnection,
	mayConnectStorage,
	startStorageConnection
} from '#lib/server/storage/connect-page.js';
import { ownCreasyFile } from '#lib/server/storage/own.js';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async (event) => {
	const user = requireUser(event);
	const { section } = event.params;
	const { env, ctx } = event.platform!;
	const db = createDb(env.DB);
	const suspension = await readSuspension(db, user.id, user.suspendedAt);
	const account = {
		username: user.username ?? '',
		hasStorage: !suspension && (await mayConnectStorage(event, user))
	};
	const nothing = {
		account,
		suspension,
		showCredit: null,
		signIn: null,
		storage: null,
		deletion: null
	};
	if (suspension) return section === undefined ? nothing : redirect(303, '/account');

	if (section === undefined || section === 'profile') {
		if (!(await addsPhotos(db, user))) return nothing;
		const [{ showCredit }] = await db
			.select({ showCredit: users.showCredit })
			.from(users)
			.where(eq(users.id, user.id));
		return { ...nothing, showCredit };
	}
	if (section === 'storage' && account.hasStorage) {
		const problem = event.url.searchParams.get('problem');
		const connection = await withEnv(
			env,
			() => ownCreasyFile(db, user.id),
			user,
			(work) => ctx.waitUntil(work)
		);
		const known = connectProblems.find((name) => name === problem) ?? null;
		return { ...nothing, storage: { connection, problem: known } };
	}
	if (section === 'delete') {
		const deletion = {
			word: deleteWord(user),
			storage: await storageInUse(db, user.id),
			photos: await addsPhotos(db, user)
		};
		return { ...nothing, deletion };
	}
	if (section !== 'sign-in') error(404);
	return { ...nothing, signIn: await readSignIn(event) };
};

export const actions: Actions = {
	...signInActions,
	connect: (event) => startStorageConnection(event, requireUser(event)),
	disconnect: (event) => endStorageConnection(event, requireUser(event)),
	// The account menu on every page sends its form here.
	logout: async (event) => {
		const auth = createAuth(event.platform!.env, { event });
		await auth.api.signOut({ headers: event.request.headers });
		redirect(303, '/');
	}
};
