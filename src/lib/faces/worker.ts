/// <reference lib="webworker" />
// Runs the models away from the page, which would stand still meanwhile. Pictures stay on the device.
import { env, InferenceSession, Tensor } from 'onnxruntime-web/wasm';
import runtime from 'onnxruntime-web/ort-wasm-simd-threaded.wasm?url';
import { faceSide, findFaces, type Face, type Models } from './find';
import describeModel from './models/describe.onnx?url';
import findModel from './models/find.onnx?url';

/** Without `picture` it only gets ready. `sides`: see `findSides`. */
export type Job = { id: number; picture?: ImageBitmap | Blob; sides: number[] };
export type Answer = { id: number; faces: Face[] } | { id: number; error: string };

const page = self as unknown as DedicatedWorkerGlobalScope;

env.wasm.wasmPaths = { wasm: runtime };
// More need headers that keep out everything from other sites.
env.wasm.numThreads = 1;

async function load(): Promise<Models> {
	const [finder, describer] = await Promise.all(
		[findModel, describeModel].map((url) => InferenceSession.create(url))
	);
	const run = async (
		session: InferenceSession,
		planes: Float32Array,
		high: number,
		wide: number
	) => {
		const input = new Tensor('float32', planes, [1, 3, high, wide]);
		const outputs = await session.run({ [session.inputNames[0]]: input });
		return Object.fromEntries(
			Object.entries(outputs).map(([name, { data }]) => [name, data as Float32Array])
		);
	};
	return {
		find: (planes, width, height) => run(finder, planes, height, width),
		describe: async (planes) =>
			(await run(describer, planes, faceSide, faceSide))[describer.outputNames[0]]
	};
}

function pixels(bitmap: ImageBitmap, side: number) {
	const scale = Math.min(1, side / Math.max(bitmap.width, bitmap.height));
	const width = Math.round(bitmap.width * scale);
	const height = Math.round(bitmap.height * scale);
	const context = new OffscreenCanvas(width, height).getContext('2d', { willReadFrequently: true });
	if (!context) throw new Error('This browser cannot draw here');
	context.imageSmoothingQuality = 'high';
	context.drawImage(bitmap, 0, 0, width, height);
	return context.getImageData(0, 0, width, height);
}

let models: Promise<Models> | undefined;

async function work({ picture, sides }: Job): Promise<Face[]> {
	models ??= load();
	// The next one tries again.
	models.catch(() => (models = undefined));
	const ready = await models;
	if (!picture) return [];
	const bitmap = picture instanceof Blob ? await createImageBitmap(picture) : picture;
	const sizes = sides.map((side) => pixels(bitmap, side));
	bitmap.close();
	return findFaces(ready, sizes);
}

// One after the other. The models have only one thread anyway.
let last: Promise<unknown> = Promise.resolve();
page.onmessage = ({ data }: MessageEvent<Job>) => {
	last = last
		.then(() => work(data))
		.then(
			(faces) => page.postMessage({ id: data.id, faces } satisfies Answer),
			(error) => page.postMessage({ id: data.id, error: String(error) } satisfies Answer)
		);
};
