// The opening of an entry, and the old /journal/ addresses.
//
// A Field Note's frontmatter title is its date. The title a reader sees is a
// heading at the top of the body, and its position changed during 2026:
//
//   ### Somebody has to run the astral in sprints.      (title)
//   ##### Field Notes: a folder of markdown files...    (the line under it)
//
//   ### Field Notes 20260307 - Saturday                 (the line over it)
//   ##### What if nothing more needs to be built?       (title)
//
// An essay repeats its frontmatter title as its first heading, and a piece of
// art is named by its first heading. All of it is read here, once, so that a
// page can set the title as its own heading and every list can name the
// entry. Plain JavaScript, because astro.config.mjs loads it too.

import fs from 'node:fs';
import path from 'node:path';

const MONTHS = 'January|February|March|April|May|June|July|August|September|October|November|December';

// Headings that are a date, a weekday or the section's own name are labels.
const LABEL = new RegExp(
	`^(\\d{8}.*|Field Notes\\b.*|Meditation|(Mon|Tues|Wednes|Thurs|Fri|Satur|Sun)day\\b.*|(${MONTHS})\\s+\\d.*)$`,
	'i',
);

// A label that only repeats the entry's number or day says nothing under a title.
// A few older art entries open with a heading that announces the text under
// the picture ("Full disclosure", "Immediate Retrospective:"). That is a
// section heading, not the name of the piece, so it stays in the text.
const ART_NOTE = /^(full (context|disclosure)\b|immediate retrospective)|:$/i;

const BARE_LABEL = new RegExp(
	`^(Field Notes\\s+)?(\\d{8}\\b.*|(Mon|Tues|Wednes|Thurs|Fri|Satur|Sun)day\\b.*|(${MONTHS})\\s+\\d.*)$`,
	'i',
);

/** @param {string} text */
const plain = (text) => text.replace(/[*_`]/g, '').replace(/\s+/g, ' ').trim();

/** @param {string} text */
const loose = (text) => plain(text).toLowerCase().replace(/[^a-z0-9]+/g, '');

/**
 * What the opening headings of an entry say.
 * @param {'field-notes' | 'essays' | 'art' | 'M43'} section
 * @param {string | undefined} first   the opening ### heading
 * @param {string | undefined} second  the ##### heading right under it
 * @param {string} [frontTitle]        the title in the entry's frontmatter
 * @returns {{ title?: string, dek?: string }} empty when the headings stay in the body
 */
export function sortLead(section, first, second, frontTitle) {
	if (!first) return {};
	const a = plain(first);
	const b = second ? plain(second) : undefined;

	if (section === 'field-notes') {
		const lines = [a, b].filter((line) => line !== undefined);
		const title = lines.find((line) => !LABEL.test(line));
		if (!title) return {};
		const label = lines.find((line) => line !== title)?.replace(/^Field Notes:\s*/i, '');
		return { title, dek: label && !BARE_LABEL.test(label) ? label : undefined };
	}

	if (section === 'essays') {
		// Early essays open with a section heading of their own; that one stays.
		if (!frontTitle || loose(a) !== loose(frontTitle)) return {};
		return { title: plain(frontTitle), dek: b };
	}

	// A piece of art whose first heading is a date has no name of its own.
	if (section === 'art') return LABEL.test(a) || ART_NOTE.test(a) ? {} : { title: a, dek: b };

	return {};
}

/**
 * The same reading, from an entry's markdown source.
 * @param {'field-notes' | 'essays' | 'art' | 'M43'} section
 * @param {string} body
 * @param {string} [frontTitle]
 * @returns {{ title?: string, dek?: string }}
 */
export function readLead(section, body, frontTitle) {
	const opening = body
		.replace(/^(\s|<br\s*\/?>)+/i, '')
		.match(/^###\s+(.+?)\s*(?:\r?\n|$)\s*(?:\r?\n\s*)*(?:#####\s+(.+?)\s*(?:\r?\n|$))?/);
	if (!opening) return {};
	return sortLead(section, opening[1], opening[2], frontTitle);
}

/** @param {any} node */
const textOf = (node) => (node.children ? node.children.map(textOf).join('') : (node.value ?? ''));

/** @param {any} node */
const isBreak = (node) => node?.type === 'html' && /^(<br\s*\/?>\s*)+$/i.test(node.value.trim());

/** @param {string} source */
function sectionOf(source) {
	return /** @type {'field-notes' | 'essays' | 'art' | undefined} */ (source.match(/\/content\/(field-notes|essays|art)\//)?.[1]);
}

/**
 * Remark plugin: lift the opening headings of an entry out of its body.
 * The page sets them in its header, so they must not print twice.
 */
export function remarkLead() {
	return (/** @type {any} */ tree, /** @type {any} */ file) => {
		const section = sectionOf(String(file.path ?? file.history?.[0] ?? '').replace(/\\/g, '/'));
		if (!section) return;

		const nodes = tree.children;
		let at = 0;
		while (isBreak(nodes[at])) at += 1;
		const first = nodes[at];
		if (first?.type !== 'heading' || first.depth !== 3) return;

		const second = nodes[at + 1]?.type === 'heading' && nodes[at + 1].depth === 5 ? nodes[at + 1] : undefined;
		const lead = sortLead(section, textOf(first), second && textOf(second), file.data?.astro?.frontmatter?.title);
		if (!lead.title) return;

		nodes.splice(0, at + (second ? 2 : 1));
		// A spacer some entries put under the headings.
		while (isBreak(nodes[0])) nodes.shift();
	};
}

// --- The old /journal/ addresses -------------------------------------------
//
// Until 2025 every entry lived under /journal/. Each is now a Field Note or
// an essay under the same number. Links inside entries, and the `related`
// field of a piece of art, still use the old address.

/** @type {Map<string, string> | undefined} */
let homes;

/** Every entry's number and the section it lives in now. */
export function journalHomes(root = process.cwd()) {
	if (!homes) {
		homes = new Map();
		// Field Notes win where a number exists in both.
		for (const section of ['essays', 'field-notes']) {
			const dir = path.join(root, 'src', 'content', section);
			for (const name of fs.existsSync(dir) ? fs.readdirSync(dir) : []) {
				if (name.endsWith('.md')) homes.set(name.replace(/\.md$/, ''), section);
			}
		}
	}
	return homes;
}

/**
 * Today's address of an old /journal/ link; any other link comes back as it was.
 * @param {string} href
 */
export function fromJournal(href) {
	// /percept/ID is older still: one essay links to another that way.
	const old = href.match(/^\/(?:journal|percept)\/([^/#?]+)\/?(#.*)?$/);
	if (!old) return /^\/journal\/?$/.test(href) ? '/field-notes' : href;
	const section = journalHomes().get(old[1]);
	return section ? `/${section}/${old[1]}${old[2] ?? ''}` : href;
}

/** Remark plugin: point links inside an entry at today's addresses. */
export function remarkJournalLinks() {
	/** @param {any} node */
	const visit = (node) => {
		if (node.type === 'link' && typeof node.url === 'string') node.url = fromJournal(node.url);
		for (const child of node.children ?? []) visit(child);
	};
	return visit;
}
