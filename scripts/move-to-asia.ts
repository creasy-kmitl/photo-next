// Moves the database and the files of one stage from the west of the United States to Asia, before
// the deploy that starts to use them there: bun scripts/move-to-asia.ts <stage>
//
// It runs in CI and does its work once: after that, it sees that the old database is marked and
// stops. From the lock until the end of the deploy, people can look at the site but change nothing.
// The old database and files stay as they are. When anything goes wrong, the lock is taken off again
// and the deploy does not start. The logs are public, so nothing from a row may be printed.
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtempSync, writeFileSync } from 'node:fs';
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
	status?: string;
	error?: string;
	at_bookmark?: string;
	filename?: string;
	upload_url?: string;
	result?: { signed_url?: string };
};

const marker = 'moved_to_asia';

/** Every statement of a dump, without the lock. A value may hold line breaks, so it cannot go by lines. */
export const statementsOf = (dump: string) =>
	dump
		.split(/^(?=(?:PRAGMA|CREATE|INSERT INTO|DELETE FROM) )/m)
		.map((statement) => statement.trim())
		.filter((statement) => statement && !statement.startsWith('CREATE TRIGGER "moved_'));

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

/**
 * A dump in an order that D1 can import. It saves in parts, so a row must come after those that it
 * refers to, and D1 exports the tables in the order in which they were made.
 */
export function importable(dump: string) {
	const statements = statementsOf(dump);
	const tables = tablesOf(statements);
	const order: string[] = [];
	const add = (table: string, from: string[] = []) => {
		if (from.includes(table)) throw new Error(`Tables refer to each other: ${from.join(', ')}`);
		if (order.includes(table)) return;
		// A table may refer to itself.
		for (const other of tables.get(table) ?? []) if (other !== table) add(other, [...from, table]);
		order.push(table);
	};
	for (const table of tables.keys()) add(table);
	const rows = new Map<string, string[]>(order.map((table) => [table, []]));
	const rest: string[] = [];
	for (const statement of statements) {
		const [, table] = /^INSERT INTO "(\w+)"/.exec(statement) ?? [];
		(rows.get(table) ?? rest).push(statement);
	}
	return [...rest, ...[...rows.values()].flat()].join('\n') + '\n';
}

const triggersOf = (dump: string) =>
	[...tablesOf(statementsOf(dump)).keys()].flatMap((table) =>
		['INSERT', 'UPDATE', 'DELETE'].map((change) => ({
			table,
			change,
			name: `moved_${table}_${change}`
		}))
	);
/** Refuses every change of a row. Reading goes on. */
export const lockOf = (dump: string) =>
	triggersOf(dump)
		.map(
			({ table, change, name }) =>
				`CREATE TRIGGER IF NOT EXISTS "${name}" BEFORE ${change} ON "${table}" BEGIN SELECT RAISE(ABORT, 'This database has moved'); END;`
		)
		.join('\n');

/** How many statements only one of two dumps has. */
export function differences(a: string, b: string) {
	const counts = new Map<string, number>();
	for (const statement of statementsOf(a)) counts.set(statement, (counts.get(statement) ?? 0) + 1);
	for (const statement of statementsOf(b)) counts.set(statement, (counts.get(statement) ?? 0) - 1);
	return [...counts.values()].reduce((sum, count) => sum + Math.abs(count), 0);
}

async function move(stage: string) {
	const { CLOUDFLARE_ACCOUNT_ID: account, CLOUDFLARE_API_TOKEN: token } = process.env;
	if (!account || !token)
		throw new Error('CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_API_TOKEN are missing');

	async function api<T>(what: string, path: string, body?: object) {
		const answer = await fetch(`https://api.cloudflare.com/client/v4/accounts/${account}${path}`, {
			method: body ? 'POST' : 'GET',
			headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
			body: body && JSON.stringify(body)
		});
		const {
			success,
			errors,
			...rest
		}: {
			success: boolean;
			errors: { code: number }[];
			result: T;
			result_info?: { cursor?: string };
		} = await answer.json();
		// Only the codes, because a message could quote a value.
		if (!success)
			throw new Error(`${what}: ${answer.status}, ${errors.map(({ code }) => code).join(', ')}`);
		return rest;
	}

	/** The one whose name fits. */
	function only<T extends { name: string }>(
		all: T[],
		fits: (name: string) => boolean,
		what: string
	) {
		const found = all.filter(({ name }) => fits(name));
		if (found.length !== 1) throw new Error(`Found ${found.length} instead of 1: ${what}`);
		return found[0];
	}
	type Database = { uuid: string; name: string };
	const { result: databases } = await api<Database[]>('Databases', '/d1/database?per_page=1000');
	const { result: bucketList } = await api<{ buckets: { name: string }[] }>(
		'Buckets',
		'/r2/buckets?per_page=1000&name_contains=photo-next'
	);
	const [oldDb, newDb] = [
		only(databases, (name) => name.startsWith(`photo-next-Database-${stage}-`), 'old database')
			.uuid,
		only(databases, (name) => name === `photo-next-asia-database-${stage}`, 'new database').uuid
	];
	const [oldFiles, newFiles] = [
		only(bucketList.buckets, (name) => name.startsWith(`photo-next-files-${stage}-`), 'old files')
			.name,
		only(bucketList.buckets, (name) => name === `photo-next-asia-files-${stage}`, 'new files').name
	];

	const query = async (id: string, sql: string) =>
		(await api<{ results: Row[] }[]>('Query', `/d1/database/${id}/query`, { sql })).result[0]
			.results;
	const tables = (id: string, name = '%') =>
		query(
			id,
			`SELECT name FROM sqlite_schema WHERE type = 'table' AND name LIKE '${name}' AND name NOT LIKE '\\_cf\\_%' ESCAPE '\\' AND name NOT LIKE 'sqlite\\_%' ESCAPE '\\'`
		);

	/** Asks again until D1 is done. */
	async function finish(
		what: string,
		id: string,
		first: Step,
		next: (bookmark?: string) => object
	) {
		let step = first;
		while (step.status !== 'complete') {
			// Asked just after the end, D1 says this. The comparison shows whether the rows are there.
			if (step.error?.startsWith('Not currently importing')) break;
			if (step.status === 'error')
				throw new Error(`${what} failed: ${/SQLITE_\w+/.exec(step.error ?? '')?.[0] ?? 'no code'}`);
			await new Promise((resolve) => setTimeout(resolve, 500));
			step = (await api<Step>(what, `/d1/database/${id}/${what}`, next(step.at_bookmark))).result;
		}
		return step;
	}
	async function dump(id: string) {
		const ask = (current_bookmark?: string) => ({ output_format: 'polling', current_bookmark });
		const first = await api<Step>('export', `/d1/database/${id}/export`, ask());
		const { result } = await finish('export', id, first.result, ask);
		const answer = await fetch(result!.signed_url!);
		if (!answer.ok) throw new Error(`The dump cannot be read: ${answer.status}`);
		return answer.text();
	}
	async function load(id: string, sql: string) {
		const etag = createHash('md5').update(sql).digest('hex');
		const path = `/d1/database/${id}/import`;
		let { result: step } = await api<Step>('import', path, { action: 'init', etag });
		if (step.upload_url) {
			const sent = await fetch(step.upload_url, { method: 'PUT', body: sql });
			if (!sent.ok) throw new Error(`The dump cannot be sent: ${sent.status}`);
			const { filename } = step;
			step = (await api<Step>('import', path, { action: 'ingest', etag, filename })).result;
		}
		await finish('import', id, step, (current_bookmark) => ({ action: 'poll', current_bookmark }));
	}

	// R2 takes the token of this deploy as an S3 key, and copies by itself: no file comes through here.
	const { result: key } = await api<{ id: string }>('Token', '/tokens/verify');
	const config = join(mkdtempSync(join(tmpdir(), 'aws-')), 'config');
	writeFileSync(
		config,
		'[default]\nregion = auto\ns3 =\n  max_concurrent_requests = 64\n  max_queue_size = 10000\n  multipart_threshold = 100MB\n'
	);
	function copyFiles() {
		const { status } = spawnSync(
			'aws',
			[
				...['s3', 'sync', `s3://${oldFiles}`, `s3://${newFiles}`, '--delete', '--only-show-errors'],
				...['--endpoint-url', `https://${account}.r2.cloudflarestorage.com`]
			],
			{
				stdio: 'inherit',
				env: {
					PATH: process.env.PATH,
					AWS_CONFIG_FILE: config,
					AWS_ACCESS_KEY_ID: key.id,
					AWS_SECRET_ACCESS_KEY: createHash('sha256').update(token!).digest('hex')
				}
			}
		);
		if (status !== 0) throw new Error('The files were not copied');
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
			copyFiles();
			const [before, after] = await Promise.all([listFiles(oldFiles), listFiles(newFiles)]);
			const wrong = [...before].filter(([name, facts]) => after.get(name) !== facts).length;
			const extra = [...after.keys()].filter((name) => !before.has(name)).length;
			if (!wrong && !extra) return before.size;
			if (turn === 3)
				throw new Error(`${wrong} files are missing or differ, ${extra} are too many`);
		}
	}

	if ((await tables(oldDb, marker)).length) return console.log('Moved before. Nothing to do.');

	const time = () => Math.round(performance.now() / 1000);
	console.log('Copying the files while the site is in use');
	copyFiles();
	const plan = await dump(oldDb);
	console.log(`Locking the old database at ${time()} s`);
	try {
		if ((await tables(newDb)).length)
			throw new Error('The new database is not empty. Look at it first');
		await query(oldDb, lockOf(plan));
		const [before, files] = await Promise.all([dump(oldDb), copyAndCompareFiles()]);
		await load(newDb, importable(before));
		const wrong = differences(before, await dump(newDb));
		if (wrong) throw new Error(`${wrong} statements differ between the databases`);
		await query(oldDb, `CREATE TABLE ${marker} (id INTEGER PRIMARY KEY)`);
		console.log(
			`At ${time()} s all ${statementsOf(before).length} statements and ${files} files are the same`
		);
	} catch (error) {
		const names = triggersOf(plan).map(({ name }) => `DROP TRIGGER IF EXISTS "${name}";`);
		// Without the mark too, or the next deploy would leave out what changes from now on.
		await query(oldDb, [`DROP TABLE IF EXISTS ${marker};`, ...names].join('\n'));
		console.error('The old database takes changes again');
		throw error;
	}
}

if (import.meta.main) {
	const [stage] = process.argv.slice(2);
	if (stage !== 'staging' && stage !== 'production') throw new Error('Which stage?');
	await move(stage);
}
