import { m } from '#lib/paraglide/messages.js';
import type { ConnectProblem } from '#lib/server/storage/connect-creasy-file.js';

/** What to tell people when they came back from Creasy without a connection. */
export const connectProblemText: Record<ConnectProblem, () => string> = {
	cancelled: m.storage_cancelled,
	'other-account': m.storage_other_account,
	failed: m.storage_failed
};
