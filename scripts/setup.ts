import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { parseEnv } from 'node:util';

const current = existsSync('.env') ? readFileSync('.env', 'utf8') : '';
const example = parseEnv(readFileSync('.env.example', 'utf8'));
const missing = Object.keys(example).filter((name) => !(name in parseEnv(current)));

if (missing.length === 0) {
	console.log('.env is complete, nothing changed.');
} else {
	const lines = missing.map((name) =>
		['BETTER_AUTH_SECRET', 'FACE_KEY'].includes(name)
			? `${name}=${randomBytes(32).toString('base64url')}`
			: `${name}=${example[name]}`
	);
	const start = current && !current.endsWith('\n') ? `${current}\n` : current;
	writeFileSync('.env', `${start}${lines.join('\n')}\n`, { mode: 0o600 });
	console.log(`Added to .env: ${missing.join(', ')}`);
}
