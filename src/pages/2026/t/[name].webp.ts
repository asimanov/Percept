// Thumbnails for the 2026 page, rendered at build time from the full-size
// files in public/Media. The originals average well over half a megabyte, far
// too heavy to show two hundred at once; these are a few kilobytes each and
// are never committed. The full-size file still opens in the lightbox.
// sharp is the copy Astro installs for its own image service.

import type { APIRoute, GetStaticPaths } from 'astro';
import sharp from 'sharp';
import { getYear, THUMB_WIDTHS, type ThumbSize } from '../../../lib/year';

export const prerender = true;

interface Props {
	file: string;
	width: number;
}

export const getStaticPaths = (async () => {
	const { tiles } = await getYear(2026);
	return tiles.flatMap((entry) =>
		(Object.keys(THUMB_WIDTHS) as ThumbSize[]).map((size) => ({
			params: { name: `${entry.image!.key}-${size}` },
			props: { file: entry.image!.file, width: THUMB_WIDTHS[size] } satisfies Props,
		})),
	);
}) satisfies GetStaticPaths;

export const GET: APIRoute<Props> = async ({ props }) => {
	const thumb = await sharp(props.file)
		.rotate() // honour EXIF orientation before the metadata is dropped
		.resize({ width: props.width, withoutEnlargement: true })
		.webp({ quality: 72 })
		.toBuffer();

	return new Response(new Uint8Array(thumb), {
		headers: { 'Content-Type': 'image/webp' },
	});
};
