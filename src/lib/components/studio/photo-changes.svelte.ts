import { createApi } from '#lib/api.js';
import type { StudioPhoto } from './types';

export type AlbumRoute = ReturnType<ReturnType<typeof createApi>['v1']['albums']>;
/** Runs once the page has what was saved, so that nothing on it jumps back in between. */
export type Settle = (() => void)[];

/** `photo` as it is saved. `into`: the sections it goes into (true) or leaves (false). */
type Edit = { photo: StudioPhoto; into: Record<string, boolean>; gone?: boolean };

/** The API takes this many at a time. */
const most = 500;
const sectionsOf = ({ photo, into }: Edit) => [
	...photo.sections.filter((slug) => !(slug in into)),
	...Object.keys(into).filter((slug) => into[slug])
];

/** What is not saved yet about the photos of an album: their sections, and which ones go away. */
export class PhotoChanges {
	// eslint-disable-next-line svelte/prefer-svelte-reactivity -- always replaced, never changed
	#edits = $state.raw<ReadonlyMap<string, Edit>>(new Map());

	get changed() {
		return this.#edits.size > 0;
	}
	/** How many photos saving deletes. */
	get leaving() {
		return [...this.#edits.values()].filter(({ gone }) => gone).length;
	}
	/** Every photo that has a change, as it is saved. */
	get photos() {
		return [...this.#edits.values()].map(({ photo }) => photo);
	}

	/** A photo as it will be. Undefined when it goes away. */
	after(photo: StudioPhoto): StudioPhoto | undefined {
		const edit = this.#edits.get(photo.id);
		if (!edit) return photo;
		return edit.gone ? undefined : { ...photo, sections: sectionsOf(edit) };
	}
	/** How many photos more or less will be where `belongs` says. */
	difference(belongs: (photo: StudioPhoto) => boolean) {
		let sum = 0;
		for (const { photo } of this.#edits.values()) {
			const after = this.after(photo);
			sum += Number(Boolean(after && belongs(after))) - Number(belongs(photo));
		}
		return sum;
	}

	#change(ids: Iterable<string>, change: (id: string, edit?: Edit) => Edit | undefined) {
		// eslint-disable-next-line svelte/prefer-svelte-reactivity -- replaces the one before
		const edits = new Map(this.#edits);
		for (const id of ids) {
			const edit = change(id, edits.get(id));
			if (!edit) {
				edits.delete(id);
				continue;
			}
			// What is saved already is no change.
			const into = Object.fromEntries(
				Object.entries(edit.into).filter(
					([slug, put]) => edit.photo.sections.includes(slug) !== put
				)
			);
			if (edit.gone || Object.keys(into).length) edits.set(id, { ...edit, into });
			else edits.delete(id);
		}
		this.#edits = edits;
	}

	put(photos: StudioPhoto[], section: string, into: boolean) {
		// eslint-disable-next-line svelte/prefer-svelte-reactivity -- only for this call
		const byId = new Map(photos.map((photo) => [photo.id, photo]));
		this.#change(byId.keys(), (id, edit = { photo: byId.get(id)!, into: {} }) => ({
			...edit,
			into: { ...edit.into, [section]: into }
		}));
	}
	remove(photos: StudioPhoto[]) {
		// eslint-disable-next-line svelte/prefer-svelte-reactivity -- only for this call
		const byId = new Map(photos.map((photo) => [photo.id, photo]));
		this.#change(byId.keys(), (id, edit = { photo: byId.get(id)!, into: {} }) => ({
			...edit,
			gone: true
		}));
	}
	reset() {
		// eslint-disable-next-line svelte/prefer-svelte-reactivity -- as above
		this.#edits = new Map();
	}
	/** A new section got its slug. */
	rename(from: string, to: string) {
		this.#change(this.#edits.keys(), (_, edit) => {
			const { [from]: put, ...into } = edit!.into;
			return put === undefined ? edit : { ...edit!, into: { ...into, [to]: put } };
		});
	}

	#saved(ids: string[], section: string, put: boolean) {
		this.#change(ids, (_, edit) => {
			if (!edit) return;
			const others = edit.photo.sections.filter((slug) => slug !== section);
			return { ...edit, photo: { ...edit.photo, sections: put ? [...others, section] : others } };
		});
	}

	/** `slugOf` is undefined for a section that goes away or is gone. Throws when something fails. */
	async save(route: AlbumRoute, slugOf: (section: string) => string | undefined, settle: Settle) {
		const edits = [...this.#edits.values()];
		const gone = edits.filter((edit) => edit.gone).map(({ photo }) => photo.id);
		const stay = edits.filter((edit) => !edit.gone);
		// eslint-disable-next-line svelte/prefer-svelte-reactivity -- only for this call
		const sections = new Set(stay.flatMap(({ into }) => Object.keys(into)));
		for (const section of sections) {
			const slug = slugOf(section);
			const idsOf = (put: boolean) =>
				stay.filter(({ into }) => into[section] === put).map(({ photo }) => photo.id);
			const [add, remove] = [idsOf(true), idsOf(false)];
			for (let from = 0; from < Math.max(add.length, remove.length); from += most) {
				const part = { add: add.slice(from, from + most), remove: remove.slice(from, from + most) };
				if (slug) {
					const { error } = await route.sections({ section: slug }).photos.patch(part);
					if (error) throw new Error(error.value?.code);
				}
				settle.push(() => {
					this.#saved(part.add, slug ?? section, true);
					this.#saved(part.remove, slug ?? section, false);
				});
			}
		}
		for (let from = 0; from < gone.length; from += most) {
			const photos = gone.slice(from, from + most);
			const { error } = await route.photos.delete({ photos });
			if (error) throw new Error(error.value?.code);
			settle.push(() => this.#change(photos, () => undefined));
		}
	}
}
