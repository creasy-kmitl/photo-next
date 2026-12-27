import { redirect } from '@sveltejs/kit';
import { createAuth } from '#lib/server/auth.js';
import { requireUser } from '#lib/server/require-user.js';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async (event) => {
	const { name, email, emailVerified, suspendedAt } = requireUser(event);
	const auth = createAuth(event.platform!.env, { event });
	const passkeys = await auth.api.listPasskeys({ headers: event.request.headers });
	return {
		account: { name, email: emailVerified ? email : null, suspended: suspendedAt != null },
		passkeys: passkeys.map(({ id, createdAt }) => ({ id, createdAt }))
	};
};

export const actions: Actions = {
	logout: async (event) => {
		const auth = createAuth(event.platform!.env, { event });
		await auth.api.signOut({ headers: event.request.headers });
		redirect(303, '/');
	}
};
