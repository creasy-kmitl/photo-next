import type { Me } from '#lib/me.js';
import { hasStudio } from '#lib/server/album-access.js';
import { mayAsk } from '#lib/server/creator-requests.js';
import { createDb } from '#lib/server/db/index.js';
import { photoLayoutCookie, readPhotoLayout } from '#lib/photo-layout.js';
import { photoSortCookie, readPhotoSort } from '#lib/photo-sort.js';
import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = async ({ cookies, locals: { user }, platform }) => ({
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
			studio: await hasStudio(createDb(platform!.env.DB), user),
			mayAsk: user.role === 'user' && mayAsk(user),
			suspended: Boolean(user.suspendedAt)
		} satisfies Me)
});
