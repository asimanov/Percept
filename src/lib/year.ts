// Everything a "year in review" page needs: the Field Notes, essays and art
// of one year, with word counts, read at build time through lib/entries.ts.
// Nothing here is hand-maintained; publish an entry and the page picks it up.

import { getCollection } from 'astro:content';
import { getItems, THUMB_WIDTHS, type Item, type Plate } from './entries';
import { countTerms, plainText } from './terms.mjs';

export type YearSection = 'field-notes' | 'essays' | 'art';

export const SECTION_NAME: Record<YearSection, string> = {
	'field-notes': 'Field Notes',
	essays: 'Essay',
	art: 'Art',
};

export interface YearEntry extends Item {
	section: YearSection;
	words: number;
	/** The same picture as `plate`, under the name the old thumbnail endpoint in pages/2026/t reads. */
	image?: Plate;
}

export interface YearMonth {
	index: number; // 0 = January
	name: string;
	short: string;
	entries: YearEntry[];
	counts: Record<YearSection, number>;
	words: number;
}

/** One of Anton's own terms, counted across the year's entries by lib/terms.mjs. */
export interface YearTerm {
	term: string;
	/** An everyday word: the count is every use, not only his sense of it. */
	common: boolean;
	/** How many times it appears. */
	total: number;
	/** How many entries use it at least once. */
	entries: number;
	/** Entries using it, January to December. */
	entriesByMonth: number[];
	/** The number of the entry that used it first. */
	first?: string;
}

export interface YearData {
	year: number;
	asOf: Date;
	/** In the order they were published. */
	entries: YearEntry[];
	/** One per distinct picture, in publishing order. */
	tiles: YearEntry[];
	months: YearMonth[];
	terms: YearTerm[];
	totals: {
		entries: number;
		words: number;
		counts: Record<YearSection, number>;
		daysPublished: number;
		longestRun: { days: number; from?: Date; to?: Date };
	};
}

const SECTIONS: YearSection[] = ['field-notes', 'essays', 'art'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const DAY = 24 * 60 * 60 * 1000;

// Kept for the old thumbnail endpoint in pages/2026/t, which the page no longer uses.
export { THUMB_WIDTHS };
export type { ThumbSize } from './entries';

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
	const asOf = new Date();

	const texts: { slug: string; type: string; date: string; text: string }[] = [];
	const code = (date: Date) => `${date.getFullYear()}${String(date.getMonth() + 1).padStart(2, '0')}${String(date.getDate()).padStart(2, '0')}`;

	const entries: YearEntry[] = (
		await Promise.all(
			SECTIONS.map(async (section) => {
				const [items, posts] = await Promise.all([getItems(section), getCollection(section)]);
				const bodies = new Map(posts.map((post) => [post.id.replace(/\.md$/, ''), post.body ?? '']));
				return items
					.filter((item) => item.date.getFullYear() === year)
					.map((item) => {
						const body = bodies.get(item.id) ?? '';
						texts.push({ slug: item.id, type: section, date: code(item.date), text: plainText(body) });
						return { ...item, section, words: countWords(body), image: item.plate };
					});
			}),
		)
	).flat();
	entries.sort((a, b) => a.date.valueOf() - b.date.valueOf() || a.id.localeCompare(b.id));

	// An essay can reuse the picture of the Field Note that announced it; the
	// wall shows each picture once, under the entry that published it first.
	const seen = new Set<string>();
	const tiles = entries.filter((entry) => {
		if (!entry.plate || seen.has(entry.plate.key)) return false;
		seen.add(entry.plate.key);
		return true;
	});

	const emptyCounts = (): Record<YearSection, number> => ({ 'field-notes': 0, essays: 0, art: 0 });

	const months: YearMonth[] = MONTHS.map((name, index) => {
		const inMonth = entries.filter((entry) => entry.date.getMonth() === index);
		const counts = emptyCounts();
		for (const entry of inMonth) counts[entry.section] += 1;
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
	for (const entry of entries) counts[entry.section] += 1;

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

	const terms: YearTerm[] = countTerms(texts).terms.map((term) => ({
		term: term.term,
		common: Boolean(term.common),
		total: term.total,
		entries: term.entries,
		entriesByMonth: term.entriesByMonth,
		first: term.first?.date,
	}));

	return {
		year,
		asOf,
		entries,
		tiles,
		months,
		terms,
		totals: {
			entries: entries.length,
			words: entries.reduce((sum, entry) => sum + entry.words, 0),
			counts,
			daysPublished: days.length,
			longestRun,
		},
	};
}
