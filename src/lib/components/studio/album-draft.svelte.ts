import { createApi } from '#lib/api.js';
import { slugify } from '#lib/slug.js';
import type { UploadTarget } from '#lib/uploads.svelte.js';
import { most, PhotoChanges, type Settle } from './photo-changes.svelte';
import { SectionChanges } from './section-changes.svelte';
import { SlugDraft } from './slug-draft.svelte';
import { savedPhotos } from './studio-photos.svelte';
import type { StudioAlbum, StudioPhoto, Visibility } from './types';

const texts = ['name', 'nameEn', 'description', 'descriptionEn', 'date', 'category'] as const;
type Text = (typeof texts)[number];
type Values = Record<Text, string> & {
	tags: string[];
	visibility: Visibility;
	faceSearch: boolean;
};
type Key = keyof Values;
/** `url` shows it. A picture of their own has a `file`, a cover from the album a `photo`. */
type Picture = { url: string | null; file?: Blob; blur?: string; photo?: string };
export type PictureKind = 'cover' | 'logo';

/** A slug that the server made up, because the name had no English letters. */
const madeUp = /^album-[0-9a-f]{8}$/;
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
/** From the fewest people who see the album to the most. */
const openness: Visibility[] = ['hide', 'unlist', 'publish'];

/** Everything that people changed about an album and did not save yet. */
export class AlbumDraft {
	readonly slug: SlugDraft;
	readonly sections: SectionChanges;
	readonly photos = new PhotoChanges();
	saving = $state(false);
	failed = $state(false);

	readonly #album: () => StudioAlbum;
	/** Loads the page again, so that it has what was saved. */
	readonly #refresh: () => Promise<unknown>;
	#edits = $state.raw<Partial<Values>>({});
	#pictures = $state.raw<Partial<Record<PictureKind, Picture>>>({});
	/** The slug follows the name until someone writes their own, or the album is out. */
	#followsName: boolean;

	constructor(album: () => StudioAlbum, refresh: () => Promise<unknown>) {
		this.#album = album;
		this.#refresh = refresh;
		this.#followsName = madeUp.test(album().slug);
		this.sections = new SectionChanges(() => album().sections);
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

	/** The album as it will be. */
	readonly album = $derived.by((): StudioAlbum => {
		const album = this.#album();
		const { cover, logo } = this.#pictures;
		return {
			...album,
			photos: album.photos + this.photos.difference(() => true),
			unsorted: album.unsorted + this.photos.difference(({ sections }) => !sections.length),
			sections: this.sections.list.map((section) => ({
				...section,
				photos:
					section.photos + this.photos.difference(({ sections }) => sections.includes(section.slug))
			})),
			coverUrl: cover ? cover.url : album.coverUrl,
			logoUrl: logo ? logo.url : album.logoUrl
		};
	});

	get<K extends Key>(key: K): Values[K] {
		return (this.#edits[key] ?? this.#album()[key] ?? '') as Values[K];
	}
	set<K extends Key>(key: K, value: Values[K]) {
		this.#edits = { ...this.#edits, [key]: value };
	}

	get nameMissing() {
		return !this.get('name').trim();
	}
	/** What was typed or chosen and the server does not have yet. */
	get #values() {
		const album = this.#album();
		const changed: Partial<Record<Text, string | null>> & {
			tags?: string[];
			visibility?: Visibility;
			faceSearch?: boolean;
		} = {};
		for (const key of texts) {
			const value = this.get(key).trim() || null;
			if (value !== album[key]) changed[key] = value;
		}
		if (!same(this.get('tags'), album.tags)) changed.tags = this.get('tags');
		if (this.get('visibility') !== album.visibility) changed.visibility = this.get('visibility');
		const faceSearch = Boolean(this.get('faceSearch'));
		if (faceSearch !== Boolean(album.faceSearch)) changed.faceSearch = faceSearch;
		return changed;
	}
	get changed() {
		return (
			Object.keys(this.#values).length > 0 ||
			Object.keys(this.#pictures).length > 0 ||
			this.slug.changed ||
			this.sections.changed ||
			this.photos.changed
		);
	}
	/** Something was typed that cannot be saved. */
	get problem() {
		return this.nameMissing ? 'name' : this.slug.problem ? 'slug' : undefined;
	}

	/** Undefined goes back to the one that is saved. */
	#setPicture(kind: PictureKind, picture?: Picture) {
		const { [kind]: before, ...others } = this.#pictures;
		if (before?.file && before.url) URL.revokeObjectURL(before.url);
		this.#pictures = picture ? { ...others, [kind]: picture } : others;
	}
	useFile(kind: PictureKind, { file, blur }: { file: Blob; blur: string }) {
		this.#setPicture(kind, { file, blur, url: URL.createObjectURL(file) });
	}
	removeLogo() {
		this.#setPicture('logo', this.#album().logoUrl ? { url: null } : undefined);
	}
	useAsCover({ id, thumbUrl }: StudioPhoto) {
		this.#setPicture('cover', { photo: id, url: thumbUrl });
	}
	/** Another photo of the album than now. */
	async shuffleCover() {
		const { photos, coverUrl } = this.album;
		const place = Math.floor(Math.random() * photos);
		const all = await savedPhotos(this.#album().id, {}, ({ length }) => length > place + 1);
		const fit = all.filter(({ thumbUrl }) => thumbUrl !== coverUrl);
		const found = fit[Math.min(place, fit.length - 1)];
		if (found) this.useAsCover(found);
	}

	/** Deletes photos at once. Other changes stay unsaved. Returns whether all of them are gone. */
	async deletePhotos(ids: string[]) {
		const { photos } = createApi(location.origin).v1.albums({ album: this.#album().id });
		const gone: string[] = [];
		while (gone.length < ids.length) {
			const part = ids.slice(gone.length, gone.length + most);
			const { error } = await photos.delete({ photos: part }).catch(() => ({ error: true }));
			if (error) break;
			gone.push(...part);
		}
		// Also after a failure, because someone else may have deleted some.
		await this.#refresh().catch(() => undefined);
		this.photos.forget(gone);
		const cover = this.#pictures.cover?.photo;
		if (cover && gone.includes(cover)) this.#setPicture('cover');
		return gone.length === ids.length;
	}
	/** Its photos stay in the album. */
	async removeSection(slug: string) {
		const saved = this.#album().sections.find((section) => section.slug === slug);
		// Or nobody could see which photos are in no section then.
		const photos = saved?.photos ? await savedPhotos(this.#album().id, { section: slug }) : [];
		this.photos.put([...photos, ...this.photos.photos], slug, false);
		this.sections.remove(slug);
	}
	/** Where photos go that are uploaded to this section, which may not be saved yet. */
	target(section?: string): UploadTarget {
		const { id, name } = this.#album();
		const unsaved = section && this.sections.isNew(section);
		return { album: { id, name }, ...(unsaved ? { unsaved } : { section }) };
	}

	/** Back to what was saved last. */
	reset() {
		this.#edits = {};
		this.slug.reset();
		this.#setPicture('cover');
		this.#setPicture('logo');
		this.sections.reset();
		this.photos.reset();
		this.failed = false;
	}

	/** Returns whether all of it was saved. What was not stays here. */
	async save() {
		if (this.saving || this.problem) return false;
		const settle: Settle = [];
		this.saving = true;
		this.failed = false;
		try {
			await this.#send(settle);
		} catch {
			this.failed = true;
		}
		// Also after a failure, because a part may be saved, or someone else changed something.
		await this.#refresh().catch(() => (this.failed = true));
		for (const done of settle) done();
		this.saving = false;
		return !this.failed;
	}

	async #send(settle: Settle) {
		const { id, visibility: before } = this.#album();
		const route = createApi(location.origin).v1.albums({ album: id });
		const sent = this.#edits;
		const forget = (keys: string[]) =>
			settle.push(() => {
				this.#edits = Object.fromEntries(
					// Not what someone typed in the meantime.
					Object.entries(this.#edits).filter(
						([key, value]) => !keys.includes(key) || !same(value, sent[key as Key])
					)
				);
			});

		// Hides the album first, and only shows it to more people once everything else is in place.
		const { visibility, name, ...others } = this.#values;
		const opens = visibility && openness.indexOf(visibility) > openness.indexOf(before);
		const { cover, logo } = this.#pictures;
		const typedSlug = this.slug.changed ? this.slug.value : undefined;
		const slug = typedSlug ?? (name ? await this.#slugFor(name) : undefined);
		const values = {
			...others,
			...(name && { name }),
			...(slug && { slug }),
			...(visibility && !opens && { visibility }),
			...(cover?.photo && { cover: cover.photo })
		};
		if (Object.keys(values).length) {
			const { error } = await route.patch(values);
			if (error?.value?.code === 'slug-taken') this.slug.markTaken();
			if (error) throw new Error(error.value?.code);
			forget([...texts, 'tags', 'faceSearch', ...(opens ? [] : ['visibility'])]);
			if (typedSlug) {
				this.#followsName = false;
				settle.push(() => this.slug.value === typedSlug && this.slug.reset());
			}
		}

		await this.sections.save(route, settle, (key, slug) => this.photos.rename(key, slug));
		await this.photos.save(route, this.sections.slugOf, settle);

		for (const [kind, picture] of [
			['cover', cover],
			['logo', logo]
		] as const) {
			if (!picture) continue;
			if (picture.file) {
				// Nothing waits for a logo, which is small.
				const query =
					kind === 'cover' && picture.blur ? `?blur=${encodeURIComponent(picture.blur)}` : '';
				const { ok } = await fetch(`/api/v1/albums/${id}/${kind}${query}`, {
					method: 'PUT',
					body: picture.file
				});
				if (!ok) throw new Error('Picture not saved');
			} else if (kind === 'logo') {
				const { error } = await route.logo.delete();
				if (error) throw new Error('Logo not deleted');
			}
			settle.push(() => this.#pictures[kind] === picture && this.#setPicture(kind));
		}

		if (opens) {
			const { error } = await route.patch({ visibility });
			if (error) throw new Error(error.value?.code);
			this.#followsName = false;
			forget(['visibility']);
		}
	}

	/** A new slug for an album whose link nobody has used yet. */
	async #slugFor(name: string) {
		const { visibility, slug } = this.#album();
		const wanted = slugify(name);
		if (!this.#followsName || visibility !== 'hide' || !wanted || wanted === slug) return;
		const { data } = await createApi(location.origin).internal['album-slug'].get({
			query: { name }
		});
		return data?.slug;
	}
}
