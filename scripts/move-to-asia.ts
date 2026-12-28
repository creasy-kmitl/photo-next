// Moves the database and the files of one stage from the west of the United States to Asia, before
// the deploy that starts to use them there: bun scripts/move-to-asia.ts <stage>
//
// It runs in CI and does its work once: when the site uses the new database, there is nothing to do.
// From the lock until the end of the deploy, people can look at the site but change nothing. The old
// database and files stay as they are.
//
// CI runs it once more after the deploy, with `settle` after the stage, also when something failed or
// stopped halfway. While the site still uses the old database, that takes the lock off. What was
// copied by then is thrown away at the start of the next try.
//
// The logs are public. A row, a file name or the address of a dump may never be printed.
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtempSync, readdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

type Row = Record<string, unknown>;
type Listing = {
	key: string;
	size: number;
	etag: string;
	http_metadata?: object;
	custom_metadata?: object;
};
type Step = {
	success?: boolean;
	status?: string;
	error?: string;
	at_bookmark?: string;
	filename?: string;
	upload_url?: string;
	result?: { signed_url?: string };
};

/** Its message is safe to print. That of any other error may hold a value or an address. */
class Failed extends Error {}

const second = 1000;
const minute = 60 * second;
const wait = (time: number) => new Promise((resolve) => setTimeout(resolve, time));

/** A table that the new database has for as long as the site does not use what is in it. */
const unfinished = 'moved_unfinished';

/** Every statement of a dump, without the lock and `unfinished`. A value may hold anything, so only quotes count. */
export function statementsOf(dump: string) {
	const statements: string[] = [];
	const next = /['"`;]/g;
	let start = 0;
	for (let found = next.exec(dump); found; found = next.exec(dump)) {
		if (found[0] !== ';') {
			// A quote inside a value is doubled, which reads as the start of another one.
			const end = dump.indexOf(found[0], next.lastIndex);
			if (end < 0) break;
			next.lastIndex = end + 1;
			continue;
		}
		const statement = dump.slice(start, next.lastIndex).trim();
		// The body of a trigger has statements of its own.
		if (statement.startsWith('CREATE TRIGGER') && !/\bEND;$/.test(statement)) continue;
		start = next.lastIndex;
		if (!/^CREATE (TRIGGER|TABLE) (IF NOT EXISTS )?"?moved_/.test(statement))
			statements.push(statement);
	}
	if (dump.slice(start).trim()) throw new Failed('The dump ends in the middle of a statement');
	return statements;
}

/** The name of each table, and the tables that its rows refer to. */
function tablesOf(statements: string[]) {
	const tables = new Map<string, string[]>();
	for (const statement of statements) {
		const [, name] = /^CREATE TABLE (?:IF NOT EXISTS )?["`]?(\w+)/.exec(statement) ?? [];
		if (name)
			tables.set(
				name,
				[...statement.matchAll(/REFERENCES ["`]?(\w+)/g)].map(([, other]) => other)
			);
	}
	return tables;
}

/** The tables of a dump, each after those that its rows refer to. */
export function tablesInOrder(statements: string[]) {
	const tables = tablesOf(statements);
	const order: string[] = [];
	const add = (table: string, from: string[] = []) => {
		if (from.includes(table)) throw new Failed(`Tables refer to each other: ${from.join(', ')}`);
		if (order.includes(table)) return;
		// A table may refer to itself.
		for (const other of tables.get(table) ?? []) if (other !== table) add(other, [...from, table]);
		order.push(table);
	};
	for (const table of tables.keys()) add(table);
	return order;
}

/**
 * A dump in an order that D1 can import. It saves in parts, so a row must come after those that it
 * refers to, and D1 exports the tables in the order in which they were made.
 */
export function importable(dump: string) {
	const statements = statementsOf(dump);
	const order = tablesInOrder(statements);
	const rows = new Map<string, string[]>(order.map((table) => [table, []]));
	const rest: string[] = [];
	for (const statement of statements) {
		const [, table] = /^INSERT INTO "(\w+)"/.exec(statement) ?? [];
		(rows.get(table) ?? rest).push(statement);
	}
	return [...rest, ...[...rows.values()].flat()].join('\n') + '\n';
}

const refuse = (name: string, when: string) =>
	`CREATE TRIGGER IF NOT EXISTS "moved_${name}" BEFORE ${when} BEGIN SELECT RAISE(ABORT, 'This database is moving'); END;`;
/**
 * Refuses the start of work that also changes something at Creasy, so that what is running can still
 * save its result: a token that is used up by renewing it, and a photo that is on its way there.
 */
export const noNewWork = [
	refuse(
		'renewal',
		'UPDATE ON "storage_connection" WHEN NEW.refresh_lock_until IS NOT NULL AND NEW.refresh_lock_until IS NOT OLD.refresh_lock_until'
	),
	refuse('upload', 'INSERT ON "photo"')
].join('\n');
/** How much of that work is still running at this time. An upload is given up after 15 minutes. */
export const runningWork = (now: number) => `SELECT
	(SELECT COUNT(*) FROM storage_connection WHERE refresh_lock_until > ${now}) +
	(SELECT COUNT(*) FROM photo WHERE status = 'uploading' AND storage_ref IS NULL AND created_at > ${now - 15 * minute}) AS count`;

/**
 * Refuses every change of a row. Reading goes on, and for people who are logged in that means that
 * their session can be made longer, or be deleted when it has ended.
 */
export const lockOf = (dump: string) =>
	[...tablesOf(statementsOf(dump)).keys()]
		.flatMap((table) => [
			refuse(`${table}_insert`, `INSERT ON "${table}"`),
			...(table === 'session'
				? [
						refuse(
							'session_delete',
							`DELETE ON "session" WHEN OLD.expires_at > unixepoch('subsec') * 1000`
						)
					]
				: [
						refuse(`${table}_update`, `UPDATE ON "${table}"`),
						refuse(`${table}_delete`, `DELETE ON "${table}"`)
					])
		])
		.join('\n');

/** How many statements of the first dump the second one lacks. */
export function lacking(a: string[], b: string[]) {
	const left = new Map<string, number>();
	for (const statement of b) left.set(statement, (left.get(statement) ?? 0) + 1);
	return a.filter((statement) => {
		const count = left.get(statement) ?? 0;
		left.set(statement, count - 1);
		return count <= 0;
	}).length;
}

async function connect(stage: string) {
	const { CLOUDFLARE_ACCOUNT_ID: account, CLOUDFLARE_API_TOKEN: token } = process.env;
	if (!account || !token)
		throw new Failed('CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_API_TOKEN are missing');

	/** The body of an answer. */
	async function ask(what: string, url: string, request?: RequestInit) {
		try {
			const answer = await fetch(url, { ...request, signal: AbortSignal.timeout(minute) });
			return { status: answer.status, ok: answer.ok, text: await answer.text() };
		} catch {
			throw new Failed(`${what}: no answer`);
		}
	}
	async function api<T>(what: string, path: string, body?: object) {
		const { status, text } = await ask(
			what,
			`https://api.cloudflare.com/client/v4/accounts/${account}${path}`,
			{
				method: body ? 'POST' : 'GET',
				headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
				body: body && JSON.stringify(body)
			}
		);
		type Answer = {
			success: boolean;
			errors: { code: number }[];
			result: T;
			result_info?: { cursor?: string };
		};
		let answer: Answer;
		try {
			answer = JSON.parse(text) as Answer;
		} catch {
			throw new Failed(`${what}: ${status}, not JSON`);
		}
		const { success, errors, ...rest } = answer;
		// Only the codes, because a message could quote a value.
		if (!success)
			throw new Failed(`${what}: ${status}, ${errors.map(({ code }) => code).join(', ')}`);
		return rest;
	}

	/** The one whose name fits. */
	function only<T extends { name: string }>(
		all: T[],
		fits: (name: string) => boolean,
		what: string
	) {
		const found = all.filter(({ name }) => fits(name));
		if (found.length !== 1) throw new Failed(`Found ${found.length} instead of 1: ${what}`);
		return found[0];
	}
	type Database = { uuid: string; name: string };
	const { result: databases } = await api<Database[]>('Databases', '/d1/database?per_page=1000');
	const [oldDb, newDb] = [
		only(databases, (name) => name.startsWith(`photo-next-Database-${stage}-`), 'old database')
			.uuid,
		only(databases, (name) => name === `photo-next-asia-database-${stage}`, 'new database').uuid
	];
	const { result: workers } = await api<{ script_name: string }[]>(
		'Workers',
		`/workers/scripts-search?name=photo-next-website-${stage}-`
	);
	const { name: worker } = only(
		workers.map(({ script_name: name }) => ({ name })),
		(name) => name.startsWith(`photo-next-website-${stage}-`),
		'Worker'
	);
	/** Whether the site uses the new database already. */
	async function hasMoved() {
		const { result } = await api<{ bindings: { type: string; name: string }[] }>(
			'Bindings',
			`/workers/scripts/${worker}/settings`
		);
		const used = JSON.stringify(result.bindings.filter(({ type }) => type === 'd1'));
		if (used.includes(oldDb) === used.includes(newDb))
			throw new Failed('It is not clear which database the site uses');
		return used.includes(newDb);
	}

	const query = async (id: string, sql: string) =>
		(await api<{ results: Row[] }[]>('Query', `/d1/database/${id}/query`, { sql })).result[0]
			.results;
	const triggers = async () =>
		(
			await query(
				oldDb,
				`SELECT name FROM sqlite_schema WHERE type = 'trigger' AND name LIKE 'moved\\_%' ESCAPE '\\'`
			)
		).map(({ name }) => String(name));

	/** Asks again until D1 is done. */
	async function finish(
		what: string,
		id: string,
		first: Step,
		next: (bookmark?: string) => object
	) {
		let step = first;
		const giveUp = Date.now() + 5 * minute;
		while (step.status !== 'complete') {
			// Asked just after the end, D1 says this. The comparison shows whether the rows are there.
			if (step.error?.startsWith('Not currently importing')) break;
			if (step.error || step.success === false || step.status === 'error')
				throw new Failed(
					`${what} failed: ${/SQLITE_\w+/.exec(step.error ?? '')?.[0] ?? 'no code'}`
				);
			if (Date.now() > giveUp) throw new Failed(`${what} takes too long`);
			await wait(second / 2);
			step = (await api<Step>(what, `/d1/database/${id}/${what}`, next(step.at_bookmark))).result;
		}
		return step;
	}
	async function dump(id: string) {
		const poll = (current_bookmark?: string) => ({ output_format: 'polling', current_bookmark });
		const first = await api<Step>('export', `/d1/database/${id}/export`, poll());
		const { result } = await finish('export', id, first.result, poll);
		const { ok, status, text } = await ask('Reading the dump', result!.signed_url!);
		if (!ok) throw new Failed(`The dump cannot be read: ${status}`);
		return text;
	}
	async function load(id: string, sql: string) {
		const etag = createHash('md5').update(sql).digest('hex');
		const path = `/d1/database/${id}/import`;
		let { result: step } = await api<Step>('import', path, { action: 'init', etag });
		if (step.upload_url) {
			const sent = await ask('Sending the dump', step.upload_url, { method: 'PUT', body: sql });
			if (!sent.ok) throw new Failed(`The dump cannot be sent: ${sent.status}`);
			const { filename } = step;
			step = (await api<Step>('import', path, { action: 'ingest', etag, filename })).result;
		}
		await finish('import', id, step, (current_bookmark) => ({ action: 'poll', current_bookmark }));
	}

	return {
		hasMoved,
		triggers,
		api,
		only,
		account,
		token,
		oldDb: {
			dump: () => dump(oldDb),
			query: (sql: string) => query(oldDb, sql)
		},
		newDb: {
			dump: () => dump(newDb),
			query: (sql: string) => query(newDb, sql),
			load: (sql: string) => load(newDb, sql)
		}
	};
}

async function connectFiles(
	stage: string,
	{ api, only, account, token }: Awaited<ReturnType<typeof connect>>
) {
	const { result } = await api<{ buckets: { name: string }[] }>(
		'Buckets',
		'/r2/buckets?per_page=1000&name_contains=photo-next'
	);
	const bucket = (what: string, fits: (name: string) => boolean) =>
		only(result.buckets, fits, what).name;
	const oldFiles = bucket('old files', (name) => name.startsWith(`photo-next-files-${stage}-`));
	const newFiles = bucket('new files', (name) => name === `photo-next-asia-files-${stage}`);

	// R2 takes the token of this deploy as an S3 key, and copies by itself: no file comes through here.
	const { result: key } = await api<{ id: string }>('Token', '/tokens/verify');
	const config = join(mkdtempSync(join(tmpdir(), 'aws-')), 'config');
	writeFileSync(
		config,
		'[default]\nregion = auto\ns3 =\n  max_concurrent_requests = 64\n  max_queue_size = 10000\n  multipart_threshold = 100MB\n'
	);
	async function copyFiles() {
		const aws = spawn(
			'aws',
			[
				...['s3', 'sync', `s3://${oldFiles}`, `s3://${newFiles}`, '--delete', '--only-show-errors'],
				...['--endpoint-url', `https://${account}.r2.cloudflarestorage.com`]
			],
			{
				stdio: ['ignore', 'ignore', 'pipe'],
				env: {
					PATH: process.env.PATH,
					AWS_CONFIG_FILE: config,
					AWS_ACCESS_KEY_ID: key.id,
					AWS_SECRET_ACCESS_KEY: createHash('sha256').update(token).digest('hex')
				}
			}
		);
		let errors = '';
		aws.stderr.setEncoding('utf8').on('data', (text: string) => (errors += text));
		const status = await new Promise((resolve) => aws.on('error', resolve).on('close', resolve));
		if (status === 0) return;
		// The rest of its messages has the names of the files.
		const codes = new Set(
			[...errors.matchAll(/An error occurred \((\w+)\)/g)].map(([, code]) => code)
		);
		throw new Failed(`The files were not copied: ${[...codes].join(', ') || 'no code'}`);
	}
	async function listFiles(bucket: string) {
		const files = new Map<string, string>();
		let cursor: string | undefined;
		do {
			const page = await api<Listing[]>(
				'Files',
				`/r2/buckets/${bucket}/objects?per_page=1000${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ''}`
			);
			for (const { key, size, etag, http_metadata, custom_metadata } of page.result)
				files.set(key, JSON.stringify([size, etag, http_metadata, custom_metadata]));
			cursor = page.result_info?.cursor;
		} while (cursor);
		return files;
	}
	/** Looking at an old photo for the first time still adds a file to the old ones, so it tries again. */
	async function copyAndCompareFiles() {
		for (let turn = 1; ; turn++) {
			await copyFiles();
			const [before, after] = await Promise.all([listFiles(oldFiles), listFiles(newFiles)]);
			const wrong = [...before].filter(([name, facts]) => after.get(name) !== facts).length;
			const extra = [...after.keys()].filter((name) => !before.has(name)).length;
			if (!wrong && !extra) return before.size;
			if (turn === 3)
				throw new Failed(`${wrong} files are missing or differ, ${extra} are too many`);
		}
	}

	return { copyFiles, copyAndCompareFiles };
}

async function move(stage: string) {
	const connection = await connect(stage);
	const { hasMoved, oldDb, newDb } = connection;
	if (await hasMoved()) return console.log('The site uses the new database. Nothing to do.');

	// If the deploy ran a migration and then failed, Alchemy would not run it again on the next copy.
	const done = await oldDb.query('SELECT name FROM __alchemy_migrations');
	const known = new Set(done.map(({ name }) => String(name).replace(/\.sql$/, '')));
	if (readdirSync('drizzle').some((name) => !known.has(name)))
		throw new Failed('Deploy the move without a new migration in the same change');

	// Before the files, because copying also deletes what only the new bucket has.
	const tables = tablesInOrder(statementsOf(await newDb.dump())).reverse();
	const [mark] = await newDb.query(`SELECT 1 FROM sqlite_schema WHERE name = '${unfinished}'`);
	if (tables.length && !mark)
		throw new Failed('The new database is not empty. Look at what it holds first');
	if (tables.length) {
		console.log('Throwing away what an earlier try copied');
		await newDb.query(tables.map((name) => `DROP TABLE "${name}";`).join('\n'));
	}
	const { copyFiles, copyAndCompareFiles } = await connectFiles(stage, connection);

	const time = () => Math.round(performance.now() / second);
	console.log('Copying the files while the site is in use');
	await copyFiles();
	const lock = lockOf(await oldDb.dump());
	await newDb.query(`CREATE TABLE IF NOT EXISTS ${unfinished} (id INTEGER PRIMARY KEY)`);

	console.log(`Waiting for uploads at ${time()} s`);
	await oldDb.query(noNewWork);
	const giveUp = Date.now() + 2 * minute;
	while ((await oldDb.query(runningWork(Date.now())))[0].count) {
		if (Date.now() > giveUp) throw new Failed('Someone is still uploading. Try again later');
		await wait(2 * second);
	}
	console.log(`Locking the old database at ${time()} s`);
	await oldDb.query(lock);

	const [before, files] = await Promise.all([oldDb.dump(), copyAndCompareFiles()]);
	await newDb.load(importable(before));
	const [old, copy] = [before, await newDb.dump()].map(statementsOf);
	const wrong = lacking(old, copy) + lacking(copy, old);
	if (wrong) throw new Failed(`${wrong} statements differ between the databases`);
	console.log(`At ${time()} s all ${old.length} statements and ${files} files are the same`);
}

async function settle(stage: string) {
	const { hasMoved, triggers, oldDb, newDb } = await connect(stage);
	if (await hasMoved()) {
		await newDb.query(`DROP TABLE IF EXISTS ${unfinished}`);
		return console.log('The site uses the new database');
	}
	const locks = await triggers();
	if (locks.length)
		await oldDb.query(locks.map((name) => `DROP TRIGGER IF EXISTS "${name}";`).join('\n'));
	console.log('The site uses the old database, which takes changes');
}

const reason = (error: unknown) =>
	error instanceof Failed
		? error.message
		: `Unexpected: ${error instanceof Error ? error.name : ''}`;

if (import.meta.main) {
	const [stage, what] = process.argv.slice(2);
	if ((stage !== 'staging' && stage !== 'production') || (what && what !== 'settle'))
		throw new Error('Use: bun scripts/move-to-asia.ts <staging|production> [settle]');
	const tries = what ? 5 : 1;
	for (let turn = 1; ; turn++) {
		try {
			await (what ? settle : move)(stage);
			process.exit(0);
		} catch (error) {
			console.error(reason(error));
			if (turn === tries) {
				if (what) console.error('THE OLD DATABASE MAY STILL BE LOCKED. Run this step again.');
				process.exit(1);
			}
			await wait(turn * 5 * second);
		}
	}
}
