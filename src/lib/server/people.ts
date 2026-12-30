import { and, count, desc, eq, exists, gte, inArray, isNotNull, isNull, sql } from 'drizzle-orm';
import { alias, unionAll } from 'drizzle-orm/sqlite-core';
import { HTTPError, NotFound } from 'elysia';
import { canManage, rolesBelow, type Role } from './access';
import type { AuthUser } from './auth';
import type { createDb } from './db';
import { albumLimit, albumsMade, hasAlbumLimit } from './album-limit';
import { appeal, photo, roleChange, roles, suspension, user } from './db/schema';

type Db = ReturnType<typeof createDb>;
type Viewer = Pick<AuthUser, 'id' | 'role' | 'suspendedAt'>;

export const peopleFilters = ['all', 'team', 'suspended', 'appeals'] as const;
export const daysBetweenAppeals = 7;
export const longestReason = 500;
export const longestAppeal = 2000;

export class NotBelowYou extends HTTPError.id('not-allowed', 403) {}
/** Someone else was faster, or the page is old. */
export class PersonChanged extends HTTPError.id('person-changed', 409) {}
export class AppealTooSoon extends HTTPError.id('appeal-too-soon', 409) {}
export class AppealOpen extends HTTPError.id('appeal-open', 409) {}
export class NotSuspended extends HTTPError.id('not-suspended', 409) {}

const present = isNull(user.deletedAt);

/** An appeal counts only for the suspension that it was written about. */
const openAppeal = (db: Db) =>
	db
		.select({ id: appeal.id })
		.from(appeal)
		.where(
			and(
				eq(appeal.userId, user.id),
				eq(appeal.status, 'open'),
				gte(appeal.createdAt, user.suspendedAt)
			)
		);

/** Appeals go to people who could lift the suspension. */
const appealsFor = (db: Db, viewer: Viewer) =>
	and(
		present,
		isNotNull(user.suspendedAt),
		inArray(user.role, rolesBelow(viewer)),
		exists(openAppeal(db))
	);

export async function countAppeals(db: Db, viewer: Viewer) {
	const [{ total }] = await db.select({ total: count() }).from(user).where(appealsFor(db, viewer));
	return total;
}

// An address that is not verified may belong to someone else, so it is never shown.
const email = sql<string | null>`case when ${user.emailVerified} then ${user.email} end`;
const searchText = sql`lower(concat_ws(' ', ${user.name}, '@' || ${user.username}, ${email}))`;
const rank = sql`case ${user.role} ${sql.join(
	roles.map((role, index) => sql`when ${role} then ${sql.raw(String(index))}`),
	sql` `
)} end`;

type Filter = { q?: string; filter?: (typeof peopleFilters)[number]; page?: number };

/** One page of people, the highest role first and then the newest. */
export async function listPeople(
	db: Db,
	viewer: Viewer,
	{ q = '', filter = 'all', page = 1 }: Filter
) {
	const limit = 30;
	const words = q.toLowerCase().split(/\s+/).filter(Boolean);
	const matches = and(
		present,
		filter === 'team' ? sql`${user.role} <> 'user'` : undefined,
		filter === 'suspended' ? isNotNull(user.suspendedAt) : undefined,
		filter === 'appeals' ? appealsFor(db, viewer) : undefined,
		...words.map((word) => sql`instr(${searchText}, ${word}) > 0`)
	);
	const [people, [{ total }]] = await Promise.all([
		db
			.select({
				id: user.id,
				name: user.name,
				username: user.username,
				avatarUrl: user.image,
				role: user.role,
				suspended: sql`${user.suspendedAt} is not null`.mapWith(Boolean)
			})
			.from(user)
			.where(matches)
			.orderBy(desc(rank), desc(user.createdAt), desc(user.id))
			.limit(limit)
			.offset((page - 1) * limit),
		db.select({ total: count() }).from(user).where(matches)
	]);
	return { people, total, pages: Math.ceil(total / limit) };
}

const actor = alias(user, 'actor');
const target = alias(user, 'target');

/** What happened to people, or to one of them, the last first. */
export async function listHistory(
	db: Db,
	{ person, page = 1, limit = 30 }: { person?: string; page?: number; limit?: number }
) {
	const nothing = sql<string | null>`null`;
	const entries = unionAll(
		db
			.select({
				id: roleChange.id,
				at: roleChange.createdAt,
				kind: sql<'role' | 'suspended' | 'lifted' | 'refused'>`'role'`.as('kind'),
				personId: sql<string>`${roleChange.userId}`.as('person_id'),
				actorId: sql<string | null>`${roleChange.changedBy}`.as('actor_id'),
				from: sql<Role | null>`${roleChange.fromRole}`.as('from_role'),
				to: sql<Role | null>`${roleChange.toRole}`.as('to_role'),
				reason: nothing.as('reason')
			})
			.from(roleChange)
			.where(person ? eq(roleChange.userId, person) : undefined),
		db
			.select({
				id: suspension.id,
				at: suspension.createdAt,
				kind: sql<'suspended'>`'suspended'`.as('kind'),
				personId: sql<string>`${suspension.userId}`.as('person_id'),
				actorId: sql<string | null>`${suspension.suspendedBy}`.as('actor_id'),
				from: sql<Role | null>`null`.as('from_role'),
				to: sql<Role | null>`null`.as('to_role'),
				reason: sql<string | null>`${suspension.reason}`.as('reason')
			})
			.from(suspension)
			.where(person ? eq(suspension.userId, person) : undefined),
		db
			.select({
				id: sql<string>`${suspension.id} || '-lifted'`.as('id'),
				at: sql<Date>`${suspension.liftedAt}`.as('created_at'),
				kind: sql<'lifted'>`'lifted'`.as('kind'),
				personId: sql<string>`${suspension.userId}`.as('person_id'),
				actorId: sql<string | null>`${suspension.liftedBy}`.as('actor_id'),
				from: sql<Role | null>`null`.as('from_role'),
				to: sql<Role | null>`null`.as('to_role'),
				reason: nothing.as('reason')
			})
			.from(suspension)
			.where(
				and(isNotNull(suspension.liftedAt), person ? eq(suspension.userId, person) : undefined)
			),
		db
			.select({
				id: appeal.id,
				at: sql<Date>`${appeal.reviewedAt}`.as('created_at'),
				kind: sql<'refused'>`'refused'`.as('kind'),
				personId: sql<string>`${appeal.userId}`.as('person_id'),
				actorId: sql<string | null>`${appeal.reviewedBy}`.as('actor_id'),
				from: sql<Role | null>`null`.as('from_role'),
				to: sql<Role | null>`null`.as('to_role'),
				reason: sql<string | null>`${appeal.reviewNote}`.as('reason')
			})
			.from(appeal)
			.where(and(eq(appeal.status, 'rejected'), person ? eq(appeal.userId, person) : undefined))
	).as('entries');

	const [rows, [{ total }]] = await Promise.all([
		db
			.select({
				id: entries.id,
				at: entries.at,
				kind: entries.kind,
				person: { id: entries.personId, name: target.name },
				by: actor.name,
				from: entries.from,
				to: entries.to,
				reason: entries.reason
			})
			.from(entries)
			.innerJoin(target, eq(target.id, entries.personId))
			.leftJoin(actor, eq(actor.id, entries.actorId))
			.orderBy(desc(entries.at), desc(entries.id))
			.limit(limit)
			.offset((page - 1) * limit),
		db.select({ total: count() }).from(entries)
	]);
	return {
		entries: rows.map(({ at, ...row }) => ({ ...row, at: at.toISOString() })),
		total,
		pages: Math.ceil(total / limit)
	};
}

/** Why someone is suspended, and the last they said about it. Null when they are not. */
export async function readSuspension(db: Db, userId: string, suspendedAt: Date | null | undefined) {
	if (!suspendedAt) return null;
	const [reasons, appeals] = await Promise.all([
		db
			.select({ reason: suspension.reason, by: actor.name })
			.from(suspension)
			.innerJoin(actor, eq(actor.id, suspension.suspendedBy))
			.where(and(eq(suspension.userId, userId), eq(suspension.createdAt, suspendedAt))),
		db
			.select({
				message: appeal.message,
				status: appeal.status,
				at: appeal.createdAt,
				answer: appeal.reviewNote,
				answeredAt: appeal.reviewedAt
			})
			.from(appeal)
			.where(and(eq(appeal.userId, userId), gte(appeal.createdAt, suspendedAt)))
			.orderBy(desc(appeal.createdAt))
			.limit(1)
	]);
	const why = reasons.at(0);
	const last = appeals.at(0);
	return {
		at: suspendedAt.toISOString(),
		// Both are missing when it was done in the database.
		reason: why?.reason ?? null,
		by: why?.by ?? null,
		appeal: last
			? {
					message: last.message,
					at: last.at.toISOString(),
					open: last.status === 'open',
					answer: last.answer,
					answeredAt: last.answeredAt?.toISOString() ?? null,
					nextAt: last.answeredAt ? nextAppeal(last.answeredAt).toISOString() : null
				}
			: null
	};
}
export type Suspension = NonNullable<Awaited<ReturnType<typeof readSuspension>>>;

const nextAppeal = (answered: Date) =>
	new Date(answered.getTime() + daysBetweenAppeals * 24 * 60 * 60 * 1000);

/** Everything the studio shows about one person. */
export async function getPerson(db: Db, viewer: Viewer, id: string) {
	const [found] = await db
		.select({
			id: user.id,
			name: user.name,
			username: user.username,
			avatarUrl: user.image,
			email,
			role: user.role,
			joined: user.createdAt,
			suspendedAt: user.suspendedAt,
			made: albumsMade(db),
			limit: albumLimit,
			photos: sql<number>`(select count(*) from ${photo} where ${photo.uploadedBy} = ${user.id} and ${photo.status} = 'ready')`
		})
		.from(user)
		.where(and(eq(user.id, id), present));
	if (!found) return;
	const { joined, suspendedAt, made, limit, ...person } = found;
	const [suspension, history] = await Promise.all([
		readSuspension(db, id, suspendedAt),
		listHistory(db, { person: id, limit: 50 })
	]);
	const manage = canManage(viewer, person);
	return {
		...person,
		joinedAt: joined.toISOString(),
		isYou: viewer.id === id,
		canSuspend: manage,
		/** Null for people who may make none, or as many as they like. */
		albums: hasAlbumLimit(person) ? { made, limit, canChange: manage } : null,
		/** Not while suspended, so that lifting it gives back what the person had. */
		roles: manage && !suspension ? rolesBelow(viewer) : [],
		suspension,
		history: history.entries
	};
}

/** The person, if the viewer may change anything about them. */
async function managed(db: Db, viewer: Viewer, id: string) {
	const [person] = await db
		.select({ id: user.id, role: user.role, suspendedAt: user.suspendedAt })
		.from(user)
		.where(and(eq(user.id, id), present));
	if (!person) throw new NotFound();
	if (!canManage(viewer, person)) throw new NotBelowYou();
	return person;
}

// The changes below go in one batch, which is one transaction. Each statement checks again what
// `managed` saw, so that two people at once cannot both change the same person.

export async function setRole(db: Db, viewer: Viewer, id: string, role: Role) {
	const person = await managed(db, viewer, id);
	if (!rolesBelow(viewer).includes(role)) throw new NotBelowYou();
	if (person.suspendedAt) throw new PersonChanged();
	if (person.role === role) return;
	const same = and(eq(user.id, id), eq(user.role, person.role), isNull(user.suspendedAt), present);
	const [, changed] = await db.batch([
		db.insert(roleChange).select(
			db
				.select({
					id: sql<string>`${crypto.randomUUID()}`.as('id'),
					userId: sql<string>`${user.id}`.as('user_id'),
					fromRole: sql<Role>`${user.role}`.as('from_role'),
					toRole: sql<Role>`${role}`.as('to_role'),
					changedBy: sql<string>`${viewer.id}`.as('changed_by'),
					createdAt: sql<Date>`${Date.now()}`.as('created_at')
				})
				.from(user)
				.where(same)
		),
		db.update(user).set({ role }).where(same).returning({ id: user.id })
	]);
	if (!changed.length) throw new PersonChanged();
}

/** How many albums this person may have. Those they made stay, also when there are more. */
export async function setAlbumLimit(db: Db, viewer: Viewer, id: string, albums: number) {
	const { role } = await managed(db, viewer, id);
	const changed = await db
		.update(user)
		.set({ albumLimit: albums })
		.where(and(eq(user.id, id), eq(user.role, role), present))
		.returning({ id: user.id });
	if (!changed.length) throw new PersonChanged();
}

export async function suspend(db: Db, viewer: Viewer, id: string, reason: string) {
	const person = await managed(db, viewer, id);
	const now = new Date();
	const same = and(eq(user.id, id), eq(user.role, person.role), isNull(user.suspendedAt), present);
	const isSame = exists(db.select({ id: user.id }).from(user).where(same));
	const [, , , changed] = await db.batch([
		// Left over when the last one was lifted in the database.
		db
			.update(suspension)
			.set({ liftedAt: now })
			.where(and(eq(suspension.userId, id), isNull(suspension.liftedAt), isSame)),
		db
			.update(appeal)
			.set({ status: 'approved', reviewedAt: now })
			.where(and(eq(appeal.userId, id), eq(appeal.status, 'open'), isSame)),
		db.insert(suspension).select(
			db
				.select({
					id: sql<string>`${crypto.randomUUID()}`.as('id'),
					userId: sql<string>`${user.id}`.as('user_id'),
					reason: sql<string>`${reason.trim()}`.as('reason'),
					suspendedBy: sql<string>`${viewer.id}`.as('suspended_by'),
					liftedBy: sql<null>`null`.as('lifted_by'),
					liftedAt: sql<null>`null`.as('lifted_at'),
					createdAt: sql<Date>`${now.getTime()}`.as('created_at')
				})
				.from(user)
				.where(same)
		),
		db.update(user).set({ suspendedAt: now }).where(same).returning({ id: user.id })
	]);
	if (!changed.length) throw new PersonChanged();
}

/** Also answers the open appeal with yes. */
export async function lift(db: Db, viewer: Viewer, id: string) {
	await managed(db, viewer, id);
	const now = new Date();
	const [changed] = await db.batch([
		db
			.update(user)
			.set({ suspendedAt: null })
			.where(and(eq(user.id, id), isNotNull(user.suspendedAt), present))
			.returning({ id: user.id }),
		db
			.update(suspension)
			.set({ liftedAt: now, liftedBy: viewer.id })
			.where(and(eq(suspension.userId, id), isNull(suspension.liftedAt))),
		db
			.update(appeal)
			.set({ status: 'approved', reviewedBy: viewer.id, reviewedAt: now })
			.where(and(eq(appeal.userId, id), eq(appeal.status, 'open')))
	]);
	if (!changed.length) throw new PersonChanged();
}

/** The person stays suspended, and may appeal again after some days. */
export async function refuseAppeal(db: Db, viewer: Viewer, id: string, reason: string) {
	const { suspendedAt } = await managed(db, viewer, id);
	if (!suspendedAt) throw new PersonChanged();
	const changed = await db
		.update(appeal)
		.set({
			status: 'rejected',
			reviewedBy: viewer.id,
			reviewNote: reason.trim(),
			reviewedAt: new Date()
		})
		.where(
			and(eq(appeal.userId, id), eq(appeal.status, 'open'), gte(appeal.createdAt, suspendedAt))
		)
		.returning({ id: appeal.id });
	if (!changed.length) throw new PersonChanged();
}

/** Asks for the suspension of this person to be lifted. */
export async function sendAppeal(db: Db, person: Viewer, message: string) {
	const { suspendedAt } = person;
	if (!suspendedAt) throw new NotSuspended();
	const last = (await readSuspension(db, person.id, suspendedAt))?.appeal;
	if (last?.open) throw new AppealOpen();
	if (last?.nextAt && new Date(last.nextAt) > new Date()) throw new AppealTooSoon();
	const [, made] = await db.batch([
		// Left over when an earlier suspension was lifted in the database.
		db
			.update(appeal)
			.set({ status: 'approved', reviewedAt: new Date() })
			.where(
				and(
					eq(appeal.userId, person.id),
					eq(appeal.status, 'open'),
					sql`${appeal.createdAt} < ${suspendedAt.getTime()}`
				)
			),
		db
			.insert(appeal)
			.values({ id: crypto.randomUUID(), userId: person.id, message: message.trim() })
			// The database allows one open appeal, also when two are sent at once.
			.onConflictDoNothing()
			.returning({ id: appeal.id })
	]);
	if (!made.length) throw new AppealOpen();
}
