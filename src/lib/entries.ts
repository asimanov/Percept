// One reading of the content collections for every page that lists entries:
// the title a reader sees, the line under it, the entry's picture with its
// real dimensions, and the addresses of its thumbnails. Read at build time;
// nothing here is typed in separately.

import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { getCollection, type CollectionEntry } from 'astro:content';
import { fromJournal, readLead } from './lead.mjs';

export type Section = 'field-notes' | 'essays' | 'art' | 'M43';

export const SECTION_LABEL: Record<Section, string> = {
	'field-notes': 'Field Notes',
	essays: 'Essays',
	art: 'Art',
	M43: 'M43',
};

/** Thumbnail widths the /t/ endpoint renders, keyed by the suffix in the address. */
export const THUMB_WIDTHS = { s: 360, m: 720, l: 1440 } as const;
export type ThumbSize = keyof typeof THUMB_WIDTHS;

export interface Plate {
	/** Public path of the full-size file, as written in frontmatter. */
	src: string;
	/** Absolute path on disk, for the thumbnail endpoint. */
	file: string;
	/** Unique, address-safe name for the thumbnails. */
	key: string;
	/**
	 * A short fingerprint of the file's contents, carried in the thumbnail
	 * addresses. A drawing replaced under the same file name gets new
	 * addresses, so no browser or cache goes on showing the old one.
	 */
	stamp: string;
	width: number;
	height: number;
	/** A wide strip cut from a larger picture, as the essays of 2025 carry. */
	banner: boolean;
}

export interface Item {
	section: Section;
	id: string;
	url: string;
	/** The entry's own number: its date as YYYYMMDD, as in the file name and the drawing's colophon. */
	code: string;
	date: Date;
	title: string;
	/** False where the entry has no title of its own and `title` is made from its section and number. */
	named: boolean;
	/** The line under the title, where the entry has one. */
	dek?: string;
	description: string;
	/** The series a piece of art belongs to. */
	collection?: string;
	/** The entry a piece of art was made from, at today's address. */
	related?: string;
	/** The words of the `tags` line in frontmatter, lower case. */
	tags: string[];
	plate?: Plate;
}

const PUBLIC_DIR = path.join(process.cwd(), 'public');

const plateCache = new Map<string, Promise<Plate | undefined>>();

export function readPlate(src: string | undefined): Promise<Plate | undefined> {
	const clean = src?.trim();
	if (!clean || !clean.startsWith('/')) return Promise.resolve(undefined);
	let pending = plateCache.get(clean);
	if (!pending) {
		pending = (async () => {
			const file = path.join(PUBLIC_DIR, clean);
			if (!fs.existsSync(file)) return undefined;
			const bytes = await fs.promises.readFile(file);
			const stamp = createHash('sha1').update(bytes).digest('hex').slice(0, 8);
			const meta = await sharp(bytes).metadata();
			// Phone photos can carry an EXIF rotation; use the size as displayed.
			const width = meta.autoOrient?.width ?? meta.width;
			const height = meta.autoOrient?.height ?? meta.height;
			if (!width || !height) return undefined;
			const key = clean
				.replace(/^\/(Media|assets\/product\/images)\//, '')
				.replace(/\.[a-z0-9]+$/i, '')
				.replace(/[^a-z0-9]+/gi, '-')
				.toLowerCase();
			return { src: clean, file, key, stamp, width, height, banner: width / height >= 2.5 };
		})();
		plateCache.set(clean, pending);
	}
	return pending;
}

/** The file name of a thumbnail, without its extension: the endpoint and every link share it. */
export const thumbName = (plate: Plate, size: ThumbSize) => `${plate.key}-${plate.stamp}-${size}`;

export const thumb = (plate: Plate, size: ThumbSize) => `/t/${thumbName(plate, size)}.webp`;

/** A srcset over the thumbnail sizes, never wider than the original. */
export function thumbSet(plate: Plate, sizes: ThumbSize[] = ['s', 'm', 'l']): string {
	return sizes.map((size) => `${thumb(plate, size)} ${Math.min(THUMB_WIDTHS[size], plate.width)}w`).join(', ');
}

/** The day an entry's number names: 20251005 is October 5, 2025. */
function dateOfCode(code: string): Date | undefined {
	const parts = code.match(/^(\d{4})(\d{2})(\d{2})/);
	return parts ? new Date(Number(parts[1]), Number(parts[2]) - 1, Number(parts[3])) : undefined;
}

type AnyEntry = CollectionEntry<Section>;

const SECTIONS: Section[] = ['field-notes', 'essays', 'art', 'M43'];

const pictureOf = (entry: AnyEntry): string | undefined =>
	(('asset' in entry.data ? entry.data.asset : undefined) ?? entry.data.background)?.trim() || undefined;

let backdropsPending: Promise<Set<string>> | undefined;

/**
 * Stock backdrops: pictures from the old page headers that more than one
 * entry points at. None was made for an entry, so no entry shows one as its
 * plate. Work under /Media/ is always a plate, also where a Field Note and an
 * essay share a drawing.
 */
function backdrops(): Promise<Set<string>> {
	backdropsPending ??= (async () => {
		const uses = new Map<string, number>();
		for (const section of SECTIONS) {
			for (const entry of await getCollection(section)) {
				const picture = pictureOf(entry as AnyEntry);
				if (picture) uses.set(picture, (uses.get(picture) ?? 0) + 1);
			}
		}
		return new Set([...uses].filter(([picture, count]) => count > 1 && !picture.startsWith('/Media/')).map(([picture]) => picture));
	})();
	return backdropsPending;
}

async function toItem(entry: AnyEntry): Promise<Item> {
	const section = entry.collection as Section;
	const id = entry.id.replace(/\.md$/, '');
	// The file's own name: the address drops the dot of 20110601.3, the number keeps it.
	const code = entry.filePath ? path.basename(entry.filePath).replace(/\.md$/, '') : id;
	const date = entry.data.pubDate;
	const body = entry.body ?? '';
	const collection = 'collection' in entry.data ? entry.data.collection?.trim() || undefined : undefined;
	const related = 'related' in entry.data ? entry.data.related?.trim() || undefined : undefined;
	const tags = ('tags' in entry.data ? (entry.data.tags ?? '') : '')
		.split(',')
		.map((tag) => tag.trim().toLowerCase())
		.filter(Boolean);
	const lead = readLead(section, body, entry.data.title);
	const title =
		lead.title ??
		(section === 'essays'
			? entry.data.title
			: section === 'field-notes'
				? // The weekly logs of late 2025 and early 2026 have no title of their
					// own. Each is numbered by the last day it covers.
					`Week ending ${longDate(dateOfCode(code) ?? date)}`
				: `${collection ?? SECTION_LABEL[section]} ${code}`);
	const picture = pictureOf(entry);
	const own = picture && !(await backdrops()).has(picture) ? picture : undefined;
	return {
		section,
		id,
		url: `/${section}/${id}`,
		code,
		date,
		title,
		named: Boolean(lead.title) || section === 'essays' || section === 'field-notes',
		dek: lead.dek,
		description: entry.data.description ?? '',
		collection,
		related: related ? fromJournal(related) : undefined,
		tags,
		plate: await readPlate(own),
	};
}

const sectionCache = new Map<Section, Promise<Item[]>>();

/** Every entry of a section, newest first. Whatever is in the collection is published. */
export function getItems(section: Section): Promise<Item[]> {
	let pending = sectionCache.get(section);
	if (!pending) {
		pending = (async () => {
			const entries = await getCollection(section);
			const items = await Promise.all(entries.map((entry) => toItem(entry as AnyEntry)));
			return items.sort((a, b) => b.date.valueOf() - a.date.valueOf() || b.id.localeCompare(a.id));
		})();
		sectionCache.set(section, pending);
	}
	return pending;
}

const newestFirst = (a: Item, b: Item) => b.date.valueOf() - a.date.valueOf() || b.id.localeCompare(a.id);

/**
 * The Essays list: every essay, plus each Field Note whose `tags` line names
 * `essays`. Such a piece stays one file at one address, under Field Notes;
 * it is only listed twice. Everything that counts or sends entries reads
 * getItems, so nothing is counted or sent twice.
 */
export async function getEssays(): Promise<Item[]> {
	const [essays, notes] = await Promise.all([getItems('essays'), getItems('field-notes')]);
	return [...essays, ...notes.filter((item) => item.tags.includes('essays'))].sort(newestFirst);
}

/** Every picture the site shows as a thumbnail, each once. */
export async function getPlates(): Promise<Plate[]> {
	const items = (await Promise.all(SECTIONS.map(getItems))).flat();
	const seen = new Map<string, Plate>();
	for (const item of items) if (item.plate && !seen.has(item.plate.key)) seen.set(item.plate.key, item.plate);
	return [...seen.values()];
}

export const longDate = (date: Date) => date.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
export const isoDate = (date: Date) =>
	`${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
