// Made-up albums for local development, so the pages have something to show before anyone can
// create an album. Every ID starts with `sample-`. The pictures and logos are
// drawings in ./photos and ./logos.
import { eq, like, sql } from 'drizzle-orm';
import type { Exif } from '../src/lib/exif';
import type { createDb } from '../src/lib/server/db';
import * as schema from '../src/lib/server/db/schema';
import { blurOf, drawPictures, picture, picturesPerSet, type PictureSet } from './pictures';

type Db = ReturnType<typeof createDb>;

const categories = {
	campus: ['กิจกรรมมหาลัย', 'Campus life'],
	concert: ['คอนเสิร์ต', 'Concerts'],
	sport: ['กีฬา', 'Sports'],
	graduation: ['รับปริญญา', 'Graduation'],
	culture: ['ประเพณี', 'Traditions'],
	workshop: ['ค่ายและเวิร์กช็อป', 'Camps & workshops']
};

const tags = {
	night: ['กลางคืน', 'Night'],
	outdoor: ['กลางแจ้ง', 'Outdoor'],
	freshy: ['เฟรชชี่', 'Freshmen'],
	band: ['วงดนตรี', 'Bands'],
	graduate: ['บัณฑิต', 'Graduates'],
	tech: ['เทค', 'Tech'],
	shops: ['ร้านค้า', 'Shops'],
	riverside: ['ริมน้ำ', 'Riverside']
};

type Sample = [
	slug: string,
	name: string,
	category: keyof typeof categories,
	tags: (keyof typeof tags)[],
	date: string,
	photos: number,
	visibility?: 'hide' | 'unlist'
];

// prettier-ignore
const albums: Sample[] = [
	['winter-market-2026', 'Winter Market 2026', 'campus', ['night', 'shops'], '2026-12-19', 412],
	['music-in-the-park-8', 'ดนตรีในสวน ครั้งที่ 8', 'concert', ['night', 'band'], '2026-12-12', 638],
	['color-sports-2026', 'กีฬาสีสัมพันธ์ 2569', 'sport', ['outdoor', 'freshy'], '2026-12-05', 1204],
	['loy-krathong-2026', 'ลอยกระทง 2569', 'culture', ['night', 'riverside'], '2026-11-24', 356],
	['graduation-2026', 'พิธีรับปริญญา 2569', 'graduation', ['graduate'], '2026-11-21', 1870],
	['graduation-rehearsal-2026', 'วันซ้อมรับปริญญา 2569', 'graduation', ['graduate', 'outdoor'], '2026-11-18', 942],
	['hack-night-2026', 'Hack Night 2026', 'workshop', ['night', 'tech'], '2026-10-31', 287],
	['rooftop-sessions-3', 'Rooftop Sessions #3', 'concert', ['band', 'night'], '2026-10-17', 304],
	['freshy-basketball-final', 'บาสเฟรชชี่ รอบชิงชนะเลิศ', 'sport', ['freshy'], '2026-09-26', 521],
	['freshy-football-2026', 'ฟุตบอลเฟรชชี่ 2569', 'sport', ['freshy', 'outdoor'], '2026-09-19', 692],
	['freshy-night-2026', 'Freshy Night 2026', 'concert', ['freshy', 'night', 'band'], '2026-09-12', 1436],
	['wai-khru-2026', 'พิธีไหว้ครู 2569', 'culture', ['freshy'], '2026-08-27', 268],
	['acoustic-afternoon', 'Acoustic Afternoon', 'concert', ['band'], '2026-08-22', 276],
	['club-fair-2026', 'ตลาดนัดชมรม 2569', 'campus', ['outdoor', 'freshy'], '2026-08-15', 583],
	['kids-code-camp', 'ค่ายสอนน้องเขียนโค้ด', 'workshop', ['tech'], '2026-08-08', 395],
	['open-house-2026', 'Open House 2026', 'campus', ['outdoor', 'tech'], '2026-07-18', 744],
	['orientation-2026', 'ปฐมนิเทศนักศึกษาใหม่ 2569', 'campus', ['freshy'], '2026-07-04', 610],
	['band-audition-2026', 'ออดิชันวงดนตรี 2569', 'concert', ['band', 'freshy'], '2026-06-20', 318],
	['one-day-web-workshop', 'เวิร์กช็อปทำเว็บในวันเดียว', 'workshop', ['tech'], '2026-06-06', 154],
	['sunrise-run-2026', 'วิ่งรับอรุณ Mini Marathon', 'sport', ['outdoor'], '2026-05-17', 1088],
	['songkran-2026', 'สงกรานต์ 2569', 'culture', ['outdoor'], '2026-04-13', 477],
	['graduates-portrait-day', 'วันถ่ายภาพหมู่บัณฑิต', 'graduation', ['graduate', 'outdoor'], '2026-03-14', 233],
	['countdown-2026', 'นับถอยหลังปีใหม่ 2569', 'campus', ['night'], '2025-12-31', 528],
	['hack-night-2025', 'Hack Night 2025', 'workshop', ['night', 'tech'], '2025-11-01', 241],
	['open-house-2025', 'Open House 2025', 'campus', ['outdoor', 'tech'], '2025-07-19', 688],
	['graduation-2024', 'พิธีรับปริญญา 2567', 'graduation', ['graduate'], '2024-11-23', 1522],
	// These must never show up in the list or in a search.
	['old-town-photo-walk', 'Photo Walk ย่านเมืองเก่า', 'workshop', ['outdoor'], '2026-12-20', 189, 'unlist'],
	['valentine-market-2027', 'Valentine Market 2027', 'campus', ['night', 'shops'], '2026-12-21', 341, 'hide'],
	// Has no photos yet.
	['new-year-party-2027', 'New Year Party 2027', 'campus', ['night'], '2026-12-26', 0, 'unlist']
];

/** Older albums share the picture of a newer one. */
const pictures: Record<string, string> = {
	'countdown-2026': 'winter-market-2026',
	'hack-night-2025': 'hack-night-2026',
	'open-house-2025': 'open-house-2026',
	'graduation-2024': 'graduation-2026',
	'new-year-party-2027': 'winter-market-2026'
};

/** Albums whose photos look like those of another one. */
const pictureSets: Record<string, PictureSet> = {
	'countdown-2026': 'winter-market-2026',
	'valentine-market-2027': 'winter-market-2026',
	'hack-night-2025': 'hack-night-2026',
	'one-day-web-workshop': 'kids-code-camp',
	'open-house-2026': 'club-fair-2026',
	'open-house-2025': 'club-fair-2026',
	'graduation-2024': 'graduation-2026'
};

/** These are open for face search. The drawings have no faces that the models see. */
const withFaceSearch = ['hack-night-2026', 'rooftop-sessions-3', 'acoustic-afternoon'];

type Section = [slug: string, name: string, nameEn?: string];

/** The rest have no sections, as many small albums will. */
const sections: Record<string, Section[]> = {
	'winter-market-2026': [
		['stalls', 'ร้านค้า', 'Stalls'],
		['food', 'ของกิน', 'Food'],
		['music', 'ดนตรีสด', 'Live music'],
		['lights', 'ไฟประดับ']
	],
	'music-in-the-park-8': [
		['soundcheck', 'ซาวด์เช็ก', 'Soundcheck'],
		['on-stage', 'บนเวที', 'On stage'],
		['audience', 'คนดู', 'Audience'],
		['backstage', 'หลังเวที', 'Backstage']
	],
	'color-sports-2026': [
		['parade', 'ขบวนพาเหรด', 'Parade'],
		['cheering', 'กองเชียร์', 'Cheering'],
		['folk-games', 'กีฬาพื้นบ้าน', 'Folk games'],
		['football', 'ฟุตบอล', 'Football'],
		['relay', 'วิ่งผลัด', 'Relay'],
		['closing', 'พิธีปิด', 'Closing ceremony']
	],
	'graduation-2026': [
		['morning', 'ช่วงเช้า', 'Morning'],
		['ceremony', 'ในพิธี', 'Ceremony'],
		['families', 'กับครอบครัว', 'With families'],
		['group-photos', 'ภาพหมู่', 'Group photos']
	],
	'freshy-night-2026': [
		['opening', 'พิธีเปิด', 'Opening'],
		['contest', 'ประกวดดาวเดือน', 'Contest'],
		['concert', 'คอนเสิร์ต', 'Concert'],
		['backstage', 'หลังเวที', 'Backstage']
	]
};

const cameras: Exif[] = [
	{ camera: 'Sony A7 IV', lens: 'FE 24-70mm F2.8 GM II', focalLength: 35, aperture: 2.8 },
	{ camera: 'Fujifilm X-T5', lens: 'XF 56mm F1.2 R WR', focalLength: 56, aperture: 1.4 },
	{ camera: 'Canon EOS R6 Mark II', lens: 'RF 70-200mm F2.8 L', focalLength: 135, aperture: 2.8 }
];

/** The rest have no description, as many real albums will. */
const descriptions: Record<string, string> = {
	'winter-market-2026': 'ตลาดนัดกลางคืนส่งท้ายปี มีร้านของนักศึกษา ของกินอุ่นๆ และไฟประดับทั่วลานกิจกรรม',
	'music-in-the-park-8': 'ฟังเพลงบนสนามหญ้ากับวงนักศึกษา 6 วง',
	'color-sports-2026':
		'สี่สี สองวันเต็ม ตั้งแต่ขบวนพาเหรด กองเชียร์ และกีฬาพื้นบ้าน ไปจนถึงนัดชิงฟุตบอลและพิธีปิดในสนามใหญ่',
	'loy-krathong-2026': 'กระทงใบตองและโคมไฟริมน้ำ',
	'graduation-rehearsal-2026': 'ภาพหมู่แต่ละคณะและบรรยากาศวันซ้อมใหญ่',
	'hack-night-2026': 'เขียนโค้ดข้ามคืน 12 ทีม',
	'freshy-basketball-final': 'นัดตัดสินแชมป์ในโรงยิม',
	'songkran-2026': 'สรงน้ำพระ รดน้ำผู้ใหญ่ และเล่นน้ำหน้าอาคารเรียน'
};

/** The rest have no English, so an English page shows the text above. */
const english: Record<string, { nameEn?: string; descriptionEn?: string }> = {
	'winter-market-2026': {
		descriptionEn: 'The last night market of the year, with student stalls, warm food and lights.'
	},
	'music-in-the-park-8': {
		nameEn: 'Music in the Park #8',
		descriptionEn: 'Six student bands on the lawn'
	},
	'color-sports-2026': {
		nameEn: 'Color Sports Day 2026',
		descriptionEn: 'Four colors and two full days, from the parade to the football final.'
	},
	'loy-krathong-2026': {
		nameEn: 'Loy Krathong 2026',
		descriptionEn: 'Banana leaf krathongs and lanterns by the water'
	},
	'graduation-2026': { nameEn: 'Graduation Ceremony 2026' },
	// A name without a description.
	'graduation-rehearsal-2026': { nameEn: 'Graduation Rehearsal 2026' },
	'freshy-basketball-final': {
		nameEn: 'Freshman Basketball Final',
		descriptionEn: 'The deciding game'
	},
	'songkran-2026': { nameEn: 'Songkran 2026' }
};

/** The rest have no logo, as many real albums will. */
const withLogo = [
	'winter-market-2026',
	'music-in-the-park-8',
	'color-sports-2026',
	'graduation-2026',
	'hack-night-2026',
	'freshy-night-2026'
];

const sampleId = (id: string) => `sample-${id}`;
const owner = sampleId('owner');

/** Who took the photos. The last one does not want to be named. */
const uploaders = [
	{ id: owner, name: 'ช่างภาพตัวอย่าง', username: 'sample.one', image: '/samples/avatars/one.svg' },
	{ id: sampleId('second'), name: 'ช่างภาพคนที่สอง' },
	{ id: sampleId('third'), name: 'ช่างภาพไม่ออกชื่อ', showCredit: false }
];

/** Photos of one album, made from its place in the list, so that they are the same every time. */
async function samplePhotos(slug: string, date: string, total: number) {
	const set = pictureSets[slug] ?? (slug as PictureSet);
	const groups = sections[slug] ?? [];
	// The event starts at 16:00 in Thailand and takes five hours.
	const start = Date.parse(`${date}T16:00:00+07:00`);
	const photos = Array.from({ length: total }, async (_, index) => {
		const { full, thumb, ...file } = picture(set, (index * 7) % picturesPerSet);
		const number = String(index + 1);
		const camera = cameras[Math.floor(index / 9) % cameras.length];
		const group = Math.floor((index / total) * groups.length);
		return {
			...file,
			id: `${sampleId(slug)}-${number}`,
			fileName: `IMG_${number.padStart(4, '0')}.jpg`,
			fullUrl: `/${full}`,
			thumbUrl: `/${thumb}`,
			blur: await blurOf(thumb),
			takenAt: start + Math.round((index / total) * 5 * 60 * 60) * 1000,
			uploadedBy: uploaders[Math.floor(index / 9) % uploaders.length].id,
			// Some files say nothing about the camera, and some not where they were taken.
			exif:
				index % 10 === 9
					? null
					: {
							...camera,
							iso: [200, 800, 3200][index % 3],
							exposure: [1 / 500, 1 / 125, 1 / 60][index % 3],
							...(index % 2 ? { latitude: 13.7299, longitude: 100.7782 } : {})
						},
			// Every tenth is in no section, and every eleventh is in the next one too.
			sections: groups
				.filter(
					(_, place) =>
						(place === group && index % 10 !== 4) || (place === group + 1 && index % 11 === 0)
				)
				.map(([section]) => `${sampleId(slug)}-${section}`)
		};
	});
	return Promise.all(photos);
}

/** Adds the sample albums. Running it again adds what is missing, and brings the texts and logos back. */
export async function addSamples(db: Db) {
	const { user, storageConnection, category, tag, file, album, albumTag, section } = schema;
	await drawPictures();
	const add = async (insert: { onConflictDoNothing(): PromiseLike<unknown> }) =>
		void (await insert.onConflictDoNothing());

	for (const { id, ...person } of uploaders) {
		const values = { ...person, email: `${id}@photo-next.invalid` };
		await db
			.insert(user)
			.values({ id, ...values })
			.onConflictDoUpdate({ target: user.id, set: values });
	}
	await add(
		db
			.insert(storageConnection)
			.values({ id: owner, userId: owner, provider: 'sample', accountId: owner })
	);
	for (const [position, [slug, [name, nameEn]]] of Object.entries(categories).entries()) {
		await add(db.insert(category).values({ id: sampleId(slug), slug, name, position }));
		await db
			.update(category)
			.set({ nameEn })
			.where(eq(category.id, sampleId(slug)));
	}
	for (const [slug, [name, nameEn]] of Object.entries(tags)) {
		await add(db.insert(tag).values({ id: sampleId(slug), slug, name }));
		await db
			.update(tag)
			.set({ nameEn })
			.where(eq(tag.id, sampleId(slug)));
	}

	for (const [slug, name, categorySlug, tagSlugs, eventDate, photos, visibility] of albums) {
		const id = sampleId(slug);
		const takenAt = Date.parse(eventDate);
		await add(
			db.insert(file).values({
				id,
				key: `samples/photos/${slug}.webp`,
				url: `/samples/photos/${pictures[slug] ?? slug}.webp`,
				kind: 'album_thumbnail',
				mimeType: 'image/webp',
				size: 0,
				width: 960,
				height: 640,
				uploadedBy: owner
			})
		);
		const blur = await blurOf(`samples/photos/${pictures[slug] ?? slug}.webp`);
		await db.update(file).set({ blur }).where(eq(file.id, id));
		await add(
			db.insert(album).values({
				id,
				slug,
				name,
				eventDate,
				visibility: visibility ?? 'publish',
				faceSearch: withFaceSearch.includes(slug),
				categoryId: sampleId(categorySlug),
				thumbnailFileId: id,
				storageConnectionId: owner,
				createdBy: owner
			})
		);
		// Posted two days after the event, so the countdown is in the next year.
		await db
			.update(album)
			.set({ publishedAt: visibility ? null : new Date(takenAt + 2 * 24 * 60 * 60 * 1000) })
			.where(eq(album.id, id));
		for (const tagSlug of tagSlugs) {
			await add(db.insert(albumTag).values({ albumId: id, tagId: sampleId(tagSlug) }));
		}
		for (const [position, [sectionSlug, sectionName, sectionNameEn]] of (
			sections[slug] ?? []
		).entries()) {
			await add(
				db.insert(section).values({
					id: `${id}-${sectionSlug}`,
					albumId: id,
					slug: sectionSlug,
					name: sectionName,
					nameEn: sectionNameEn,
					position
				})
			);
		}
		const made = await samplePhotos(slug, eventDate, photos);
		// In parts, because one statement can only take so much.
		for (let from = 0; from < made.length; from += 500) {
			await addPhotos(db, id, made.slice(from, from + 500));
		}
	}

	for (const [slug, description] of Object.entries(descriptions)) {
		await db
			.update(album)
			.set({ description })
			.where(eq(album.id, sampleId(slug)));
	}

	for (const [slug, texts] of Object.entries(english)) {
		await db
			.update(album)
			.set(texts)
			.where(eq(album.id, sampleId(slug)));
	}

	for (const slug of withLogo) {
		const logoFileId = sampleId(`logo-${slug}`);
		await add(
			db.insert(file).values({
				id: logoFileId,
				key: `samples/logos/${slug}.webp`,
				url: `/samples/logos/${slug}.webp`,
				kind: 'album_logo',
				mimeType: 'image/webp',
				size: 0,
				uploadedBy: owner
			})
		);
		await db
			.update(album)
			.set({ logoFileId })
			.where(eq(album.id, sampleId(slug)));
	}
}

/** Adds many photos with a few statements. Those that are there already get the newest values. */
async function addPhotos(
	db: Db,
	albumId: string,
	photos: Awaited<ReturnType<typeof samplePhotos>>
) {
	const rows = sql`json_each(${JSON.stringify(photos)})`;
	const value = (name: string) => sql.raw(`(value ->> '${name}')`);
	for (const [kind, url, size, blur] of [
		['photo_thumb', 'thumbUrl', 'thumbSize', 'blur'],
		['photo_preview', 'fullUrl', 'size', 'none']
	]) {
		await db.run(sql`
			insert into file (id, key, url, kind, mime_type, size, blur, uploaded_by, created_at)
			select ${value('id')} || ${`-${kind}`}, 'samples/' || ${value('id')} || ${`-${kind}`},
				${value(url)}, ${kind}, ${kind === 'photo_thumb' ? 'image/webp' : 'image/jpeg'},
				${value(size)}, ${value(blur)}, ${value('uploadedBy')}, ${value('takenAt')}
			from ${rows} where true
			on conflict (id) do update set url = excluded.url, size = excluded.size,
				blur = excluded.blur`);
	}
	await db.run(sql`
		insert into photo
			(id, storage_connection_id, uploaded_by, status, storage_ref, thumb_file_id, preview_file_id,
				file_name, mime_type, size, checksum, width, height, taken_at, exif, created_at)
		select ${value('id')}, ${owner}, ${value('uploadedBy')}, 'ready', ${value('fullUrl')},
			${value('id')} || '-photo_thumb', ${value('id')} || '-photo_preview', ${value('fileName')},
			'image/jpeg', ${value('size')}, ${value('id')}, ${value('width')}, ${value('height')},
			${value('takenAt')}, ${value('exif')}, ${value('takenAt')}
		from ${rows} where true
		on conflict (id) do update set
			uploaded_by = excluded.uploaded_by, storage_ref = excluded.storage_ref,
			thumb_file_id = excluded.thumb_file_id, preview_file_id = excluded.preview_file_id,
			file_name = excluded.file_name, size = excluded.size, width = excluded.width,
			height = excluded.height, taken_at = excluded.taken_at, exif = excluded.exif`);
	await db.run(sql`
		insert into album_photo (album_id, photo_id, checksum, taken_at, added_by, created_at)
		select ${albumId}, ${value('id')}, ${value('id')}, ${value('takenAt')}, ${owner},
			${value('takenAt')}
		from ${rows} where true
		on conflict (album_id, photo_id) do update set taken_at = excluded.taken_at`);
	await db.run(sql`
		insert or ignore into photo_section (album_id, section_id, photo_id)
		select ${albumId}, section.value, photo.value ->> 'id'
		from json_each(${JSON.stringify(photos)}) as photo,
			json_each(photo.value -> 'sections') as section`);
}

/** Deletes everything addSamples() made, and leaves the rest alone. */
export async function removeSamples(db: Db) {
	const { user, storageConnection, category, tag, file, album, albumPhoto, photo } = schema;
	await db.delete(albumPhoto).where(like(albumPhoto.albumId, 'sample-%'));
	for (const table of [photo, album, file, tag, category, storageConnection, user]) {
		await db.delete(table).where(like(table.id, 'sample-%'));
	}
}
