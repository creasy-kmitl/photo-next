import { droppedFiles } from '#lib/dropped-files.js';

/** Where something can be dropped. Written in `data-drop` of the element. */
export type DropPlace = { kind: 'album' | 'section'; id: string };
type Options = {
	/** Files can be dropped anywhere while an album is open, and otherwise only on an album in the list. */
	anywhere: () => boolean;
	onfiles: (files: File[], place?: DropPlace) => void;
	onphotos: (section: string) => void;
};

/** Marks our own photos, so that they are not taken for files. */
const photoType = 'application/x-creasy-photos';
/** Browsers send an event at least this often while something is dragged over the page. */
const silence = 800;

/** Files that are dragged into the page, and photos that are dragged to a section. */
export class Dragging {
	what = $state<'files' | 'photos'>();
	/** The place under the mouse. */
	over = $state.raw<DropPlace>();
	readonly #options: Options;
	#timer: ReturnType<typeof setTimeout> | undefined;

	constructor(options: Options) {
		this.#options = options;
	}

	isOver = (kind: DropPlace['kind'], id: string) => this.over?.kind === kind && this.over.id === id;

	end = () => {
		clearTimeout(this.#timer);
		this.what = undefined;
		this.over = undefined;
	};

	#placeOf({ target }: DragEvent): DropPlace | undefined {
		const element = target instanceof Element ? target.closest<HTMLElement>('[data-drop]') : null;
		const [kind, id] = element?.dataset.drop?.split(':') ?? [];
		if (!id || (kind !== 'album' && kind !== 'section')) return;
		return { kind, id };
	}

	/** For a photo. `picture` follows the mouse. */
	startPhotos(event: DragEvent, picture: HTMLElement) {
		if (!event.dataTransfer) return;
		event.dataTransfer.effectAllowed = 'copy';
		event.dataTransfer.setData(photoType, '1');
		event.dataTransfer.setDragImage(picture, -12, -12);
		// Chrome stops the drag when the page changes during this event.
		setTimeout(() => (this.what = 'photos'));
	}

	// These are for the whole window.
	follow = (event: DragEvent) => {
		const types = event.dataTransfer?.types ?? [];
		const what = types.includes(photoType)
			? 'photos'
			: types.includes('Files')
				? 'files'
				: undefined;
		// Something else, such as text that is dragged into a field.
		if (!what || !event.dataTransfer) return;
		// Also where nothing can be dropped, or the browser would leave the page to open the file.
		event.preventDefault();
		this.what = what;
		const place = this.#placeOf(event);
		const fits = what === 'files' || place?.kind === 'section';
		if (this.over?.kind !== place?.kind || this.over?.id !== place?.id)
			this.over = fits ? place : undefined;
		const allowed = place ? fits : what === 'files' && this.#options.anywhere();
		event.dataTransfer.dropEffect = allowed ? 'copy' : 'none';
		// Not every browser tells that the mouse has left the window.
		clearTimeout(this.#timer);
		this.#timer = setTimeout(this.end, silence);
	};

	leave = ({ relatedTarget, clientX, clientY }: DragEvent) => {
		const outside = clientX <= 0 || clientY <= 0 || clientX >= innerWidth || clientY >= innerHeight;
		if (!relatedTarget && outside) this.end();
	};

	drop = (event: DragEvent) => {
		const { what } = this;
		const place = this.#placeOf(event);
		this.end();
		if (!what || !event.dataTransfer) return;
		event.preventDefault();
		if (what === 'photos') {
			if (place?.kind === 'section') this.#options.onphotos(place.id);
		} else if (place || this.#options.anywhere()) {
			void droppedFiles(event.dataTransfer).then((files) => this.#options.onfiles(files, place));
		}
	};
}

/** Scrolls a row sideways while something is dragged near one of its ends. */
export const scrollWhileDragging = (row: HTMLElement) => {
	const follow = ({ clientX }: DragEvent) => {
		const { left, right } = row.getBoundingClientRect();
		if (clientX < left + 48) row.scrollLeft -= 12;
		else if (clientX > right - 48) row.scrollLeft += 12;
	};
	row.addEventListener('dragover', follow);
	return () => row.removeEventListener('dragover', follow);
};
