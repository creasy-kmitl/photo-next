import { createRequire } from 'node:module';
import { paraglideVitePlugin } from '@inlang/paraglide-js';
import { aot } from 'elysia/plugin/aot/vite';
import { defineConfig } from 'vitest/config';
import { playwright } from '@vitest/browser-playwright';
import tailwindcss from '@tailwindcss/vite';
import { sveltekit } from '@sveltejs/kit/vite';
import sirv from 'sirv';
import type { Plugin } from 'vite';

const wasmPath = createRequire(import.meta.url).resolve;
const wasmPrefix = '\0wasm-file:';
/**
 * Workers only take WebAssembly that is deployed as a file of its own. The build leaves the import
 * for Alchemy, which adds the file. The dev server and the tests run in Node, and open it themselves.
 */
const wasmFiles: Plugin = {
	name: 'wasm-files',
	enforce: 'pre',
	resolveId(id) {
		if (id.startsWith(wasmPrefix)) return id;
		if (!id.endsWith('.wasm')) return;
		return this.environment.mode === 'build'
			? { id: wasmPath(id), external: true }
			: wasmPrefix + id;
	},
	load(id) {
		if (!id.startsWith(wasmPrefix)) return;
		const path = JSON.stringify(wasmPath(id.slice(wasmPrefix.length)));
		return `import { readFileSync } from 'node:fs';
export default new WebAssembly.Module(readFileSync(${path}));`;
	}
};

/** Only a warning otherwise. A site without its texts was deployed that way, and no page opened. */
const nothingMissing: Plugin = {
	name: 'nothing-missing',
	onLog(_, log) {
		if (log.code === 'IMPORT_IS_UNDEFINED') this.error(log);
	}
};

export default defineConfig({
	plugins: [
		wasmFiles,
		nothingMissing,
		// Pictures and logos of the sample albums. Only the dev server has them, not the build.
		{
			name: 'sample-photos',
			configureServer: ({ middlewares }) =>
				void middlewares.use('/samples', sirv('samples', { dev: true, extensions: [] }))
		},
		tailwindcss(),
		// Workers refuse to compile code during a request, so routes are compiled at build time.
		{
			...aot('src/lib/server/api/index.ts', { target: 'workerd' }),
			applyToEnvironment: ({ name }) => name === 'ssr'
		},
		sveltekit({
			compilerOptions: {
				// Force runes mode for the project, except for libraries. Can be removed in svelte 6.
				runes: ({ filename }) =>
					filename.split(/[/\\]/).includes('node_modules') ? undefined : true
			}
		}),

		paraglideVitePlugin({
			project: './project.inlang',
			outdir: './src/lib/paraglide',
			strategy: ['cookie', 'baseLocale'],
			emitTsDeclarations: true,
			// The same files in dev and build, so a build does not break a running dev server.
			outputStructure: 'message-modules'
		})
	],
	test: {
		expect: { requireAssertions: true },
		projects: [
			{
				extends: './vite.config.ts',
				test: {
					name: 'client',
					browser: {
						enabled: true,
						provider: playwright(),
						instances: [{ browser: 'chromium', headless: true }]
					},
					include: ['src/**/*.svelte.{test,spec}.{js,ts}'],
					exclude: ['src/lib/server/**']
				}
			},

			{
				extends: './vite.config.ts',
				test: {
					name: 'server',
					environment: 'node',
					include: ['src/**/*.{test,spec}.{js,ts}'],
					exclude: ['src/**/*.svelte.{test,spec}.{js,ts}']
				}
			}
		]
	}
});
