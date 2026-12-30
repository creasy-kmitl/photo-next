import HistoryIcon from '@lucide/svelte/icons/history';
import InboxIcon from '@lucide/svelte/icons/inbox';
import ImagesIcon from '@lucide/svelte/icons/images';
import MessageSquareIcon from '@lucide/svelte/icons/message-square';
import TagIcon from '@lucide/svelte/icons/tag';
import UsersIcon from '@lucide/svelte/icons/users';
import { m } from '#lib/paraglide/messages.js';

/** The parts of the studio, in the order of its menu. Staff have only the first. */
export const studioSections = [
	{ path: '/studio/albums', name: m.studio_albums, icon: ImagesIcon },
	{ path: '/studio/members', name: m.studio_members, icon: UsersIcon },
	{ path: '/studio/requests', name: m.studio_requests, icon: InboxIcon },
	{ path: '/studio/appeals', name: m.studio_appeals, icon: MessageSquareIcon },
	{ path: '/studio/labels', name: m.studio_labels, icon: TagIcon },
	{ path: '/studio/history', name: m.studio_history, icon: HistoryIcon }
] as const;
