import type { Me } from '#lib/me.js';
import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = ({ locals: { user } }) => ({
	user:
		user &&
		({
			name: user.name,
			email: user.emailVerified ? user.email : null,
			avatarUrl: user.image ?? null,
			role: user.role
		} satisfies Me)
});
