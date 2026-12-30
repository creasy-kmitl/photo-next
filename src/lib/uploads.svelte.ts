import type { SmallCopies } from './prepare-photo';
import { isTooLarge, photoType, type PhotoType } from './photo-type';

/** How many photos people can send at a time. The rest waits until they ask for it. */
export const mostAtOnce = 50;

/** Why a photo was not sent. Those in `lost` cannot be helped by trying again. */
export type UploadProblem =
	| 'type'
	| 'size'
	| 'unreadable'
	| 'heic'
	| 'heic-limit'
	| 'network'
	| 'storage'
	| 'disconnected'
	| 'full'
	| 'login'
	| 'album-gone'
	| 'section-gone'
	| 'elsewhere'
	| 'failed';
const lost: UploadProblem[] = [
	'type',
	'size',
	'unreadable',
	'heic',
	'heic-limit',
	'album-gone',
	'section-gone'
];

/** These stop the other photos of the album too. They wait until people try again. */
const stopsAll: UploadProblem[] = ['disconnected', 'full'];

/**
 * Where photos go. `unsaved`: a section that people made and did not save yet. Its slug comes when
 * they do, maybe while photos are on their way.
 */
export type UploadTarget = {
	album: { id: string; name: string };
	section?: string;
	unsaved?: { key: string; saved: { slug?: string } };
};

export class Upload {
	readonly id = crypto.randomUUID();
	status = $state<'waiting' | 'sending' | 'done' | 'same' | 'failed'>('waiting');
	problem = $state<UploadProblem>();
	/** From 0 to 100. */
	progress = $state(0);
	/** Address of a small picture, once there is one. */
	picture = $state<string>();
	readonly abort = { current: new AbortController() };

	constructor(
		readonly file: File,
		readonly target: UploadTarget
	) {}

	get canRetry() {
		return this.status === 'failed' && !lost.includes(this.problem!);
	}
}

export type SentPhoto = {
	id: string;
	name: string;
	thumbUrl: string | null;
	takenAt: string;
	sections: string[];
	/** Whether this person may delete it. Always, because they just added it. */
	canDelete: boolean;
};
/**
 * `photo` is missing when the album had it already. Then only its section can be new. `unsaved` is
 * the key of a section that the photo still has to be put in.
 */
export type Finished = {
	album: string;
	id: string;
	section?: string;
	unsaved?: string;
	photo?: SentPhoto;
};

class Failure extends Error {
	constructor(readonly problem: UploadProblem) {
		super(problem);
	}
}
const problems: Record<string, UploadProblem> = {
	'photo-type-not-supported': 'type',
	'photo-too-large': 'size',
	'photo-damaged': 'network',
	'storage-disconnected': 'disconnected',
	'storage-failed': 'storage',
	'storage-full': 'full',
	'no-such-section': 'section-gone',
	'original-missing': 'elsewhere',
	'copy-unusable': 'unreadable',
	'photo-not-convertible': 'heic',
	'convert-limit-reached': 'heic-limit'
};
function failure(status: number, body: string) {
	let code: unknown;
	try {
		code = (JSON.parse(body) as { code?: unknown }).code;
	} catch {
		// Not from our own server. The status has to do.
	}
	const known = typeof code === 'string' ? problems[code] : undefined;
	if (known) return new Failure(known);
	if (status === 401 || status === 403) return new Failure('login');
	return new Failure(status === 404 ? 'album-gone' : 'failed');
}

type Sending = { type?: string; signal: AbortSignal; onprogress?: (part: number) => void };

/** Like `fetch`, which cannot tell how much was sent. */
const send = (method: string, url: string, body: Blob | FormData | null, options: Sending) =>
	new Promise<Blob>((done, fail) => {
		const { type, signal, onprogress } = options;
		signal.throwIfAborted();
		const request = new XMLHttpRequest();
		request.open(method, url);
		request.responseType = 'blob';
		if (type) request.setRequestHeader('content-type', type);
		request.upload.onprogress = ({ loaded, total }) => onprogress?.(total ? loaded / total : 0);
		request.onload = async () => {
			const answer = request.response as Blob;
			if (request.status < 300) done(answer);
			else fail(failure(request.status, await answer.text()));
		};
		request.onerror = () => fail(new Failure('network'));
		request.onabort = () => fail(signal.reason as Error);
		signal.addEventListener('abort', () => request.abort(), { once: true });
		request.send(body);
	});
const read = async <T>(answer: Promise<Blob>) => JSON.parse(await (await answer).text()) as T;

type Space = { used: number | null; total: number | null; uploadsAtOnce: number };

/**
 * Sends photos, a few at a time. Lives as long as the tab, so people can go on to other pages. Only
 * for the browser.
 */
export class Uploads {
	items = $state<Upload[]>([]);
	/** The list of photos is open, and not only its title. */
	open = $state(true);
	/** How high the list is on the page. What scrolls below it leaves this much room at its end. */
	listHeight = $state(0);
	readonly covers = $derived(this.items.length ? this.listHeight : 0);
	/** Files that are over the most at once. */
	later = $state.raw<{ target: UploadTarget; files: File[] }[]>([]);
	/** Set while people are asked whether to send files that do not fit. */
	tight = $state.raw<{ need: number; free: number; go: () => void }>();

	#sending = 0;
	#together = 3;
	#toWarmUp: string[] = [];
	#warmingUp = 0;
	/** One photo at a time, because an opened photo takes hundreds of megabytes. */
	#preparing: Promise<unknown> = Promise.resolve();
	// eslint-disable-next-line svelte/prefer-svelte-reactivity -- nothing on the page depends on it
	readonly #listeners = new Set<(finished: Finished) => void>();

	readonly busy = $derived(
		this.items.some(({ status }) => status === 'waiting' || status === 'sending')
	);
	readonly progress = $derived.by(() => {
		const counted = this.items.filter(({ status }) => status !== 'failed');
		return counted.length
			? counted.reduce((sum, { progress }) => sum + progress, 0) / counted.length
			: 100;
	});
	readonly waitingLater = $derived(this.later.reduce((sum, { files }) => sum + files.length, 0));

	count = (status: Upload['status']) => this.items.filter((item) => item.status === status).length;

	/** Tells when a photo has arrived. Returns the way to stop. */
	listen(listener: (finished: Finished) => void) {
		this.#listeners.add(listener);
		return () => void this.#listeners.delete(listener);
	}

	async add(target: UploadTarget, files: File[]) {
		if (!files.length) return;
		const active = this.items.filter(({ status }) => status === 'waiting' || status === 'sending');
		const room = Math.max(0, mostAtOnce - active.length);
		const chosen = files.slice(0, room);
		const rest = files.slice(room);
		const go = () => {
			if (!this.busy) this.clear();
			if (rest.length) this.later = [...this.later, { target, files: rest }];
			this.items.push(...chosen.map((file) => new Upload(file, target)));
			// On a phone the list would cover the photos.
			if (chosen.length && !active.length) this.open = matchMedia('(min-width: 40rem)').matches;
			this.#start();
		};
		const space = await fetch(`/api/internal/albums/${target.album.id}/storage`)
			.then((answer) => (answer.ok ? answer.json<Space>() : undefined))
			// Sending will tell what is wrong.
			.catch(() => undefined);
		this.#together = space?.uploadsAtOnce ?? this.#together;
		const need = [...chosen, ...active.map(({ file }) => file)].reduce(
			(sum, { size }) => sum + size,
			0
		);
		const free = space?.total == null ? Infinity : Math.max(0, space.total - (space.used ?? 0));
		if (chosen.length && need > free) this.tight = { need, free, go };
		else go();
	}

	/** Sends the next ones that were over the most at once. */
	async addLater() {
		const [next, ...others] = this.later;
		if (!next) return;
		this.later = [];
		await this.add(next.target, next.files);
		this.later = [...this.later, ...others];
	}

	retry(item: Upload) {
		item.abort.current = new AbortController();
		item.problem = undefined;
		item.progress = 0;
		item.status = 'waiting';
		this.#start();
	}
	retryAll() {
		for (const item of this.items) if (item.canRetry) this.retry(item);
	}
	cancel(item: Upload) {
		item.abort.current.abort();
		this.items = this.items.filter((other) => other !== item);
		if (item.picture) URL.revokeObjectURL(item.picture);
	}
	clear() {
		for (const { picture } of this.items) if (picture) URL.revokeObjectURL(picture);
		this.items = [];
		this.later = [];
	}

	#start() {
		for (const item of this.items) {
			if (this.#sending >= this.#together) return;
			if (item.status !== 'waiting') continue;
			item.status = 'sending';
			this.#sending++;
			void this.#run(item).finally(() => {
				this.#sending--;
				this.#start();
				// It covers part of the page, so it folds once nobody has to look at it.
				const fine = this.items.every(({ status }) => status === 'done' || status === 'same');
				if (fine && !this.later.length) this.open = false;
			});
		}
	}

	/** Makes first downloads fast. Nobody waits for it, and leaving the site only makes them slow. */
	#warmUp() {
		// More at once is no faster at Creasy File, and would take connections from the uploads.
		while (this.#toWarmUp.length && this.#warmingUp < 2) {
			this.#warmingUp++;
			void fetch(this.#toWarmUp.shift()!, { method: 'POST' })
				.catch(() => undefined)
				.finally(() => {
					this.#warmingUp--;
					this.#warmUp();
				});
		}
	}

	async #run(item: Upload) {
		const { signal } = item.abort.current;
		try {
			await this.#send(item, signal);
		} catch (error) {
			if (signal.aborted) return;
			item.problem = error instanceof Failure ? error.problem : 'failed';
			item.status = 'failed';
			if (stopsAll.includes(item.problem))
				for (const other of this.items)
					if (other.status === 'waiting' && other.target.album.id === item.target.album.id) {
						other.problem = item.problem;
						other.status = 'failed';
					}
			if (!(error instanceof Failure)) console.error(error);
		}
	}

	#prepare(file: File, signal: AbortSignal) {
		const prepared = this.#preparing.then(async () => {
			signal.throwIfAborted();
			const { preparePhoto } = await import('./prepare-photo');
			return preparePhoto(file);
		});
		this.#preparing = prepared.catch(() => undefined);
		return prepared;
	}

	async #send(item: Upload, signal: AbortSignal) {
		const { file, target } = item;
		const type = await this.#typeOf(file);
		const { checksum, facts, copies } = await this.#prepare(file, signal).catch(
			(error: unknown) => {
				// The file was moved or changed after it was chosen.
				throw error instanceof DOMException && error.name === 'NotReadableError'
					? new Failure('unreadable')
					: error;
			}
		);
		if (!copies && type !== 'image/heic') throw new Failure('unreadable');
		if (copies) item.picture = URL.createObjectURL(copies.thumb);
		signal.throwIfAborted();

		const photos = `/api/v1/albums/${target.album.id}/photos`;
		// eslint-disable-next-line svelte/prefer-svelte-reactivity -- only for this request
		const query = new URLSearchParams({ name: file.name.slice(-200), checksum });
		let section = target.section ?? target.unsaved?.saved.slug;
		if (section) query.set('section', section);
		// The last tenth is for the small copies.
		const onprogress = (part: number) => (item.progress = part * 90);
		const { id, duplicate, ready } = await read<{ id: string; duplicate: boolean; ready: boolean }>(
			send('POST', `${photos}?${query}`, file, { type, signal, onprogress })
		);
		/** The section was saved while the photo was on its way. */
		const catchUp = async () => {
			const made = target.unsaved?.saved.slug;
			if (section || !made) return;
			const answer = await fetch(`/api/v1/albums/${target.album.id}/sections/${made}/photos`, {
				method: 'PATCH',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({ add: [id] })
			}).catch(() => undefined);
			if (!answer?.ok) throw new Failure(answer ? 'failed' : 'network');
			section = made;
		};
		const tell = (photo?: SentPhoto) => {
			const unsaved = section ? undefined : target.unsaved?.key;
			const finished = { album: target.album.id, id, section, unsaved, photo };
			for (const listener of this.#listeners) listener(finished);
		};
		if (ready) {
			await catchUp();
			item.progress = 100;
			item.status = 'same';
			tell();
			return;
		}

		try {
			const small = copies ?? (await this.#copiesFromServer(`${photos}/${id}/jpeg`, facts, signal));
			item.picture ??= URL.createObjectURL(small.thumb);
			const form = new FormData();
			form.set('thumb', small.thumb, 'thumb.jpg');
			form.set('preview', small.preview, 'preview.jpg');
			form.set('blur', small.blur);
			const { width, height } = small;
			const { takenAt, exif } = facts;
			form.set('details', JSON.stringify({ width, height, takenAt, exif }));
			const photo = await read<Pick<SentPhoto, 'id' | 'thumbUrl' | 'takenAt'>>(
				send('PUT', `${photos}/${id}/copies`, form, { signal })
			);
			await catchUp();
			item.progress = 100;
			item.status = 'done';
			tell({
				...photo,
				name: file.name,
				sections: section ? [section] : [],
				canDelete: true
			});
			this.#toWarmUp.push(`/api/internal/albums/${target.album.id}/photos/${id}/warm-up`);
			this.#warmUp();
		} catch (error) {
			// The original arrived, but nobody wants it now.
			if (signal.aborted && !duplicate)
				void fetch(photos, {
					method: 'DELETE',
					headers: { 'content-type': 'application/json' },
					body: JSON.stringify({ photos: [id] })
				}).catch(() => undefined);
			throw error;
		}
	}

	async #typeOf(file: File): Promise<PhotoType> {
		const start = await file
			.slice(0, 16)
			.arrayBuffer()
			.catch(() => undefined);
		if (!start) throw new Failure('unreadable');
		const type = photoType(new Uint8Array(start));
		if (!type) throw new Failure('type');
		if (isTooLarge(type, file.size)) throw new Failure('size');
		return type;
	}

	/** For HEIC that this browser cannot open. */
	async #copiesFromServer(
		url: string,
		facts: { width?: number; height?: number },
		signal: AbortSignal
	): Promise<SmallCopies> {
		const jpeg = await send('POST', url, null, { signal });
		const { originalSize, smallCopies } = await import('./prepare-photo');
		const copies = await smallCopies(jpeg);
		return { ...copies, ...originalSize(facts, copies) };
	}
}

export const uploads = new Uploads();
