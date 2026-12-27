/** The logged-in person, as the page shows them. */
export type Me = {
	name: string;
	/** Null when it is not verified. */
	email: string | null;
	avatarUrl: string | null;
	role: 'user' | 'staff' | 'admin' | 'super_admin';
};
