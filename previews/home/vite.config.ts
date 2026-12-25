import { fileURLToPath } from 'node:url';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'vite';

export default defineConfig({
	root: fileURLToPath(new URL('.', import.meta.url)),
	base: './',
	plugins: [tailwindcss(), svelte({ configFile: false })],
	build: { outDir: 'dist', emptyOutDir: true, assetsInlineLimit: 0, minify: false }
});
