// Thumbnails for the 2026 page, rendered at build time from the full-size
// files in public/Media. The originals average well over half a megabyte, far
// too heavy to show two hundred at once; these are a few kilobytes each and
// are never committed. The full-size file still opens in the lightbox.
// sharp is the copy Astro installs for its own image service.

import type { APIRoute, GetStaticPaths } from 'astro';
import sharp from 'sharp';

export const prerender = true;

interface Props {
	file: string;
	width: number;
}

// The 2026 page now takes its thumbnails from /t/, like every other page, so
// this endpoint makes none. The file can go once Anton agrees to remove it.
export const getStaticPaths = (() => []) satisfies GetStaticPaths;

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
