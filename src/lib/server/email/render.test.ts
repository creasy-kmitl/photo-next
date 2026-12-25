import { expect, test } from 'vitest';
import { renderEmail } from './render';
import SetupCheck from './setup-check.svelte';

test('renders a Svelte email as HTML with inline styles and as plain text', async () => {
	const { html, text } = await renderEmail(SetupCheck, { name: 'ครีซซี่' });

	expect(html).toContain('<html id="__better-svelte-email" lang="th"');
	expect(html).toMatch(/<h1 style="[^"]*font-size/);
	expect(html).not.toContain('class=');
	expect(text).toContain('สวัสดี ครีซซี่');
});
