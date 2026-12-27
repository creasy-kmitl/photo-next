import { storageConnection } from '../db/schema';

/** What `openStorage` needs. For queries that join `storageConnection`. */
export const storageColumns = {
	id: storageConnection.id,
	provider: storageConnection.provider,
	accountId: storageConnection.accountId,
	credentials: storageConnection.credentials
};
