type HealthEnv = Pick<App.Platform['env'], 'DB' | 'FILES'>;

/** Reads D1 and R2, and throws if either one is unreachable. */
export async function checkHealth(env: HealthEnv) {
	await Promise.all([
		env.DB.prepare('select id from album limit 1').all(),
		env.FILES.head('health-check')
	]);
	return { status: 'ok' as const, database: 'ok' as const, storage: 'ok' as const };
}
