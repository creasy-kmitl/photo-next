import type { Me } from '#lib/me.js';
import { m } from '#lib/paraglide/messages.js';

export type Role = Me['role'];

export const roleName: Record<Role, () => string> = {
	user: m.role_user,
	creator: m.role_creator,
	staff: m.role_staff,
	admin: m.role_admin,
	super_admin: m.role_super_admin
};
export const roleCan: Record<Role, () => string> = {
	user: m.role_user_can,
	creator: m.role_creator_can,
	staff: m.role_staff_can,
	admin: m.role_admin_can,
	super_admin: m.role_super_admin_can
};
