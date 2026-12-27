import { Renderer, toPlainText } from '@better-svelte-email/server';
import type { Component, ComponentProps } from 'svelte';

const renderer = new Renderer();

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function renderEmail<C extends Component<any>>(email: C, props: ComponentProps<C>) {
	const html = await renderer.render(email, { props });
	return { html, text: toPlainText(html) };
}
