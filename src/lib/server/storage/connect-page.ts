import { error, fail, redirect, type RequestEvent } from '@sveltejs/kit';
import { can, type Viewer } from '../access';
import { createAuth, loginProviders } from '../auth';
import { createDb } from '../db';
import { withEnv } from '../env';
import {
	callbackPath,
	disconnect,
	findAttempt,
	finishConnecting,
	startConnecting,
	type ConnectFrom
} from './connect-creasy-file';
import { hasCreasyFile } from './own';

const cookie = 'connect_storage';
const pages: Record<ConnectFrom, string> = {
	account: '/account/storage',
	'new-album': '/studio/albums/new?storage=creasy-file'
};
const back = (from: ConnectFrom, problem?: string) => {
	const page = pages[from];
	return problem ? `${page}${page.includes('?') ? '&' : '?'}problem=${problem}` : page;
};

/** Whether the account page has a section about storage for this person. */
export async function mayConnectStorage(event: RequestEvent, viewer: Viewer & { id: string }) {
	const { env } = event.platform!;
	if (!loginProviders(env).creasy) return false;
	// Someone who may no longer make albums can still repair the connection of their old albums.
	return can(viewer, 'albums:create') || hasCreasyFile(createDb(env.DB), viewer.id);
}

/** Sends the person to Creasy, to let this site keep photos in their Creasy File. */
export async function startStorageConnection(event: RequestEvent, viewer: Viewer & { id: string }) {
	if (viewer.suspendedAt || !(await mayConnectStorage(event, viewer))) error(403);
	const form = await event.request.formData();
	const from = form.get('from') === 'new-album' ? 'new-album' : 'account';
	const started = await withEnv(event.platform!.env, () => startConnecting(viewer.id, from)).catch(
		(cause: unknown) => void console.error(cause)
	);
	if (!started) redirect(303, back(from, 'failed'));
	event.cookies.set(cookie, started.attempt, { path: callbackPath, maxAge: 60 * 10 });
	redirect(303, started.url, { external: true });
}

/** Forgets the person's Creasy File, unless albums still need it. */
export async function endStorageConnection(event: RequestEvent, viewer: Viewer & { id: string }) {
	if (viewer.suspendedAt) error(403);
	const { env, ctx } = event.platform!;
	const done = await withEnv(
		env,
		() => disconnect(createDb(env.DB), viewer.id),
		undefined,
		(work) => ctx.waitUntil(work)
	);
	if (!done) return fail(409, { failed: true });
	// The section was only there for the old connection.
	if (!(await mayConnectStorage(event, viewer))) redirect(303, '/account');
}

/** Takes the answer from Creasy when it is about storage. Does nothing when it is about a login. */
export async function finishStorageConnection(event: RequestEvent) {
	const { url, cookies, platform, request } = event;
	if (url.pathname !== callbackPath || request.method !== 'GET' || !platform) return;
	const { env } = platform;
	const attempt = await withEnv(env, () => findAttempt(url.searchParams, cookies.get(cookie)));
	if (!attempt) return;
	cookies.delete(cookie, { path: callbackPath });
	// Someone else may have logged in here in the meantime.
	const session = await createAuth(env, { event }).api.getSession({ headers: request.headers });
	const same = session?.user.id === attempt.userId && !session.user.suspendedAt;
	const problem = same
		? await withEnv(env, () => finishConnecting(createDb(env.DB), attempt, url.searchParams))
		: 'failed';
	redirect(303, back(attempt.from, problem));
}
