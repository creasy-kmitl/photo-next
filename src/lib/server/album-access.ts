import { and, eq, exists, or, sql } from 'drizzle-orm';
import { can, type AlbumPart, type Viewer } from './access';
import type { createDb } from './db';
import { album, albumHelper, photo } from './db/schema';

type Db = ReturnType<typeof createDb>;
export type Person = Exclude<Viewer, null> & { id: string };

const helps = (db: Db, userId: string) =>
	exists(
		db
			.select({ id: albumHelper.albumId })
			.from(albumHelper)
			.where(and(eq(albumHelper.albumId, album.id), eq(albumHelper.userId, userId)))
	);

/** Albums that this person made, while their role still lets them, or was invited to. */
export const lookedAfterBy = (db: Db, person: Person) =>
	or(
		can(person, 'albums:create') ? eq(album.createdBy, person.id) : undefined,
		helps(db, person.id)
	)!;

/** What this person is to the album with this ID. */
export async function albumPart(db: Db, albumId: string, userId: string): Promise<AlbumPart> {
	const [found] = await db
		.select({
			owner: eq(album.createdBy, userId).mapWith(Boolean),
			helper: helps(db, userId).mapWith(Boolean)
		})
		.from(album)
		.where(eq(album.id, albumId));
	if (found?.owner) return 'owner';
	return found?.helper ? 'helper' : null;
}

/** Whether this person was invited to any album. */
export const helpsAnywhere = async (db: Db, userId: string) =>
	(
		await db
			.select({ one: sql`1` })
			.from(albumHelper)
			.where(eq(albumHelper.userId, userId))
			.limit(1)
	).length > 0;

/** Whether this person has something to do in the studio. */
export const hasStudio = async (db: Db, person: Person) =>
	can(person, 'albums:create') || (!person.suspendedAt && (await helpsAnywhere(db, person.id)));

/** Whether photos can show this person's name: they add some now, or did before. */
export const addsPhotos = async (db: Db, person: Person) =>
	(await hasStudio(db, person)) ||
	(await db.select({ id: photo.id }).from(photo).where(eq(photo.uploadedBy, person.id)).limit(1))
		.length > 0;
