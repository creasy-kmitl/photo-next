// Turns the copy of the old Creasy Photo into the rows and pictures of this site. The copy is in
// .alchemy/backups, never in git, because it is about real people. Nothing here reaches the old site.
//
//   bun scripts/import-creasy-photo.ts <copy> <album>            writes <copy>/import/<album>/
//   bun scripts/import-creasy-photo.ts <copy> <album> --local    also puts it in `bun run dev`
//
// Every row keeps its old ID, so running it again adds nothing twice and changes nothing.
import { createHash } from 'node:crypto';
import { existsSync, globSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { getTableColumns, getTableName } from 'drizzle-orm';
import type { SQLiteTable } from 'drizzle-orm/sqlite-core';
import sharp from 'sharp';
import { photoFacts } from '../src/lib/photo-facts';
import { coverSide, logoSide, previewSide, thumbSide } from '../src/lib/picture-sizes';
import * as schema from '../src/lib/server/db/schema';
import { publicKey, publicUrl } from '../src/lib/server/public-files';
import { readBlur } from './read-blur';
import { slugify } from '../src/lib/slug';

// Cameras seldom write a time zone, and these events were in Thailand.
process.env.TZ = 'Asia/Bangkok';

type Old = Record<string, string | number | null>;
const [copy, slug, target] = process.argv.slice(2);
if (!copy || !existsSync(`${copy}/db`)) throw new Error('Which copy?');

const read = (name: string) =>
	globSync(`${copy}/db/${name}.json`)
		.sort()
		.flatMap((file) => (JSON.parse(readFileSync(file, 'utf8')) as { results: Old[] }[])[0].results);
const text = (value: Old[string]) => String(value);
const date = (value: Old[string]) => new Date(Number(value));
const hash = (value: string | Uint8Array) => createHash('sha256').update(value).digest('hex');
/** The end of a public address at Creasy File. */
const ending = (url: Old[string]) => text(url).split('/').at(-1)!;

const old = {
	users: read('user'),
	accounts: read('account'),
	albums: read('project'),
	sections: read('category'),
	photos: read('photo-*'),
	inSections: read('photo_category-*'),
	favorites: read('favorite')
};
// One album at a time. The people come along with each, because their roles do not belong to one.
const people = {
	photos: old.photos,
	albums: old.albums,
	favorites: old.favorites
};
const wanted = old.albums.find((album) => album.slug === slug);
if (!wanted) throw new Error(`Which album? ${old.albums.map((album) => album.slug).join(', ')}`);
const inAlbum = (row: Old) => row.project_id === wanted.id;
old.albums = [wanted];
old.sections = old.sections.filter(inAlbum);
old.photos = old.photos.filter(inAlbum);
old.inSections = old.inSections.filter(inAlbum);
old.favorites = old.favorites.filter(inAlbum);

// SHA-256 of originals that were read whole, by photo ID. The rest get a stand-in, so a photo that is
// uploaded again is not noticed until they are known.
const known = new Map(
	(existsSync(`${copy}/checksums.jsonl`) ? readFileSync(`${copy}/checksums.jsonl`, 'utf8') : '')
		.split('\n')
		.filter(Boolean)
		.map((line) => JSON.parse(line) as { id: string; sha256: string })
		.map(({ id, sha256 }) => [id, sha256])
);

type Row = Record<string, unknown>;
const rows: [SQLiteTable, Row[]][] = [];
const add = (table: SQLiteTable, values: Row[]) => rows.push([table, values]);
const files: { key: string; path: string; type: string; atCreasyFile: boolean }[] = [];
const fileRows: Row[] = [];

/** A picture for R2. Its ID comes from that of the old file, which was never public. */
async function picture(
	kind: 'photo_thumb' | 'photo_preview' | 'album_thumbnail' | 'album_logo',
	oldId: string,
	path: string,
	uploadedBy: string,
	createdAt: Date,
	oldUrl?: Old[string]
) {
	const { format, width, height, size } = await sharp(path).metadata();
	const type = { webp: 'image/webp', jpeg: 'image/jpeg', png: 'image/png' }[format as string];
	if (!type) throw new Error(`${path} is a ${format}`);
	const hex = hash(`${kind}:${oldId}`);
	const id = [
		hex.slice(0, 8),
		hex.slice(8, 12),
		hex.slice(12, 16),
		hex.slice(16, 20),
		hex.slice(20, 32)
	].join('-');
	const extension = type === 'image/jpeg' ? 'jpg' : type.slice(6);
	// One that is at Creasy File already is copied from there by the site: `old-pictures.ts`.
	const name = oldUrl ? `old-${ending(oldUrl)}` : id;
	const address = `${kind.startsWith('photo') ? 'photo' : 'album'}/${name}.${extension}`;
	const key = publicKey(address);
	files.push({ key, path, type, atCreasyFile: Boolean(oldUrl) });
	fileRows.push({
		id,
		key,
		url: publicUrl(address),
		kind,
		mimeType: type,
		size: size ?? readFileSync(path).byteLength,
		width,
		height,
		blur: kind === 'photo_thumb' || kind === 'album_thumbnail' ? await readBlur(path) : null,
		uploadedBy,
		createdAt
	});
	return id;
}

/** Runs `work` for every item, a few at a time, and keeps their order. */
async function each<T, R>(items: T[], work: (item: T) => Promise<R>) {
	const results: R[] = [];
	let next = 0;
	const worker = async () => {
		while (next < items.length) {
			const index = next++;
			results[index] = await work(items[index]);
		}
	};
	await Promise.all(Array.from({ length: 6 }, worker));
	return results;
}

const made = `${copy}/made`;
mkdirSync(made, { recursive: true });
const output = `${copy}/import/${slug}`;
mkdirSync(output, { recursive: true });
/** A picture that fits this site, made once. */
async function fitted(from: string, to: string, side: number, type: 'jpeg' | 'png') {
	const path = `${made}/${to}`;
	if (!existsSync(path)) {
		const small = sharp(from)
			.rotate()
			.resize(side, side, { fit: 'inside', withoutEnlargement: true });
		await (
			type === 'png' ? small.png() : small.flatten({ background: 'white' }).jpeg({ quality: 85 })
		).toFile(path);
	}
	return path;
}

// People who did something on the old site. The others get a new account when they log in here.
const needed = new Set(
	[
		...people.photos.map((photo) => photo.uploaded_by),
		...people.albums.map((album) => album.created_by),
		...people.favorites.map((favorite) => favorite.user_id),
		...old.users.filter(({ role }) => role !== 'user').map(({ id }) => id)
	].map(text)
);
const users = old.users.filter(({ id }) => needed.has(text(id)));
const accounts = old.accounts.filter(({ user_id }) => needed.has(text(user_id)));
const creasyId = new Map(
	accounts.map((account) => [text(account.user_id), text(account.account_id)])
);
add(
	schema.user,
	users.map((user) => ({
		id: user.id,
		name: user.name,
		email: text(user.email).toLowerCase(),
		emailVerified: Boolean(user.email_verified),
		image: user.image,
		role: user.role,
		// The old site named nobody, so each person decides that here.
		showCredit: false,
		createdAt: date(user.created_at),
		updatedAt: date(user.updated_at)
	}))
);
// Without its tokens, which belong to the old site. Logging in brings new ones.
add(
	schema.account,
	accounts.map((account) => ({
		id: account.id,
		userId: account.user_id,
		providerId: 'creasy',
		accountId: account.account_id,
		createdAt: date(account.created_at),
		updatedAt: date(account.updated_at)
	}))
);

const creators = [...new Set(old.albums.map((album) => text(album.created_by)))];
const uploaders = [...new Set(old.photos.map((photo) => text(photo.uploaded_by)))];
const now = new Date();
const connection = (userId: string, provider: string, status: string) => ({
	id: `${provider}-${userId}`,
	userId,
	provider,
	accountId: creasyId.get(userId),
	status,
	createdAt: now,
	updatedAt: now
});
add(schema.storageConnection, [
	// Where new photos of these albums go, once the owner has connected it here.
	...creators.map((id) => connection(id, 'creasy-file', 'reconnect')),
	...uploaders.map((id) => connection(id, 'creasy-photo', 'active'))
]);

const facts = new Map(
	await each(old.photos, async (photo) => {
		const path = `${copy}/files/head/${photo.id}`;
		const bytes = existsSync(path) ? readFileSync(path) : undefined;
		const found = bytes && (await photoFacts(new Uint8Array(bytes).buffer));
		return [text(photo.id), found] as const;
	})
);
const takenAt = (photo: Old) =>
	new Date(facts.get(text(photo.id))?.takenAt ?? Number(photo.taken_at ?? photo.created_at));

const copies = new Map(
	await each(old.photos, async (photo) => {
		const id = text(photo.id);
		const by = text(photo.uploaded_by);
		const at = date(photo.created_at);
		// Without small copies of its own, the old site showed the original.
		const whole = `${copy}/files/whole/${id}`;
		const thumb = photo.thumb_file_id
			? `${copy}/files/thumb/${id}`
			: await fitted(whole, `${id}.thumb.jpg`, thumbSide, 'jpeg');
		const preview = photo.large_file_id
			? `${copy}/files/large/${id}`
			: await fitted(whole, `${id}.preview.jpg`, previewSide, 'jpeg');
		const size = photo.width
			? photo
			: await sharp(whole)
					.metadata()
					.then(({ autoOrient }) => autoOrient);
		return [
			id,
			{
				thumb: await picture(
					'photo_thumb',
					text(photo.thumb_file_id ?? id),
					thumb,
					by,
					at,
					photo.thumb_url
				),
				preview: await picture(
					'photo_preview',
					text(photo.large_file_id ?? id),
					preview,
					by,
					at,
					photo.large_url
				),
				width: size.width,
				height: size.height
			}
		] as const;
	})
);
const albumPictures = new Map(
	await each(old.albums, async (album) => {
		const id = text(album.id);
		const make = async (name: 'cover' | 'icon', oldId: Old[string]) => {
			if (!oldId) return null;
			const [kind, side, type] =
				name === 'cover'
					? (['album_thumbnail', coverSide, 'jpeg'] as const)
					: (['album_logo', logoSide, 'png'] as const);
			const path = await fitted(
				`${copy}/files/album/${id}.${name}`,
				`${id}.${name}.${type}`,
				side,
				type
			);
			return picture(kind, text(oldId), path, text(album.created_by), date(album.created_at));
		};
		return [
			id,
			{
				cover: await make('cover', album.cover_image_file_id),
				logo: await make('icon', album.icon_file_id)
			}
		] as const;
	})
);
add(schema.file, fileRows);

const day = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Bangkok' });
/** The first day on which people took a real part of the photos. A few cameras have a wrong clock. */
function eventDate(photos: Old[]) {
	const days = new Map<string, number>();
	const dated = photos.filter(({ id }) => facts.get(text(id))?.takenAt);
	for (const photo of dated) {
		const key = day.format(takenAt(photo));
		days.set(key, (days.get(key) ?? 0) + 1);
	}
	const real = [...days].filter(([, count]) => count >= dated.length * 0.05).map(([key]) => key);
	return real.sort()[0] ?? null;
}
const photosOf = Map.groupBy(old.photos, (photo) => text(photo.project_id));
add(
	schema.album,
	old.albums.map((album) => {
		const id = text(album.id);
		const photos = photosOf.get(id) ?? [];
		const { cover, logo } = albumPictures.get(id)!;
		// Without a cover the old site showed the newest photo.
		const newest = photos.toSorted((a, b) => Number(b.created_at) - Number(a.created_at))[0];
		return {
			id,
			name: text(album.name).trim(),
			slug: album.slug,
			description: album.description ? text(album.description).trim() || null : null,
			visibility: album.published ? 'publish' : 'hide',
			publishedAt: album.published ? date(album.created_at) : null,
			// Not from half of the photos.
			eventDate: photos.every(({ id }) => facts.get(text(id))) ? eventDate(photos) : null,
			thumbnailFileId: cover ?? (newest ? copies.get(text(newest.id))!.thumb : null),
			logoFileId: logo,
			storageConnectionId: `creasy-file-${album.created_by}`,
			createdBy: album.created_by,
			createdAt: date(album.created_at),
			updatedAt: date(album.updated_at)
		};
	})
);

const slugs = new Set<string>();
const position = new Map<string, number>();
add(
	schema.section,
	old.sections
		.toSorted(
			(a, b) =>
				Number(a.sort_order) - Number(b.sort_order) || Number(a.created_at) - Number(b.created_at)
		)
		.map((section) => {
			const albumId = text(section.project_id);
			const base = slugify(text(section.name)) || `section-${text(section.id).slice(0, 8)}`;
			let slug = base;
			for (let number = 2; slugs.has(`${albumId}/${slug}`); number++) slug = `${base}-${number}`;
			slugs.add(`${albumId}/${slug}`);
			const place = position.get(albumId) ?? 0;
			position.set(albumId, place + 1);
			return {
				id: section.id,
				albumId,
				name: text(section.name).trim(),
				slug,
				position: place,
				createdAt: date(section.created_at)
			};
		})
);

const seen = new Set<string>();
const checksums = new Map(
	old.photos.map((photo) => {
		const id = text(photo.id);
		const sum = known.get(id);
		// An album has a photo once. The old site let people upload it twice, and both stay.
		const again = !sum || seen.has(`${photo.project_id}/${sum}`);
		if (sum) seen.add(`${photo.project_id}/${sum}`);
		return [id, again ? `creasy-photo:${id}` : sum] as const;
	})
);
add(
	schema.photo,
	old.photos.map((photo) => {
		const id = text(photo.id);
		const { thumb, preview, width, height } = copies.get(id)!;
		const exif = facts.get(id)?.exif;
		return {
			id,
			storageConnectionId: `creasy-photo-${photo.uploaded_by}`,
			uploadedBy: photo.uploaded_by,
			status: 'ready',
			storageRef: ending(photo.original_url),
			thumbFileId: thumb,
			previewFileId: preview,
			fileName: photo.original_filename ?? `${id}.jpg`,
			mimeType: photo.content_type,
			size: photo.size,
			checksum: checksums.get(id),
			width,
			height,
			takenAt: takenAt(photo),
			exif: exif && Object.keys(exif).length ? exif : null,
			createdAt: date(photo.created_at)
		};
	})
);
add(
	schema.albumPhoto,
	old.photos.map((photo) => ({
		albumId: photo.project_id,
		photoId: photo.id,
		checksum: checksums.get(text(photo.id)),
		takenAt: takenAt(photo),
		addedBy: photo.uploaded_by,
		createdAt: date(photo.created_at)
	}))
);
add(
	schema.photoSection,
	old.inSections.map((entry) => ({
		albumId: entry.project_id,
		sectionId: entry.category_id,
		photoId: entry.photo_id
	}))
);
add(
	schema.favorite,
	old.favorites.map((favorite) => ({
		userId: favorite.user_id,
		photoId: favorite.photo_id,
		createdAt: date(favorite.created_at)
	}))
);

// As one JSON value per statement, because D1 takes at most 100 values and 100 KB of SQL.
const statements = rows.flatMap(([table, values]) => {
	const columns = Object.entries(getTableColumns(table)).filter(([key]) =>
		values.some((row) => row[key] !== undefined)
	);
	const names = columns.map(([, { name }]) => `"${name}"`).join(', ');
	const picks = columns.map((_, index) => `value ->> ${index}`).join(', ');
	const packed = values.map((row) =>
		columns.map(([key, column]): unknown => {
			const value = row[key];
			return value === undefined || value === null ? null : column.mapToDriverValue(value);
		})
	);
	const parts = Array.from({ length: Math.ceil(packed.length / 200) }, (_, index) =>
		packed.slice(index * 200, (index + 1) * 200)
	);
	return parts.map((part) => ({
		table: getTableName(table),
		rows: part.length,
		sql: `insert into "${getTableName(table)}" (${names}) select ${picks} from json_each(?) where true on conflict do nothing`,
		params: [JSON.stringify(part)]
	}));
});
// The camera data can come later than the album. These fill it in, and leave the rest as it is.
const dated = old.photos.filter(({ id }) => facts.get(text(id)));
const packedFacts = JSON.stringify(
	dated.map((photo) => {
		const { exif } = facts.get(text(photo.id))!;
		return [
			photo.id,
			takenAt(photo).getTime(),
			Object.keys(exif).length ? JSON.stringify(exif) : null
		];
	})
);
const fill = (table: string, sql: string, params: string[]) => ({
	table,
	rows: dated.length,
	sql,
	params
});
const times = [
	fill(
		'photo',
		`update photo set taken_at = f.value ->> 1, exif = f.value ->> 2 from json_each(?) f where photo.id = f.value ->> 0`,
		[packedFacts]
	),
	fill(
		'album_photo',
		`update album_photo set taken_at = f.value ->> 1 from json_each(?) f where album_photo.photo_id = f.value ->> 0`,
		[packedFacts]
	),
	fill(
		'album',
		`update album set event_date = value ->> 1 from json_each(?) where album.id = value ->> 0 and event_date is null`,
		[JSON.stringify([[wanted.id, eventDate(old.photos)]])]
	)
];
writeFileSync(`${output}/times.json`, JSON.stringify(times));
writeFileSync(`${output}/rows.json`, JSON.stringify(statements));
writeFileSync(`${output}/files.json`, JSON.stringify(files));
for (const [table, values] of rows) console.log(getTableName(table), values.length);
console.log(
	'files for R2',
	files.length,
	'without camera time',
	old.photos.filter(({ id }) => !facts.get(text(id))?.takenAt).length
);

if (target === '--local') {
	const { importLocally } = await import('./import-local');
	await importLocally(statements, files);
}
