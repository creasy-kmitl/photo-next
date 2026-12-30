import { error } from '@sveltejs/kit';
import { hasStudio, type Person } from './album-access';
import { createDb } from './db';

/**
 * The person to show the studio to. Null for visitors, who are asked to log in. For people who may not
 * make albums and were invited to none, there is no such page.
 */
export async function studioPerson<T extends Person>(
	{ user }: { user: T | null },
	platform: App.Platform | undefined
) {
	if (user && !(await hasStudio(createDb(platform!.env.DB), user))) error(404);
	return user;
}
