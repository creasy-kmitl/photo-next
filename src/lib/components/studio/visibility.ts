import EyeOffIcon from '@lucide/svelte/icons/eye-off';
import GlobeIcon from '@lucide/svelte/icons/globe';
import LinkIcon from '@lucide/svelte/icons/link';
import { m } from '#lib/paraglide/messages.js';
import type { Visibility } from './types';

export const visibilities = [
	{ value: 'hide', name: m.visibility_hide, hint: m.visibility_hide_hint, Icon: EyeOffIcon },
	{ value: 'unlist', name: m.visibility_unlist, hint: m.visibility_unlist_hint, Icon: LinkIcon },
	{ value: 'publish', name: m.visibility_publish, hint: m.visibility_publish_hint, Icon: GlobeIcon }
] as const;

export const visibilityOf = (value: Visibility) =>
	visibilities.find((option) => option.value === value) ?? visibilities[0];
