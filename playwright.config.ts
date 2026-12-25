import { defineConfig } from '@playwright/test';

// Runs against the production build in workerd, not the dev server.
export default defineConfig({
	testDir: 'tests',
	testMatch: '**/*.e2e.ts',
	use: { baseURL: 'http://localhost:4173' },
	webServer: {
		command: 'bun run build && bun run preview',
		url: 'http://localhost:4173/api/health',
		gracefulShutdown: { signal: 'SIGTERM', timeout: 5000 }
	}
});
