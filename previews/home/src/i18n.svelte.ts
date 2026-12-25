import type { Album } from './albums';

const messages = {
	th: {
		login: 'เข้าสู่ระบบ',
		switchTo: 'EN',
		switchLabel: 'Switch to English',
		albums: 'อัลบั้ม',
		search: 'ค้นหาอัลบั้ม',
		clear: 'ล้างคำค้นหา',
		all: 'ทั้งหมด',
		category: 'หมวด',
		more: 'ดูอัลบั้มเก่ากว่านี้',
		none: 'ไม่พบอัลบั้มที่ตรงกัน',
		reset: 'ดูอัลบั้มทั้งหมด',
		months: 'เลือกเดือน',
		tags: 'แท็ก',
		seeAll: 'ดูทั้งหมด',
		seeLess: 'ย่อ',
		previous: 'ก่อนหน้า',
		next: 'ถัดไป',
		story: 'รูปเดินทางจากช่างภาพสองคน ผ่านคนดูแลห้องเซิร์ฟเวอร์และวัยรุ่นเขียนเว็บ ไปถึงอัลบั้ม',
		footer: 'ดูและดาวน์โหลดรูปได้โดยไม่ต้องเข้าสู่ระบบ',
		sample: 'อัลบั้มและรูปในหน้านี้เป็นตัวอย่าง',
		photos: (n: string) => `${n} รูป`,
		albumCount: (n: number) => `${n} อัลบั้ม`
	},
	en: {
		login: 'Log in',
		switchTo: 'ไทย',
		switchLabel: 'เปลี่ยนเป็นภาษาไทย',
		albums: 'Albums',
		search: 'Search albums',
		clear: 'Clear search',
		all: 'All',
		category: 'Category',
		more: 'Show older albums',
		none: 'No matching albums',
		reset: 'Show all albums',
		months: 'Choose a month',
		tags: 'Tags',
		seeAll: 'See all',
		seeLess: 'Show less',
		previous: 'Previous',
		next: 'Next',
		story:
			'Photos travel from two photographers, past a server room keeper and a young web coder, into an album',
		footer: 'View and download photos without logging in',
		sample: 'Albums and pictures here are samples',
		photos: (n: string) => `${n} photos`,
		albumCount: (n: number) => `${n} album${n === 1 ? '' : 's'}`
	}
};

class I18n {
	lang = $state<'th' | 'en'>('th');
	t = $derived(messages[this.lang]);
	#locale = $derived(this.lang === 'th' ? 'th-TH' : 'en-GB');

	#format(date: string, options: Intl.DateTimeFormatOptions) {
		return new Date(`${date}T12:00:00`).toLocaleDateString(this.#locale, options);
	}
	date = (album: Album) =>
		this.#format(album.date, { day: 'numeric', month: 'short', year: 'numeric' });
	day = (album: Album) => this.#format(album.date, { day: 'numeric' });
	weekday = (album: Album) => this.#format(album.date, { weekday: 'short' });
	month = (month: string) => this.#format(`${month}-01`, { month: 'long' });
	shortMonth = (month: string) => this.#format(`${month}-01`, { month: 'short' });
	year = (month: string) =>
		new Date(`${month}-01T12:00:00`).getFullYear() + (this.lang === 'th' ? 543 : 0);
	photos = (album: Album) => this.t.photos(album.photos.toLocaleString(this.#locale));
	toggle = () => (this.lang = this.lang === 'th' ? 'en' : 'th');
}

export const i18n = new I18n();
