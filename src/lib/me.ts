/** The logged-in person, as the page shows them. */
export type Me = {
	id: string;
	name: string;
	/** Null when it is not verified. */
	email: string | null;
	avatarUrl: string | null;
	role: 'user' | 'creator' | 'staff' | 'admin' | 'super_admin';
	/** Has something to do in the studio, whatever the role is. */
	studio: boolean;
	/** Sees the page to ask for albums of their own in the menu. */
	mayAsk: boolean;
	/** Can only read why, and appeal. */
	suspended: boolean;
};
