// Fills the local database of `bun run dev` with sample albums, or empties it again with --remove.
// It never reaches Cloudflare. Works while the dev server is running.
import { globSync, readFileSync } from 'node:fs';
import { addSamples, removeSamples } from '../samples/albums';
import { createDb } from '../src/lib/server/db';
import { connectLocalD1 } from './local-d1';

type State = { providerMode?: string; attr?: { databaseId?: string } };

const [stateFile] = globSync('.alchemy/state/photo-next/dev_*/Database.json');
const state = stateFile ? (JSON.parse(readFileSync(stateFile, 'utf8')) as State) : undefined;
const id = state?.attr?.databaseId;
if (state?.providerMode !== 'local' || !id) {
	console.error('There is no local database yet. Start `bun run dev` once, then run this again.');
	process.exit(1);
}

const d1 = await connectLocalD1({ id, persist: { directory: '.alchemy/local' } });
const remove = process.argv.includes('--remove');
try {
	await (remove ? removeSamples : addSamples)(createDb(d1.DB));
	console.log(remove ? 'Removed the sample albums.' : 'Added the sample albums.');
} finally {
	await d1.close();
}
