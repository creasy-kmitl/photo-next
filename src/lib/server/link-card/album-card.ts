import creasy from '../../../../brand/creasy-dark.svg?raw';
import logo from '../../../../brand/logo-dark.svg?raw';
import { cardHeight, cardWidth } from '../../link-card';
import { toJpeg } from '../convert';
import { isLocal } from '../storage/local';
import { getEnv } from '../env';
import { fetchOldPicture } from '../old-pictures';
import { openPublicFile, publicPath } from '../public-files';
import type { CardAlbum } from '../../card-version';
import { drawable, drawPng, textLine, textMeasure } from './draw';
import { toLines } from './lines';

const margin = 64;
const nameSize = 76;
const detailSize = 34;
const creditSize = 28;
const coverAddress = 'https://cover.invalid';
const dateFormat = new Intl.DateTimeFormat('th-TH', { dateStyle: 'long', timeZone: 'UTC' });

/** "Powered by Creasy" in the top right corner, level with the logo in the left one. */
async function credit() {
	const measure = await textMeasure(creditSize);
	const name = cardWidth - margin - measure('Creasy');
	const mark = name - 10 - 54;
	return `${textLine('Powered by', mark - 12 - measure('Powered by'), 90, creditSize)}
${creasy.replace('<svg ', `<svg x="${mark}" y="62" width="54" height="36" `)}
${textLine('Creasy', name, 90, creditSize)}`;
}

/** In Thai, as the apps that ask for it do not say which language they want. */
export async function albumCardSvg({ name, date, category }: CardAlbum, hasCover: boolean) {
	const measure = await textMeasure(nameSize);
	const room = cardWidth - 2 * margin;
	const lines = toLines(drawable(name), 2, (text) => measure(text) <= room);
	const details = [
		...(date ? [dateFormat.format(new Date(date))] : []),
		...(category ? [drawable(category.name)] : [])
	].join(' · ');
	const lowest = cardHeight - margin - (details ? detailSize + 38 : 8);
	const text = lines.map((line, index) =>
		textLine(line, margin, lowest - (lines.length - 1 - index) * nameSize * 1.3, nameSize)
	);
	if (details) text.push(textLine(details, margin, cardHeight - margin, detailSize));
	return `<svg xmlns="http://www.w3.org/2000/svg" width="${cardWidth}" height="${cardHeight}">
<defs><linearGradient id="shade" x2="0" y2="1">
<stop stop-opacity=".7" /><stop offset=".16" stop-opacity=".55" /><stop offset=".34" stop-opacity=".12" /><stop offset=".45" stop-opacity=".2" /><stop offset="1" stop-opacity=".88" />
</linearGradient></defs>
<rect width="100%" height="100%" fill="#171717" />
${hasCover ? `<image href="${coverAddress}" width="${cardWidth}" height="${cardHeight}" preserveAspectRatio="xMidYMid slice" /><rect width="100%" height="100%" fill="url(#shade)" />` : ''}
${logo.replace('<svg ', `<svg x="${margin - 8}" y="44" width="245" height="72" `)}
${await credit()}
${text.join('\n')}
</svg>`;
}

async function readCover(url: string) {
	const path = publicPath(url);
	// The sample albums have their covers outside R2.
	const env = getEnv();
	const file =
		path === undefined
			? isLocal()
				? await fetch(new URL(url, env.BETTER_AUTH_URL))
				: undefined
			: ((await openPublicFile(env.FILES, path)) ?? (await fetchOldPicture(env, path)));
	if (!file?.ok || !file.body) return;
	return file.headers.get('content-type') === 'image/jpeg'
		? new Uint8Array(await file.arrayBuffer())
		: toJpeg(file.body as ReadableStream<Uint8Array>, { width: cardWidth });
}

/** The picture that other apps show with a link to the album. Call it inside `withEnv`. */
export async function drawAlbumCard(album: CardAlbum) {
	const cover = album.coverUrl ? await readCover(album.coverUrl) : undefined;
	const svg = await albumCardSvg(album, Boolean(cover));
	const png = await drawPng(svg, cover && { [coverAddress]: cover });
	try {
		const jpeg = await toJpeg(new Blob([png]).stream(), {
			width: cardWidth,
			height: cardHeight
		});
		return { bytes: jpeg, type: 'image/jpeg' };
	} catch (error) {
		// Larger, but every app opens it.
		console.error('A link card stayed a PNG', error);
		return { bytes: png, type: 'image/png' };
	}
}
