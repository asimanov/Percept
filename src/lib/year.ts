// Everything a "year in review" page needs, read from the content collections
// at build time: field notes, essays and art published in one year, with word
// counts, display titles and the dimensions of each entry's `background` image.
// Nothing here is hand-maintained; publish an entry and the page picks it up.

import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { getCollection } from 'astro:content';

export type YearCollection = 'field-notes' | 'essays' | 'art';

export const COLLECTION_LABEL: Record<YearCollection, string> = {
	'field-notes': 'Field Notes',
	essays: 'Essay',
	art: 'Art',
};

/** Thumbnail widths the /<year>/t/ endpoint renders, keyed by URL suffix. */
export const THUMB_WIDTHS = { s: 320, l: 640 } as const;
export type ThumbSize = keyof typeof THUMB_WIDTHS;

export interface YearImage {
	/** Public path of the full-size file, as written in frontmatter. */
	src: string;
	/** Absolute path on disk, for the thumbnail endpoint. */
	file: string;
	/** Unique, URL-safe name for the thumbnail. */
	key: string;
	width: number;
	height: number;
}

export interface YearEntry {
	collection: YearCollection;
	id: string;
	url: string;
	date: Date;
	title: string;
	words: number;
	image?: YearImage;
}

export interface YearMonth {
	index: number; // 0 = January
	name: string;
	short: string;
	entries: YearEntry[];
	counts: Record<YearCollection, number>;
	words: number;
}

export interface YearData {
	year: number;
	asOf: Date;
	entries: YearEntry[];
	/** One per distinct image, in publishing order. */
	tiles: YearEntry[];
	months: YearMonth[];
	totals: {
		entries: number;
		words: number;
		counts: Record<YearCollection, number>;
		daysPublished: number;
		longestRun: { days: number; from?: Date; to?: Date };
	};
}

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const PUBLIC_DIR = path.join(process.cwd(), 'public');
const DAY = 24 * 60 * 60 * 1000;

/** Words in an entry body: markup, links' targets and bare URLs are not counted. */
export function countWords(body: string): number {
	return body
		.replace(/<!--[\s\S]*?-->/g, ' ')
		.replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ')
		.replace(/<[^>]+>/g, ' ')
		.replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
		.replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
		.replace(/https?:\/\/\S+/g, ' ')
		.replace(/&[a-z]+;/gi, ' ')
		.split(/\s+/)
		.filter((token) => /[\p{L}\p{N}]/u.test(token)).length;
}

function firstHeading(body: string, depth: number): string | undefined {
	const match = body.match(new RegExp(`^#{${depth}}\\s+(.+?)\\s*$`, 'm'));
	return match?.[1].replace(/[*_`]/g, '').trim();
}

// Field Notes carry a date as their frontmatter title; the real title is a
// heading in the body. Which heading changed during 2026: first the h5 under a
// "Field Notes <date>" h3, later the h3 itself. Headings that are only a date,
// a weekday or a section label are not titles.
const NOT_A_TITLE = new RegExp(
	`^(\\d{8}|Field Notes\\b.*|Meditation|(Mon|Tues|Wednes|Thurs|Fri|Satur|Sun)day\\b.*|(${MONTHS.join('|')})\\s+\\d.*)$`,
	'i',
);

function shortDate(date: Date): string {
	return `${String(date.getMonth() + 1).padStart(2, '0')}/${String(date.getDate()).padStart(2, '0')}`;
}

function displayTitle(collection: YearCollection, fmTitle: string, body: string, date: Date, artCollection?: string): string {
	if (collection === 'essays') return fmTitle;
	const candidates = [firstHeading(body, 3), firstHeading(body, 5)];
	const title = candidates.find((heading) => heading && !NOT_A_TITLE.test(heading));
	if (title) return title;
	if (collection === 'art') return artCollection ?? 'Art';
	return `Field Notes, week ending ${shortDate(date)}`;
}

const imageCache = new Map<string, Promise<YearImage | undefined>>();

function readImage(src: string): Promise<YearImage | undefined> {
	let pending = imageCache.get(src);
	if (!pending) {
		pending = (async () => {
			const file = path.join(PUBLIC_DIR, src);
			if (!fs.existsSync(file)) return undefined;
			const meta = await sharp(file).metadata();
			// Phone photos can carry an EXIF rotation; use the size as displayed.
			const width = meta.autoOrient?.width ?? meta.width;
			const height = meta.autoOrient?.height ?? meta.height;
			if (!width || !height) return undefined;
			const key = src
				.replace(/^\/Media\/art\//, '')
				.replace(/\.[a-z0-9]+$/i, '')
				.replace(/[^a-z0-9]+/gi, '-')
				.toLowerCase();
			return { src, file, key, width, height };
		})();
		imageCache.set(src, pending);
	}
	return pending;
}

const yearCache = new Map<number, Promise<YearData>>();

export function getYear(year: number): Promise<YearData> {
	let pending = yearCache.get(year);
	if (!pending) {
		pending = loadYear(year);
		yearCache.set(year, pending);
	}
	return pending;
}

async function loadYear(year: number): Promise<YearData> {
	// An entry dated ahead of the build is a draft, not something published.
	const asOf = new Date();
	const [fieldNotes, essays, art] = await Promise.all([
		getCollection('field-notes'),
		getCollection('essays'),
		getCollection('art'),
	]);

	const published = [...fieldNotes, ...essays, ...art].filter(
		(entry) => entry.data.pubDate.getFullYear() === year && entry.data.pubDate <= asOf,
	);

	const entries: YearEntry[] = await Promise.all(
		published.map(async (entry) => {
			const collection = entry.collection as YearCollection;
			const id = entry.id.replace(/\.md$/, '');
			const body = entry.body ?? '';
			const date = entry.data.pubDate;
			const background = entry.data.background?.trim();
			return {
				collection,
				id,
				url: `/${collection}/${id}`,
				date,
				title: displayTitle(collection, entry.data.title, body, date, 'collection' in entry.data ? entry.data.collection : undefined),
				words: countWords(body),
				image: background ? await readImage(background) : undefined,
			};
		}),
	);

	entries.sort((a, b) => a.date.valueOf() - b.date.valueOf() || a.id.localeCompare(b.id));

	// An essay can reuse the image of the field note that announced it; the
	// wall shows each image once, under the entry that published it first.
	const seen = new Set<string>();
	const tiles = entries.filter((entry) => {
		if (!entry.image || seen.has(entry.image.key)) return false;
		seen.add(entry.image.key);
		return true;
	});

	const emptyCounts = (): Record<YearCollection, number> => ({ 'field-notes': 0, essays: 0, art: 0 });

	const months: YearMonth[] = MONTHS.map((name, index) => {
		const inMonth = entries.filter((entry) => entry.date.getMonth() === index);
		const counts = emptyCounts();
		for (const entry of inMonth) counts[entry.collection] += 1;
		return {
			index,
			name,
			short: name.slice(0, 3),
			entries: inMonth,
			counts,
			words: inMonth.reduce((sum, entry) => sum + entry.words, 0),
		};
	}).filter((month) => month.entries.length > 0);

	const counts = emptyCounts();
	for (const entry of entries) counts[entry.collection] += 1;

	// Longest run of consecutive calendar days with at least one entry.
	const days = [...new Set(entries.map((entry) => new Date(entry.date.getFullYear(), entry.date.getMonth(), entry.date.getDate()).valueOf()))].sort((a, b) => a - b);
	let longestRun: YearData['totals']['longestRun'] = { days: 0 };
	let runStart = 0;
	for (let i = 0; i < days.length; i++) {
		// Rounding absorbs the hour a daylight-saving change adds or removes.
		if (i > 0 && Math.round((days[i] - days[i - 1]) / DAY) !== 1) runStart = i;
		const length = i - runStart + 1;
		if (length > longestRun.days) longestRun = { days: length, from: new Date(days[runStart]), to: new Date(days[i]) };
	}

	return {
		year,
		asOf,
		entries,
		tiles,
		months,
		totals: {
			entries: entries.length,
			words: entries.reduce((sum, entry) => sum + entry.words, 0),
			counts,
			daysPublished: days.length,
			longestRun,
		},
	};
}

export function thumbUrl(year: number, image: YearImage, size: ThumbSize): string {
	return `/${year}/t/${image.key}-${size}.webp`;
}

/** `srcset` covering both rendered widths; small originals are never enlarged. */
export function thumbSrcset(year: number, image: YearImage): string {
	return (Object.keys(THUMB_WIDTHS) as ThumbSize[])
		.map((size) => `${thumbUrl(year, image, size)} ${Math.min(THUMB_WIDTHS[size], image.width)}w`)
		.join(', ');
}
