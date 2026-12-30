import { expect, test } from 'vitest';
import NewRequest from './new-request.svelte';
import { renderEmail } from './render';

test('renders a Svelte email as HTML with inline styles and as plain text', async () => {
	const { html, text } = await renderEmail(NewRequest, {
		more: false,
		name: '<b>ครีซซี่</b>',
		email: 'creasy@kmitl.ac.th',
		team: 'ชมรมถ่ายภาพ',
		purpose: 'งานเปิดโลกชมรม',
		albums: 2,
		link: 'https://example.com/studio/requests'
	});

	expect(html).toContain('<html id="__better-svelte-email" lang="th"');
	expect(html).toMatch(/<h1 style="[^"]*font-size/);
	expect(html).not.toContain('class=');
	expect(html).not.toContain('<b>');
	expect(text).toContain('ครีซซี่');
	expect(text).toContain('2 อัลบั้ม');
	expect(text).toContain('https://example.com/studio/requests');
});
