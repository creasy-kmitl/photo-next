import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';

if (existsSync('.env')) {
	console.log('.env already exists, nothing changed.');
} else {
	const secret = randomBytes(32).toString('base64url');
	const env = readFileSync('.env.example', 'utf8')
		.replace(/^#.*\n/, '')
		.replace('BETTER_AUTH_SECRET=', `BETTER_AUTH_SECRET=${secret}`);
	writeFileSync('.env', env, { mode: 0o600 });
	console.log('Created .env with a new local secret.');
}
