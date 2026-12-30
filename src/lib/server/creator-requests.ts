// People of KMITL ask to make albums of their own, and admins answer.
import { and, asc, count, desc, eq, exists, inArray, isNull, sql } from 'drizzle-orm';
import { alias } from 'drizzle-orm/sqlite-core';
import { HTTPError, NotFound } from 'elysia';
import { albumLimit, albumsMade, hasAlbumLimit, readAlbumLimit } from './album-limit';
import type { AuthUser } from './auth';
import type { createDb } from './db';
import { creatorRequest, roleChange, user } from './db/schema';
import NewRequest from './email/new-request.svelte';
import { sendEmail } from './email/send';
import { afterwards, getEnv } from './env';
import { PersonChanged } from './people';

type Db = ReturnType<typeof createDb>;
type Asker = Pick<AuthUser, 'id' | 'name' | 'role' | 'suspendedAt' | 'email' | 'emailVerified'>;

export const requestFilters = ['open', 'approved', 'rejected'] as const;

/** The role or the email of this person does not allow asking. */
export class CannotAsk extends HTTPError.id('cannot-ask', 403) {}
/** They may have this many albums already. */
export class NotMore extends HTTPError.id('not-more', 422) {}
export class RequestOpen extends HTTPError.id('request-open', 409) {}

/** Only addresses of the institute itself, once they are verified. */
export const isKmitl = ({ email, emailVerified }: Pick<AuthUser, 'email' | 'emailVerified'>) =>
	emailVerified && email.toLowerCase().endsWith('@kmitl.ac.th');

/** Whether this person may ask to make albums of their own, or to make more of them. */
export const mayAsk = (person: Asker) =>
	person.role === 'user' ? !person.suspendedAt && isKmitl(person) : hasAlbumLimit(person);

/** The last request of this person, or null. */
export async function lastRequest(db: Db, userId: string) {
	const [last] = await db
		.select({
			team: creatorRequest.team,
			purpose: creatorRequest.purpose,
			albums: creatorRequest.albums,
			status: creatorRequest.status,
			at: creatorRequest.createdAt,
			answer: creatorRequest.reviewNote
		})
		.from(creatorRequest)
		.where(eq(creatorRequest.userId, userId))
		.orderBy(desc(creatorRequest.createdAt))
		.limit(1);
	return last ? { ...last, at: last.at.toISOString() } : null;
}

type Wish = { team: string; purpose: string; albums: number };

export async function sendRequest(db: Db, person: Asker, { team, purpose, albums }: Wish) {
	if (!mayAsk(person)) throw new CannotAsk();
	if (person.role !== 'user') {
		const now = await readAlbumLimit(db, person.id);
		if (!now || albums <= now.limit) throw new NotMore();
	}
	const made = await db
		.insert(creatorRequest)
		.values({
			id: crypto.randomUUID(),
			userId: person.id,
			team: team.trim(),
			purpose: purpose.trim(),
			albums
		})
		// The database allows one open request, also when two are sent at once.
		.onConflictDoNothing()
		.returning({ id: creatorRequest.id });
	if (!made.length) throw new RequestOpen();
	afterwards(() => tellSuperAdmins(db, person, { team, purpose, albums }));
}

/** Everyone who should hear of a new request. An address that is not verified may be someone else's. */
export const superAdminEmails = async (db: Db) =>
	(
		await db
			.select({ email: user.email })
			.from(user)
			.where(
				and(
					eq(user.role, 'super_admin'),
					eq(user.emailVerified, true),
					isNull(user.suspendedAt),
					isNull(user.deletedAt)
				)
			)
	).map(({ email }) => email);

async function tellSuperAdmins(db: Db, person: Asker, wish: Wish) {
	const to = await superAdminEmails(db);
	if (!to.length) return;
	const more = person.role !== 'user';
	await sendEmail(to, more ? 'มีคนขอสร้างอัลบั้มเพิ่ม' : 'มีคนขอใช้ระบบ', NewRequest, {
		...wish,
		more,
		name: person.name,
		email: isKmitl(person) ? person.email : null,
		link: new URL('/studio/requests', getEnv().BETTER_AUTH_URL).href
	});
}

/** Admins have no limit, and someone who was suspended or left cannot use an answer. */
const waits = and(
	inArray(user.role, ['user', 'creator', 'staff']),
	isNull(user.suspendedAt),
	isNull(user.deletedAt)
);

const matching = (filter: (typeof requestFilters)[number]) =>
	and(eq(creatorRequest.status, filter), filter === 'open' ? waits : isNull(user.deletedAt));

export async function countRequests(db: Db) {
	const [{ total }] = await db
		.select({ total: count() })
		.from(creatorRequest)
		.innerJoin(user, eq(user.id, creatorRequest.userId))
		.where(matching('open'));
	return total;
}

const reviewer = alias(user, 'reviewer');

/** One page of requests. Those that wait come in the order they were sent, the others the last first. */
export async function listRequests(
	db: Db,
	{ filter = 'open', page = 1 }: { filter?: (typeof requestFilters)[number]; page?: number }
) {
	const limit = 30;
	const [rows, [{ total }]] = await Promise.all([
		db
			.select({
				id: creatorRequest.id,
				team: creatorRequest.team,
				purpose: creatorRequest.purpose,
				albums: creatorRequest.albums,
				status: creatorRequest.status,
				at: creatorRequest.createdAt,
				answer: creatorRequest.reviewNote,
				answeredAt: creatorRequest.reviewedAt,
				answeredBy: reviewer.name,
				person: {
					id: user.id,
					name: user.name,
					username: user.username,
					avatarUrl: user.image,
					role: user.role,
					made: albumsMade(db),
					limit: albumLimit,
					email: sql<string | null>`case when ${user.emailVerified} then ${user.email} end`
				}
			})
			.from(creatorRequest)
			.innerJoin(user, eq(user.id, creatorRequest.userId))
			.leftJoin(reviewer, eq(reviewer.id, creatorRequest.reviewedBy))
			.where(matching(filter))
			.orderBy(
				filter === 'open' ? asc(creatorRequest.createdAt) : desc(creatorRequest.reviewedAt),
				asc(creatorRequest.id)
			)
			.limit(limit)
			.offset((page - 1) * limit),
		db
			.select({ total: count() })
			.from(creatorRequest)
			.innerJoin(user, eq(user.id, creatorRequest.userId))
			.where(matching(filter))
	]);
	return {
		requests: rows.map(({ at, answeredAt, ...row }) => ({
			...row,
			at: at.toISOString(),
			answeredAt: answeredAt?.toISOString() ?? null
		})),
		total,
		pages: Math.ceil(total / limit)
	};
}

/** Finds the request while it waits for an answer. */
const open = (db: Db, id: string) =>
	db
		.select({ userId: creatorRequest.userId })
		.from(creatorRequest)
		.innerJoin(user, eq(user.id, creatorRequest.userId))
		.where(and(eq(creatorRequest.id, id), matching('open')));

async function waiting(db: Db, id: string) {
	const [found] = await db
		.select({ userId: creatorRequest.userId })
		.from(creatorRequest)
		.where(eq(creatorRequest.id, id));
	if (!found) throw new NotFound();
	return found;
}

/** Lets the person have this many albums, and makes them a creator if they are not one yet. */
export async function approveRequest(db: Db, viewerId: string, id: string, albums: number) {
	const { userId } = await waiting(db, id);
	const now = new Date();
	const stillOpen = exists(open(db, id));
	// One transaction. Every statement checks again that the request waits, so the answer is last.
	const [, , answered] = await db.batch([
		db.insert(roleChange).select(
			db
				.select({
					id: sql<string>`${crypto.randomUUID()}`.as('id'),
					userId: sql<string>`${user.id}`.as('user_id'),
					fromRole: sql<'user'>`${user.role}`.as('from_role'),
					toRole: sql<'creator'>`'creator'`.as('to_role'),
					changedBy: sql<string>`${viewerId}`.as('changed_by'),
					createdAt: sql<Date>`${now.getTime()}`.as('created_at')
				})
				.from(user)
				.where(and(eq(user.id, userId), eq(user.role, 'user'), stillOpen))
		),
		db
			.update(user)
			.set({
				albumLimit: albums,
				role: sql`case when ${user.role} = 'user' then 'creator' else ${user.role} end`
			})
			.where(and(eq(user.id, userId), stillOpen)),
		db
			.update(creatorRequest)
			.set({ status: 'approved', reviewedBy: viewerId, reviewedAt: now })
			.where(and(eq(creatorRequest.id, id), stillOpen))
			.returning({ id: creatorRequest.id })
	]);
	if (!answered.length) throw new PersonChanged();
}

/** The person can read why, and may ask again. */
export async function refuseRequest(db: Db, viewerId: string, id: string, reason: string) {
	await waiting(db, id);
	const answered = await db
		.update(creatorRequest)
		.set({
			status: 'rejected',
			reviewedBy: viewerId,
			reviewNote: reason.trim(),
			reviewedAt: new Date()
		})
		.where(and(eq(creatorRequest.id, id), exists(open(db, id))))
		.returning({ id: creatorRequest.id });
	if (!answered.length) throw new PersonChanged();
}
