import type { AlbumRoute, Settle } from './photo-changes.svelte';
import type { StudioAlbum } from './types';

type Section = StudioAlbum['sections'][number];
type Names = Pick<Section, 'name' | 'nameEn'>;
/** `slug` in `saved` comes with saving. Until then the section goes by its `key`. */
export type NewSection = Names & { key: string; saved: { slug?: string } };

const same = (a: string[], b: string[]) => a.join() === b.join();

/** What is not saved yet about the sections of an album: new ones, names, order and which go away. */
export class SectionChanges {
	readonly #saved: () => Section[];
	#added = $state.raw<NewSection[]>([]);
	#names = $state.raw<Record<string, Partial<Names>>>({});
	#removed = $state.raw<string[]>([]);
	#order = $state.raw<string[]>([]);

	constructor(saved: () => Section[]) {
		this.#saved = saved;
	}

	/** Without a wish for their order. */
	get #unordered(): Section[] {
		return [
			...this.#saved()
				.filter(({ slug }) => !this.#removed.includes(slug))
				.map((section) => ({ ...section, ...this.#names[section.slug] })),
			...this.#added.map(({ key, name, nameEn }) => ({ slug: key, name, nameEn, photos: 0 }))
		];
	}
	/** The sections as they will be. `photos` is what the server counted. */
	get list(): Section[] {
		const place = ({ slug }: Section) => {
			const found = this.#order.indexOf(slug);
			// Someone else may have added one.
			return found < 0 ? Infinity : found;
		};
		return this.#order.length
			? this.#unordered.toSorted((a, b) => (place(a) === place(b) ? 0 : place(a) - place(b)))
			: this.#unordered;
	}
	get #renamed() {
		return this.#saved().filter(({ slug, name, nameEn }) => {
			const names = { name, nameEn, ...this.#names[slug] };
			return !this.#removed.includes(slug) && (names.name !== name || names.nameEn !== nameEn);
		});
	}
	get #reordered() {
		const slugs = (sections: Section[]) => sections.map(({ slug }) => slug);
		return !same(slugs(this.list), slugs(this.#unordered));
	}
	get changed() {
		return (
			this.#added.length > 0 ||
			this.#saved().some(({ slug }) => this.#removed.includes(slug)) ||
			this.#renamed.length > 0 ||
			this.#reordered
		);
	}

	isNew = (slug: string) => this.#added.find(({ key }) => key === slug);

	add(name: string) {
		// No slug has a tilde.
		const key = `~${crypto.randomUUID()}`;
		this.#added = [...this.#added, { key, name, nameEn: null, saved: {} }];
		return key;
	}
	rename(slug: string, names: Partial<Names>) {
		if (this.isNew(slug))
			this.#added = this.#added.map((one) => (one.key === slug ? { ...one, ...names } : one));
		else this.#names = { ...this.#names, [slug]: { ...this.#names[slug], ...names } };
	}
	move(from: number, by: number) {
		const slugs = this.list.map(({ slug }) => slug);
		slugs.splice(from + by, 0, ...slugs.splice(from, 1));
		this.#order = slugs;
	}
	remove(slug: string) {
		if (this.isNew(slug)) this.#added = this.#added.filter(({ key }) => key !== slug);
		else this.#removed = [...this.#removed, slug];
	}
	reset() {
		this.#added = [];
		this.#names = {};
		this.#removed = [];
		this.#order = [];
	}

	/** Undefined for a section that goes away or is gone. */
	slugOf = (section: string) => {
		const added = this.isNew(section);
		if (added) return added.saved.slug;
		return this.list.find(({ slug }) => slug === section)?.slug;
	};

	/** `onmade` is told the slug of each new one. Throws when something fails. */
	async save(route: AlbumRoute, settle: Settle, onmade: (key: string, slug: string) => void) {
		const check = ({ error, status }: { error: unknown; status: number }, gone = false) => {
			if (error && !(gone && status === 404)) throw new Error('Section not saved');
		};
		const reordered = this.#reordered;
		for (const { key, name, nameEn, saved } of this.#added) {
			const made = await route.sections.post({ name, nameEn });
			check(made);
			const slug = made.data!.slug;
			saved.slug = slug;
			settle.push(() => {
				this.#added = this.#added.filter((one) => one.key !== key);
				this.#order = this.#order.map((one) => (one === key ? slug : one));
				onmade(key, slug);
			});
		}
		for (const { slug } of this.#saved().filter(({ slug }) => this.#removed.includes(slug))) {
			check(await route.sections({ section: slug }).delete(), true);
			settle.push(() => (this.#removed = this.#removed.filter((one) => one !== slug)));
		}
		for (const { slug } of this.#renamed) {
			check(await route.sections({ section: slug }).patch(this.#names[slug]));
			settle.push(() => {
				this.#names = Object.fromEntries(
					Object.entries(this.#names).filter(([one]) => one !== slug)
				);
			});
		}
		if (reordered) {
			const sections = this.list.map(({ slug }) => this.isNew(slug)?.saved.slug ?? slug);
			check(await route.sections.put({ sections }));
			settle.push(() => (this.#order = []));
		}
	}
}
