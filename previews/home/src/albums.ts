export type CategoryId = 'campus' | 'concert' | 'sport' | 'graduation' | 'culture' | 'workshop';

export type Album = {
	slug: string;
	name: string;
	category: CategoryId;
	tags: string[];
	date: string;
	photos: number;
};

export const categories: Record<CategoryId, { th: string; en: string }> = {
	campus: { th: 'กิจกรรมมหาลัย', en: 'Campus' },
	concert: { th: 'คอนเสิร์ต', en: 'Concerts' },
	sport: { th: 'กีฬา', en: 'Sports' },
	graduation: { th: 'รับปริญญา', en: 'Graduation' },
	culture: { th: 'ประเพณี', en: 'Traditions' },
	workshop: { th: 'ค่ายและเวิร์กช็อป', en: 'Workshops' }
};

/** Made-up albums, newest first. Pictures are drawn by scripts/draw-photos.mjs. */
export const albums = (
	[
		['winter-market-2026', 'Winter Market 2026', 'campus', ['กลางคืน', 'ร้านค้า'], '2026-12-19', 412],
		['music-in-the-park-8', 'ดนตรีในสวน ครั้งที่ 8', 'concert', ['กลางคืน', 'วงดนตรี'], '2026-12-12', 638],
		['color-sports-2026', 'กีฬาสีสัมพันธ์ 2569', 'sport', ['กลางแจ้ง', 'เฟรชชี่'], '2026-12-05', 1204],
		['loy-krathong-2026', 'ลอยกระทง 2569', 'culture', ['กลางคืน', 'ริมน้ำ'], '2026-11-24', 356],
		['graduation-2026', 'พิธีรับปริญญา 2569', 'graduation', ['บัณฑิต'], '2026-11-21', 1870],
		[
			'graduation-rehearsal-2026',
			'วันซ้อมรับปริญญา 2569',
			'graduation',
			['บัณฑิต', 'กลางแจ้ง'],
			'2026-11-18',
			942
		],
		['hack-night-2026', 'Hack Night 2026', 'workshop', ['กลางคืน', 'เทค'], '2026-10-31', 287],
		[
			'rooftop-sessions-3',
			'Rooftop Sessions #3',
			'concert',
			['วงดนตรี', 'กลางคืน'],
			'2026-10-17',
			304
		],
		['freshy-basketball-final', 'บาสเฟรชชี่ รอบชิงชนะเลิศ', 'sport', ['เฟรชชี่'], '2026-09-26', 521],
		[
			'freshy-night-2026',
			'Freshy Night 2026',
			'concert',
			['เฟรชชี่', 'กลางคืน', 'วงดนตรี'],
			'2026-09-12',
			1436
		],
		['wai-khru-2026', 'พิธีไหว้ครู 2569', 'culture', ['เฟรชชี่'], '2026-08-27', 268],
		['kids-code-camp', 'ค่ายสอนน้องเขียนโค้ด', 'workshop', ['เทค'], '2026-08-08', 395],
		['open-house-2026', 'Open House 2026', 'campus', ['กลางแจ้ง', 'เทค'], '2026-07-18', 744],
		['orientation-2026', 'ปฐมนิเทศนักศึกษาใหม่ 2569', 'campus', ['เฟรชชี่'], '2026-07-04', 610],
		['sunrise-run-2026', 'วิ่งรับอรุณ Mini Marathon', 'sport', ['กลางแจ้ง'], '2026-05-17', 1088],
		['songkran-2026', 'สงกรานต์ 2569', 'culture', ['กลางแจ้ง'], '2026-04-13', 477],
		[
			'graduates-portrait-day',
			'วันถ่ายภาพหมู่บัณฑิต',
			'graduation',
			['บัณฑิต', 'กลางแจ้ง'],
			'2026-03-14',
			233
		],
		['old-town-photo-walk', 'Photo Walk ย่านเมืองเก่า', 'workshop', ['กลางแจ้ง'], '2026-02-21', 189],
		['acoustic-afternoon', 'Acoustic Afternoon', 'concert', ['วงดนตรี'], '2026-08-22', 276],
		['band-audition-2026', 'ออดิชันวงดนตรี 2569', 'concert', ['วงดนตรี', 'เฟรชชี่'], '2026-06-20', 318],
		['club-fair-2026', 'ตลาดนัดชมรม 2569', 'campus', ['กลางแจ้ง', 'เฟรชชี่'], '2026-08-15', 583],
		[
			'valentine-market-2026',
			'Valentine Market 2026',
			'campus',
			['กลางคืน', 'ร้านค้า'],
			'2026-02-13',
			341
		],
		['freshy-football-2026', 'ฟุตบอลเฟรชชี่ 2569', 'sport', ['เฟรชชี่', 'กลางแจ้ง'], '2026-09-19', 692],
		['one-day-web-workshop', 'เวิร์กช็อปทำเว็บในวันเดียว', 'workshop', ['เทค'], '2026-06-06', 154]
	].map(([slug, name, category, tags, date, photos]) => ({
		slug,
		name,
		category,
		tags,
		date,
		photos
	})) as Album[]
).sort((a, b) => b.date.localeCompare(a.date));

export const tags = [...new Set(albums.flatMap((album) => album.tags))]
	.map((name) => ({ name, count: albums.filter((album) => album.tags.includes(name)).length }))
	.sort((a, b) => b.count - a.count);

/** Shot 0 is the cover, 1 to 3 are smaller pictures from the same album. */
export const photoUrl = (album: Album, shot = 0) => `./photos/${album.slug}-${shot}.webp`;

export function search(list: Album[], query: string) {
	const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
	return list.filter((album) => {
		const { th, en } = categories[album.category];
		const text = [album.name, album.slug, th, en, ...album.tags].join(' ').toLowerCase();
		return words.every((word) => text.includes(word));
	});
}
