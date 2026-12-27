import { createDb } from './db';

type HealthEnv = Pick<App.Platform['env'], 'DB' | 'FILES'>;

/** Reads D1 and R2, and throws if either one is unreachable. */
export async function checkHealth(env: HealthEnv) {
	const [row] = await Promise.all([
		createDb(env.DB).query.setupCheck.findFirst(),
		env.FILES.head('setup-check')
	]);
	if (!row) throw new Error('The setup_check row is missing. Did the migrations run?');
	return { status: 'ok' as const, database: row.message, storage: 'ok' as const };
}
