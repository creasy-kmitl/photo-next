import { paraglideVitePlugin } from '@inlang/paraglide-js';
import { aot } from 'elysia/plugin/aot/vite';
import { defineConfig } from 'vitest/config';
import { playwright } from '@vitest/browser-playwright';
import tailwindcss from '@tailwindcss/vite';
import { sveltekit } from '@sveltejs/kit/vite';
import sirv from 'sirv';

export default defineConfig({
	plugins: [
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
