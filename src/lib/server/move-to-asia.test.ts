import { DatabaseSync } from 'node:sqlite';
import { describe, expect, it } from 'vitest';
import {
	importable,
	lacking,
	lockOf,
	noNewWork,
	runningWork,
	statementsOf
} from '../../../scripts/move-to-asia';

const nasty = `It''s "one"; \`two\`\nCREATE TABLE x (y);\nINSERT INTO "user" VALUES(1);\n-- 📷`;
const dump = `PRAGMA defer_foreign_keys=TRUE;
CREATE TABLE \`photo\` (\`id\` text PRIMARY KEY, \`user_id\` text NOT NULL, \`status\` text, \`storage_ref\` text, \`created_at\` integer, FOREIGN KEY (\`user_id\`) REFERENCES \`user\`(\`id\`));
INSERT INTO "photo" ("id","user_id","status","storage_ref","created_at") VALUES('p','u','ready','${nasty}',5);
CREATE TABLE \`user\` (\`id\` text PRIMARY KEY, \`name\` text);
INSERT INTO "user" ("id","name") VALUES('u','${nasty}');
CREATE TABLE \`session\` (\`id\` text PRIMARY KEY, \`expires_at\` integer);
INSERT INTO "session" ("id","expires_at") VALUES('old',5);
INSERT INTO "session" ("id","expires_at") VALUES('new',99999999999999);
CREATE TABLE \`storage_connection\` (\`id\` text PRIMARY KEY, \`credentials\` text, \`refresh_lock_until\` integer);
INSERT INTO "storage_connection" ("id","credentials","refresh_lock_until") VALUES('idle','a',NULL);
INSERT INTO "storage_connection" ("id","credentials","refresh_lock_until") VALUES('busy','a',1000);
CREATE INDEX \`photo_user\` ON \`photo\` (\`user_id\`);
`;

function filled() {
	const db = new DatabaseSync(':memory:');
	// One statement at a time, as D1 does it: nothing puts off the check of a reference.
	for (const statement of statementsOf(importable(dump)))
		if (!statement.startsWith('PRAGMA')) db.exec(statement);
	return db;
}

describe('the move to Asia', () => {
	it('keeps every value whole and every row after those it refers to', () => {
		const db = filled();
		const text = nasty.replaceAll("''", "'");
		expect(db.prepare('SELECT storage_ref, name FROM photo, user').get()).toEqual({
			storage_ref: text,
			name: text
		});
		expect(statementsOf(importable(dump)).toSorted()).toEqual(statementsOf(dump).toSorted());
	});

	it('leaves its own lock out, and sees a dump that was cut off', () => {
		const own = `CREATE TABLE moved_unfinished (id INTEGER PRIMARY KEY);\n${noNewWork}\n${lockOf(dump)}`;
		expect(statementsOf(dump + own)).toEqual(statementsOf(dump));
		expect(() => statementsOf(dump.slice(0, -60))).toThrow('middle');
	});

	it('counts what one side lacks, also when a row is there twice', () => {
		expect(lacking(['a', 'a', 'b'], ['a', 'c'])).toBe(2);
		expect(lacking(['a', 'b'], ['b', 'a', 'a'])).toBe(0);
	});

	it('lets running work end but no new work begin', () => {
		const db = filled();
		db.exec(noNewWork);
		const running = (now: number) => db.prepare(runningWork(now)).get()?.count;
		expect(running(999)).toBe(1);
		expect(() =>
			db.exec(`UPDATE storage_connection SET refresh_lock_until = 2000 WHERE id = 'idle'`)
		).toThrow('moving');
		expect(() => db.exec(`INSERT INTO photo (id, user_id) VALUES ('q', 'u')`)).toThrow('moving');
		db.exec(
			`UPDATE storage_connection SET credentials = 'b', refresh_lock_until = NULL WHERE id = 'busy'`
		);
		expect(running(999)).toBe(0);
	});

	it('refuses every change but the ones that only looking at the site makes', () => {
		const db = filled();
		db.exec(lockOf(dump));
		for (const change of [
			`INSERT INTO user (id) VALUES ('v')`,
			`UPDATE user SET name = 'x'`,
			`DELETE FROM photo`,
			`INSERT INTO session (id) VALUES ('s')`,
			`DELETE FROM session WHERE id = 'new'`
		])
			expect(() => db.exec(change), change).toThrow('moving');
		db.exec(`UPDATE session SET expires_at = expires_at + 1 WHERE id = 'new'`);
		db.exec(`DELETE FROM session WHERE id = 'old'`);
		expect(db.prepare('SELECT count(*) AS n FROM session').get()).toEqual({ n: 1 });
	});
});
