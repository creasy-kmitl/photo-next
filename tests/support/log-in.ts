import { expect, type Page } from '@playwright/test';

/** On the login page. `person` is a name in fake-creasy.ts, or `cancel`. */
export async function logInWithCreasy(page: Page, person: string) {
	await page.getByRole('checkbox', { name: 'รับทราบ' }).check();
	await page.getByRole('button', { name: 'ใช้บัญชี Creasy' }).click();
	await page.getByRole('link', { name: person, exact: true }).click();
	// SvelteKit adds this once the page has started. A click or a file before that is lost.
	await expect(page.locator('#svelte-announcer')).toBeAttached();
}
