/** Of the display name. */
export const longestName = 60;

export const shortestUsername = 3;
export const longestUsername = 30;

/** Small English letters, digits, `_`, and single dots that are not at either end. */
export const usernamePattern = '^[a-z0-9_]+(\\.[a-z0-9_]+)*$';

/** Names that could pass for the site or its team. Dots and `_` in between do not get around them. */
const reserved = new Set(
	`about account admin administrator album albums anonymous api auth avatar creasy creasyclub
	creasyphoto creasyphotonext everyone favorite favorites help home login logout me mod moderator
	next null official owner passkey photo photos photoclub privacy root sample samples search
	security settings staff studio superadmin support system team terms undefined user users
	webmaster`.split(/\s+/)
);

export type UsernameProblem = 'characters' | 'short' | 'long' | 'dots' | 'reserved';

/** What is wrong with a username, or undefined. Whether someone else has it is up to the server. */
export function usernameProblem(username: string): UsernameProblem | undefined {
	if (/[^a-z0-9_.]/.test(username)) return 'characters';
	if (username.length < shortestUsername) return 'short';
	if (username.length > longestUsername) return 'long';
	if (!new RegExp(usernamePattern).test(username)) return 'dots';
	if (reserved.has(username.replace(/[._]/g, ''))) return 'reserved';
}
