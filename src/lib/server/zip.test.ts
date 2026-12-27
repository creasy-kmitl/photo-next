import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test, vi } from 'vitest';
import { safeName, uniqueNames, zip } from './zip';

const bytes = (stream: ReadableStream) => new Response(stream).arrayBuffer();
const file = (name: string, text: string) => ({
	name,
	size: text.length,
	open: () => Promise.resolve(new Response(text).body!)
});
const lost = (name: string) => ({ name, size: 1, open: () => Promise.reject(new Error('gone')) });
const missing = (names: string[]) => ({ name: 'Missing.txt', text: names.join() });

/** Reads a ZIP with a program that did not make it, which also checks every file. */
async function unzip(stream: ReadableStream) {
	const folder = mkdtempSync(join(tmpdir(), 'photo-next-zip-'));
	try {
		const path = join(folder, 'test.zip');
		writeFileSync(path, new Uint8Array(await bytes(stream)));
		const names = execFileSync('unzip', ['-Z1', path], { encoding: 'utf8' }).trim().split('\n');
		return Object.fromEntries(
			names.map((name) => [name, execFileSync('unzip', ['-p', path, name], { encoding: 'utf8' })])
		);
	} finally {
		rmSync(folder, { recursive: true });
	}
}

test('puts files in a ZIP, and keeps those with the same name', async () => {
	const entries = [file('a.jpg', 'one'), file('b.jpg', 'two'), file('a.jpg', 'three')];
	expect(await unzip(zip(entries, missing))).toEqual({
		'a.jpg': 'one',
		'b.jpg': 'two',
		'a (2).jpg': 'three'
	});
});

test('names the files that could not be opened, and keeps the rest', async () => {
	const log = vi.spyOn(console, 'error').mockImplementation(() => {});
	expect(await unzip(zip([lost('a.jpg'), file('b.jpg', 'two')], missing))).toEqual({
		'b.jpg': 'two',
		'Missing.txt': 'a.jpg'
	});
	await expect(bytes(zip([lost('a.jpg')], missing))).rejects.toThrow('None of the files');
	log.mockRestore();
});

test('breaks off when a file does, so that nobody gets half a photo', async () => {
	let pulls = 0;
	const half = new ReadableStream({
		pull(controller) {
			if (pulls++) controller.error(new Error('cut'));
			else controller.enqueue(new Uint8Array(3));
		}
	});
	const entries = [{ name: 'a.jpg', size: 6, open: () => Promise.resolve(half) }];
	await expect(bytes(zip(entries, missing))).rejects.toThrow('cut');
});

test('opens one file at a time', async () => {
	const opened: string[] = [];
	const watched = ['a', 'b', 'c'].map((name) => ({
		...file(name, name),
		open: () => {
			opened.push(name);
			return Promise.resolve(new Response(name).body!);
		}
	}));
	const reader = zip(watched, missing).getReader();
	await reader.read();
	await reader.read();
	expect(opened).toEqual(['a']);
	// It passes on the reason why it stopped.
	await expect(reader.cancel('left')).rejects.toBe('left');
});

test('makes names safe and different', () => {
	expect(safeName('../../งาน:1?.jpg')).toBe('.._.._งาน_1_.jpg');
	expect(safeName(' .. ')).toBe('photo');
	expect(uniqueNames(['IMG.JPG', 'img.jpg', 'IMG (2).JPG', 'IMG.JPG', 'a', 'a'])).toEqual([
		'IMG.JPG',
		'img (2).jpg',
		'IMG (2) (2).JPG',
		'IMG (3).JPG',
		'a',
		'a (2)'
	]);
});
