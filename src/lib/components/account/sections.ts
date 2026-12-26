import KeyRoundIcon from '@lucide/svelte/icons/key-round';
import UserRoundIcon from '@lucide/svelte/icons/user-round';
import { m } from '#lib/paraglide/messages.js';

/** The parts of the account page, in the order of its menu. The first one opens by itself. */
export const accountSections = [
	{ id: 'profile', name: m.profile_title, icon: UserRoundIcon },
	{ id: 'sign-in', name: m.sign_in_title, icon: KeyRoundIcon }
] as const;
