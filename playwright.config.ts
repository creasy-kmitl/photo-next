import { defineConfig } from '@playwright/test';
import { client, people } from './tests/support/fake-creasy';

const fakeCreasy = 'http://localhost:4174/.well-known/openid-configuration';

// Runs against the production build in workerd, not the dev server.
export default defineConfig({
	testDir: 'tests',
	testMatch: '**/*.e2e.ts',
	timeout: 15_000,
	use: { baseURL: 'http://localhost:4173' },
	webServer: [
		{ command: 'bun tests/support/serve-fake-creasy.ts', url: fakeCreasy },
		{
			command: 'bun run build && bun run preview',
			url: 'http://localhost:4173/api/internal/health',
			env: {
				GOOGLE_CLIENT_ID: 'google-client',
				GOOGLE_CLIENT_SECRET: 'google-secret',
				CREASY_CLIENT_ID: client.id,
				CREASY_CLIENT_SECRET: client.secret,
				CREASY_DISCOVERY_URL: fakeCreasy,
				SUPER_ADMIN_EMAIL: people.boss.email
			},
			gracefulShutdown: { signal: 'SIGTERM', timeout: 5000 }
		}
	]
});
