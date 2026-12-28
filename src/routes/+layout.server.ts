import type { Me } from '#lib/me.js';
import { photoLayoutCookie, readPhotoLayout } from '#lib/photo-layout.js';
import { photoSortCookie, readPhotoSort } from '#lib/photo-sort.js';
import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = ({ cookies, locals: { user } }) => ({
	/** Only for the first page. After that the browser reads its own cookies. */
	photoSort: readPhotoSort(cookies.get(photoSortCookie)),
	photoLayout: readPhotoLayout(cookies.get(photoLayoutCookie)),
	user:
		user &&
		({
			id: user.id,
			name: user.name,
			email: user.emailVerified ? user.email : null,
			avatarUrl: user.image ?? null,
			role: user.role,
			suspended: Boolean(user.suspendedAt)
		} satisfies Me)
});
