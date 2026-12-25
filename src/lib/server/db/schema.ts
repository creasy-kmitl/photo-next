import { integer, snakeCase, text } from 'drizzle-orm/sqlite-core';

// Placeholder that proves migrations and reads work. The agreed tables replace it.
export const setupCheck = snakeCase.table('setup_check', {
	id: integer().primaryKey(),
	message: text().notNull()
});
