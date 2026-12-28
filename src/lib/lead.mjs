// The opening of a Field Note.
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
// Both shapes are read here, once, so that the page can set the title as its
// own heading and every list can name the entry. Plain JavaScript, because
// astro.config.mjs loads it too.

const MONTHS = 'January|February|March|April|May|June|July|August|September|October|November|December';

// Headings that are a date, a weekday or the section's own name are labels.
const LABEL = new RegExp(
	`^(\\d{8}.*|Field Notes\\b.*|Meditation|(Mon|Tues|Wednes|Thurs|Fri|Satur|Sun)day\\b.*|(${MONTHS})\\s+\\d.*)$`,
	'i',
);

const plain = (text) => text.replace(/[*_`]/g, '').replace(/\s+/g, ' ').trim();

/**
 * Sort the two opening headings into a title and the line that goes with it.
 * @param {string | undefined} first
 * @param {string | undefined} [second]
 * @returns {{ title?: string, label?: string }}
 */
export function sortLead(first, second) {
	const lines = [first, second].filter(Boolean).map(plain);
	const title = lines.find((line) => !LABEL.test(line));
	const label = lines.find((line) => line !== title);
	return { title, label };
}

/**
 * The same reading, from an entry's markdown source.
 * @param {string} body
 * @returns {{ title?: string, label?: string }}
 */
export function readLead(body) {
	const opening = body.trimStart().match(/^###\s+(.+?)\s*\r?\n\s*(?:\r?\n\s*)*(?:#####\s+(.+?)\s*(?:\r?\n|$))?/);
	if (!opening) return {};
	return sortLead(opening[1], opening[2]);
}

const textOf = (node) => (node.children ? node.children.map(textOf).join('') : (node.value ?? ''));

/**
 * Remark plugin: lift the opening headings of a Field Note out of the body.
 * The layout sets them in the page's header, so they must not print twice.
 * What was found is passed on as `lead` in the entry's remark frontmatter.
 */
export function remarkLead() {
	return (tree, file) => {
		const source = String(file.path ?? file.history?.[0] ?? '').replace(/\\/g, '/');
		if (!source.includes('/content/field-notes/')) return;

		const nodes = tree.children;
		if (nodes[0]?.type !== 'heading' || nodes[0].depth !== 3) return;

		const second = nodes[1]?.type === 'heading' && nodes[1].depth === 5 ? nodes[1] : undefined;
		const lead = sortLead(textOf(nodes[0]), second && textOf(second));
		if (!lead.title) return;

		nodes.splice(0, second ? 2 : 1);
		// A spacer some entries put under the headings.
		while (nodes[0]?.type === 'html' && /^<br\s*\/?>$/i.test(nodes[0].value.trim())) nodes.shift();

		file.data.astro ??= {};
		file.data.astro.frontmatter ??= {};
		file.data.astro.frontmatter.lead = lead;
	};
}
