/** What people type to confirm that they want to delete their account. */
export const deleteWord = (person: { username?: string | null; name: string }) =>
	person.username || person.name.trim() || 'delete';
