import { createApi } from '#lib/api.js';
import { slugify } from '#lib/slug.js';
import { SlugDraft } from './slug-draft.svelte';
import type { StudioAlbum, Visibility } from './types';

const texts = ['name', 'nameEn', 'description', 'descriptionEn', 'date', 'category'] as const;
type Text = (typeof texts)[number];
type Values = Record<Text, string> & { tags: string[] };
type Key = keyof Values;

/** A slug that the server made up, because the name had no English letters. */
const madeUp = /^album-[0-9a-f]{8}$/;
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/** What people type about an album. Saves by itself, only what changed. */
export class AlbumDraft {
	readonly slug: SlugDraft;
	saving = $state(false);
	failed = $state(false);

	readonly #album: () => StudioAlbum;
	/** Loads the album again, so that the page has what was saved. */
	readonly #refresh: () => Promise<unknown>;
	#edits = $state.raw<Partial<Values>>({});
	/** The slug follows the name until someone writes their own, or the album is out. */
	#followsName: boolean;

	constructor(album: () => StudioAlbum, refresh: () => Promise<unknown>) {
		this.#album = album;
		this.#refresh = refresh;
		this.#followsName = madeUp.test(album().slug);
		this.slug = new SlugDraft(
			() => album().slug,
			async (slug) => {
				const { data } = await createApi(location.origin).internal['album-slug'].get({
					query: { slug, album: album().id }
				});
				return data?.free ?? true;
			}
		);
	}

	get<K extends Key>(key: K): Values[K] {
		return (this.#edits[key] ?? this.#album()[key] ?? '') as Values[K];
	}
	set<K extends Key>(key: K, value: Values[K]) {
		this.failed = false;
		this.#edits = { ...this.#edits, [key]: value };
	}

	// Not `$derived`, because those stop with the page while a last save may still be running.
	get nameMissing() {
		return !this.get('name').trim();
	}
	/** What the server does not have yet. */
	get changes() {
		const album = this.#album();
		const changed: Partial<Record<Text, string | null>> & { tags?: string[] } = {};
		for (const key of texts) {
			const value = this.get(key).trim() || null;
			if (value !== album[key] && !(key === 'name' && !value)) changed[key] = value;
		}
		if (!same(this.get('tags'), album.tags)) changed.tags = this.get('tags');
		return changed;
	}
	get changed() {
		return Object.keys(this.changes).length > 0;
	}

	#route = () => createApi(location.origin).v1.albums({ album: this.#album().id });

	save = async (): Promise<void> => {
		if (this.saving || !this.changed) return;
		const { name, ...changes } = this.changes;
		const sent = this.#edits;
		this.saving = true;
		this.failed = false;
		try {
			const slug = name ? await this.#slugFor(name) : undefined;
			const { error } = await this.#route().patch(
				{ ...changes, ...(name && { name }), ...(slug && { slug }) },
				// Goes on when people close the page right after typing.
				{ fetch: { keepalive: true } }
			);
			if (error) throw new Error(error.value?.code);
			await this.#refresh();
			// From here on the album has them, unless someone is still typing.
			this.#edits = Object.fromEntries(
				Object.entries(this.#edits).filter(
					([key, value]) =>
						!same(value, sent[key as Key]) || (typeof value === 'string' && value !== value.trim())
				)
			);
		} catch {
			this.failed = true;
		} finally {
			this.saving = false;
		}
		// Typed while the last one was on its way.
		if (!this.failed && this.changed && this.#edits !== sent) await this.save();
	};

	/** A new slug for an album whose link nobody has used yet. */
	async #slugFor(name: string) {
		const { visibility, slug } = this.#album();
		const wanted = slugify(name);
		if (!this.#followsName || visibility !== 'hide' || !wanted || wanted === slug) return;
		if (this.slug.changed) return;
		const { data } = await createApi(location.origin).internal['album-slug'].get({
			query: { name }
		});
		return data?.slug;
	}

	/** Saves the slug that was typed. Not by itself, because it breaks the links people have. */
	async saveSlug() {
		if (!this.slug.changed || this.slug.problem) return;
		const { value: slug } = this.slug;
		this.saving = true;
		this.failed = false;
		try {
			const { error } = await this.#route().patch({ slug });
			if (error?.value?.code === 'slug-taken') return this.slug.markTaken();
			if (error) throw new Error(error.value?.code);
			this.#followsName = false;
			await this.#refresh();
			this.slug.reset();
		} catch {
			this.failed = true;
		} finally {
			this.saving = false;
		}
	}

	async show(visibility: Visibility) {
		this.saving = true;
		this.failed = false;
		try {
			const { error } = await this.#route().patch({ visibility });
			if (error) throw new Error(error.value?.code);
			if (visibility !== 'hide') this.#followsName = false;
			await this.#refresh();
		} catch {
			this.failed = true;
		} finally {
			this.saving = false;
		}
	}
}
