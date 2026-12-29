// How the faces of an album become one file. Encrypted, because the numbers of a face can tell who
// someone is, and other projects live in the same Cloudflare account.
import { vectorLength, type Face } from '../../faces/find';

/** By the ID of the photo. One without faces has an empty list, so that nobody looks again. */
export type AlbumFaces = Map<string, Face[]>;

/** Raise it when the models change. Numbers from other models cannot be compared. */
const version = 1;
const boxBytes = 8;
const faceBytes = boxBytes + vectorLength;
const whole = 65_535;

const sides = ['x', 'y', 'width', 'height'] as const;

export function packFaces(faces: AlbumFaces) {
	const photos = [...faces].map(([id, { length }]) => [id, length]);
	const head = new TextEncoder().encode(JSON.stringify({ version, photos }));
	const all = [...faces.values()].flat();
	const bytes = new Uint8Array(4 + head.length + all.length * faceBytes);
	const view = new DataView(bytes.buffer);
	view.setUint32(0, head.length);
	bytes.set(head, 4);
	let at = 4 + head.length;
	for (const face of all) {
		sides.forEach((side, i) => view.setUint16(at + 2 * i, Math.round(face[side] * whole)));
		bytes.set(
			new Uint8Array(face.vector.buffer, face.vector.byteOffset, vectorLength),
			at + boxBytes
		);
		at += faceBytes;
	}
	return bytes;
}

/** Empty for a file that other models made, so that all of its photos are read again. */
export function unpackFaces(bytes: Uint8Array): AlbumFaces {
	const faces: AlbumFaces = new Map();
	const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
	const start = 4 + view.getUint32(0);
	const head = JSON.parse(new TextDecoder().decode(bytes.subarray(4, start))) as {
		version: number;
		photos: [id: string, faces: number][];
	};
	if (head.version !== version) return faces;
	let at = start;
	for (const [id, count] of head.photos) {
		const list: Face[] = [];
		for (let i = 0; i < count; i++, at += faceBytes) {
			const [x, y, width, height] = sides.map((_, side) => view.getUint16(at + 2 * side) / whole);
			const vector = new Int8Array(bytes.buffer, bytes.byteOffset + at + boxBytes, vectorLength);
			list.push({ x, y, width, height, vector });
		}
		faces.set(id, list);
	}
	return faces;
}

const importKey = (secret: string) =>
	crypto.subtle.importKey(
		'raw',
		Uint8Array.from(atob(secret.replaceAll('-', '+').replaceAll('_', '/')), (c) => c.charCodeAt(0)),
		'AES-GCM',
		false,
		['encrypt', 'decrypt']
	);
const ivBytes = 12;
/** The album is part of the seal, so that the file of one album cannot stand in for another. */
const seal = (albumId: string, iv: Uint8Array<ArrayBuffer>) => ({
	name: 'AES-GCM',
	iv,
	additionalData: new TextEncoder().encode(albumId)
});

/** `secret`: 32 bytes in base64url. */
export async function lock(secret: string, albumId: string, bytes: Uint8Array<ArrayBuffer>) {
	const iv = crypto.getRandomValues(new Uint8Array(ivBytes));
	const locked = await crypto.subtle.encrypt(seal(albumId, iv), await importKey(secret), bytes);
	const file = new Uint8Array(ivBytes + locked.byteLength);
	file.set(iv);
	file.set(new Uint8Array(locked), ivBytes);
	return file;
}

/** Throws when the file was made with another key or for another album. */
export async function unlock(secret: string, albumId: string, file: Uint8Array<ArrayBuffer>) {
	const iv = file.slice(0, ivBytes);
	const bytes = file.subarray(ivBytes);
	return new Uint8Array(
		await crypto.subtle.decrypt(seal(albumId, iv), await importKey(secret), bytes)
	);
}
