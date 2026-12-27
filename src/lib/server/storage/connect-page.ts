import { error, redirect, type RequestEvent } from '@sveltejs/kit';
import { can, type Viewer } from '../access';
import { createAuth, loginProviders } from '../auth';
import { createDb } from '../db';
import { withEnv } from '../env';
import {
	callbackPath,
	findAttempt,
	finishConnecting,
	startConnecting
} from './connect-creasy-file';
import { hasCreasyFile } from './own';

const cookie = 'connect_storage';
const page = '/account/storage';

/** Whether the account page has a section about storage for this person. */
export async function mayConnectStorage(event: RequestEvent, viewer: Viewer & { id: string }) {
	const { env } = event.platform!;
	if (!loginProviders(env).creasy) return false;
	// Someone who is no longer an admin can still repair the connection of their old albums.
	return can(viewer, 'albums:write') || hasCreasyFile(createDb(env.DB), viewer.id);
}

/** Sends the person to Creasy, to let this site keep photos in their Creasy File. */
export async function startStorageConnection(event: RequestEvent, viewer: Viewer & { id: string }) {
	if (viewer.suspendedAt || !(await mayConnectStorage(event, viewer))) error(403);
	const started = await withEnv(event.platform!.env, () => startConnecting(viewer.id)).catch(
		(cause: unknown) => void console.error(cause)
	);
	if (!started) redirect(303, `${page}?problem=failed`);
	event.cookies.set(cookie, started.attempt, { path: callbackPath, maxAge: 60 * 10 });
	redirect(303, started.url, { external: true });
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
	redirect(303, problem ? `${page}?problem=${problem}` : page);
}
