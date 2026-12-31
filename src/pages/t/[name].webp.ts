// Thumbnails, rendered at build time from the full-size files in public/Media.
// The originals average over half a megabyte, far too heavy for a page that
// shows two hundred of them; these are a few kilobytes each and are never
// committed. The full-size file still opens when a reader asks for it.

import type { APIRoute, GetStaticPaths } from 'astro';
import sharp from 'sharp';
import { getPlates, thumbName, THUMB_WIDTHS, type ThumbSize } from '../../lib/entries';

export const prerender = true;

interface Props {
	file: string;
	width: number;
}

export const getStaticPaths = (async () => {
	const plates = await getPlates();
	return plates.flatMap((plate) =>
		(Object.keys(THUMB_WIDTHS) as ThumbSize[]).map((size) => ({
			params: { name: thumbName(plate, size) },
			props: { file: plate.file, width: THUMB_WIDTHS[size] } satisfies Props,
		})),
	);
}) satisfies GetStaticPaths;

export const GET: APIRoute<Props> = async ({ props }) => {
	const image = await sharp(props.file)
		.rotate() // honour EXIF orientation before the metadata is dropped
		.resize({ width: props.width, withoutEnlargement: true })
		.webp({ quality: props.width > 1000 ? 82 : 74 })
		.toBuffer();

	return new Response(new Uint8Array(image), {
		headers: { 'Content-Type': 'image/webp' },
	});
};
