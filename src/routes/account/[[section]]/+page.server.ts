import { error, redirect } from '@sveltejs/kit';
import { createAuth } from '#lib/server/auth.js';
import { requireUser } from '#lib/server/require-user.js';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async (event) => {
	const { username, suspendedAt } = requireUser(event);
	const { section } = event.params;
	const account = { username: username ?? '', suspended: suspendedAt != null };
	if (section === undefined || section === 'profile') return { account, passkeys: [] };
	if (section !== 'sign-in') error(404);

	const auth = createAuth(event.platform!.env, { event });
	const passkeys = await auth.api.listPasskeys({ headers: event.request.headers });
	return { account, passkeys: passkeys.map(({ id, createdAt }) => ({ id, createdAt })) };
};

export const actions: Actions = {
	// The account menu on every page sends its form here.
	logout: async (event) => {
		const auth = createAuth(event.platform!.env, { event });
		await auth.api.signOut({ headers: event.request.headers });
		redirect(303, '/');
	}
};
