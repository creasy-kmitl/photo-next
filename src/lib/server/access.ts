import type { AuthUser } from './auth';

type Viewer = Pick<AuthUser, 'role' | 'suspendedAt'> | null;

/** Staff and above. For everyone else a hidden album does not exist. */
export const canSeeHidden = (viewer: Viewer) =>
	viewer !== null && !viewer.suspendedAt && viewer.role !== 'user';
