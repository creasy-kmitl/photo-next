import type { Component, ComponentProps } from 'svelte';
import { siteName } from '../../site-name';
import { getEnv } from '../env';
import { renderEmail } from './render';
import { emailSender } from './sender';

const from = { email: emailSender, name: siteName };

/** Sends one email for each address, so that nobody sees the others. */
export async function sendEmail<
	// oxlint-disable-next-line typescript/no-explicit-any -- any component can be an email
	C extends Component<any>
>(to: string[], subject: string, email: C, props: ComponentProps<C>) {
	const { EMAIL } = getEnv();
	const body = await renderEmail(email, props);
	const sent = await Promise.allSettled(to.map((to) => EMAIL.send({ from, to, subject, ...body })));
	for (const result of sent)
		// Without the address, which would be kept in the logs.
		if (result.status === 'rejected') console.error('An email was not sent', result.reason);
}
