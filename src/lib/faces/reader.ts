import type { Face } from './find';
import type { Answer, Job } from './worker';

type Waiting = { resolve: (faces: Face[]) => void; reject: (error: Error) => void };

let worker: Worker | undefined;
let jobs = 0;
const waiting = new Map<number, Waiting>();
let idle: ReturnType<typeof setTimeout>;

function stop() {
	worker?.terminate();
	worker = undefined;
	for (const { reject } of waiting.values()) reject(new Error('The models stopped'));
	waiting.clear();
}

function start() {
	worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
	worker.onmessage = ({ data }: MessageEvent<Answer>) => {
		const job = waiting.get(data.id);
		waiting.delete(data.id);
		if ('faces' in data) job?.resolve(data.faces);
		else job?.reject(new Error(data.error));
		// They take about 100 MB, which a phone has better uses for.
		if (!waiting.size) idle = setTimeout(stop, 60_000);
	};
	// It could not start at all.
	worker.onerror = stop;
	return worker;
}

function send(sides: number[], picture?: ImageBitmap | Blob) {
	clearTimeout(idle);
	const id = jobs++;
	return new Promise<Face[]>((resolve, reject) => {
		waiting.set(id, { resolve, reject });
		const job: Job = { id, picture, sides };
		(worker ?? start()).postMessage(job, picture instanceof ImageBitmap ? [picture] : []);
	});
}

/** Loads the models ahead of time, about 14 MB the first time. */
export const prepareReader = () => send([]).then(() => undefined);

/** Every face in a picture, the largest first. A bitmap cannot be used afterwards. */
export const readFaces = (picture: ImageBitmap | Blob, sides: number[]) => send(sides, picture);

/** Bytes as text, for the API. */
export const toBase64 = (vector: Int8Array) =>
	btoa(String.fromCharCode(...new Uint8Array(vector.buffer, vector.byteOffset, vector.length)));
