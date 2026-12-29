// Counts Anton's own terms in the entries of one year: plain text matching,
// no model. Reads the entry bodies and writes one data file; no entry is
// changed. Step 1 of the subject pass (spec of 20261226).
//
//   node tools/term-counts.mjs [year]
//
// Writes src/data/subjects-terms-<year>.json. Nothing on the site reads it yet.

import fs from 'node:fs';
import path from 'node:path';

const year = Number(process.argv[2] ?? 2026);
const SECTIONS = ['field-notes', 'essays', 'art'];
const root = path.resolve(import.meta.dirname, '..');

// One row per term. Each variant is a regular expression source; `cs` makes it
// case-sensitive. Every match of every variant counts once toward the term.
// `note` travels into the data file so a reader knows what was and was not counted.
const TERMS = [
	{ term: 'Focus 10', variants: [{ re: String.raw`\bfocus[\s-]*10\b` }, { re: String.raw`\bF[\s-]?10\b`, cs: true }] },
	{ term: 'Focus 12', variants: [{ re: String.raw`\bfocus[\s-]*12\b` }, { re: String.raw`\bF[\s-]?12\b`, cs: true }] },
	{ term: 'Focus 15', variants: [{ re: String.raw`\bfocus[\s-]*15\b` }, { re: String.raw`\bF[\s-]?15\b`, cs: true }] },
	{ term: 'Focus 18', variants: [{ re: String.raw`\bfocus[\s-]*18\b` }, { re: String.raw`\bF[\s-]?18\b`, cs: true }] },
	{ term: 'Focus 21', variants: [{ re: String.raw`\bfocus[\s-]*21\b` }, { re: String.raw`\bF[\s-]?21\b`, cs: true }] },
	{ term: 'Locale 1', variants: [{ re: String.raw`\blocale[\s-]*(1|I|one)\b` }] },
	{ term: 'Locale 2', variants: [{ re: String.raw`\blocale[\s-]*(2|II|two)\b` }] },
	{
		term: 'projection / out of body',
		variants: [{ re: String.raw`\bprojections?\b` }, { re: String.raw`\bout[\s-]of[\s-](the[\s-])?body\b` }, { re: String.raw`\bO?OBEs?\b`, cs: true }],
		note: 'Counts "projection(s)", "out of (the) body" and "OBE". Not counted: "project", "projected", "projecting", which are mostly the everyday words.',
	},
	{ term: 'lucid dream', variants: [{ re: String.raw`\blucid(ity|ly)?(\s+dream\w*)?\b` }], note: 'Counts every "lucid", with or without "dream" after it, and "lucidity".' },
	{ term: 'Liminal', variants: [{ re: String.raw`\bliminal(s|ity)?\b` }] },
	{ term: 'torus', variants: [{ re: String.raw`\b(torus|toruses|tori|toroid\w*)\b` }] },
	{ term: 'instrument', variants: [{ re: String.raw`\binstruments?\b` }] },
	{ term: 'stillness', variants: [{ re: String.raw`\bstillness\b` }], note: 'Not counted: "still".' },
	{ term: 'vibration', variants: [{ re: String.raw`\bvibrat(ions?|ional|ing|e|es|ed)\b` }] },
	{
		term: 'the inversion',
		variants: [{ re: String.raw`\binversions?\b` }, { re: String.raw`\binvert(s|ed|ing)?\b` }],
		note: 'Counts "inversion(s)" and "invert", "inverted", "inverting". Not counted: "inverse".',
	},
	{ term: 'Christ Consciousness', variants: [{ re: String.raw`\bchrist[\s-]*consciousness\b` }], note: 'Not counted: "Christ" on its own.' },
	{
		term: 'Gateway / Monroe',
		variants: [{ re: String.raw`\bGateway\b`, cs: true }, { re: String.raw`\bgateway\s*(tapes|program|experience)\b`, cs: true }, { re: String.raw`\bmonroe\b` }],
		note: 'Counts "Gateway" with a capital, "gateway tapes / program / experience" in lower case, and "Monroe". Not counted: "gateway" as an everyday word.',
	},
	{
		term: 'Mercury retrograde',
		variants: [{ re: String.raw`\bmercury\s+retrograde\b` }, { re: String.raw`(?<!mercury\s)\bretrograde\b` }],
		note: 'Counts "Mercury retrograde" and "retrograde" on its own. Not counted: "Mercury" on its own.',
	},
	{ term: 'Blackwater Tower', variants: [{ re: String.raw`\bblackwater(\s+tower)?\b` }], note: 'Not counted: "black water" as two words.' },
	{ term: 'Selene', variants: [{ re: String.raw`\bselene\b` }] },
	{ term: 'Belief', variants: [{ re: String.raw`\bbeliefs?\b` }], note: 'An everyday word: this is every use, not only the ledger term.' },
	{
		term: 'Experience',
		variants: [{ re: String.raw`(?<!gateway\s)\bexperiences?\b` }],
		note: 'An everyday word: this is every use of the noun or verb "experience(s)", not only the ledger term. "Gateway Experience" is left to Gateway / Monroe.',
	},
	{ term: 'Knowledge', variants: [{ re: String.raw`\bknowledge\b` }], note: 'An everyday word: this is every use, not only the ledger term.' },
	{ term: 'Gnosis', variants: [{ re: String.raw`\bgnosis\b` }] },
	{
		term: 'illustration',
		variants: [{ re: String.raw`\billustrations?\b` }, { re: String.raw`\billustrat(e|es|ed|ing)\b` }, { re: String.raw`\billustrators?\b`, cs: true }, { re: String.raw`\bphilustrators?\b` }],
		note: 'Counts "illustration(s)", "illustrate(d)", "illustrating", "illustrator" in lower case and "philustrator". Not counted: "Illustrator" with a capital, which is nearly always the program.',
	},
	{ term: 'AI', variants: [{ re: String.raw`\bA\.?I\.?(?![\w.])`, cs: true }, { re: String.raw`\bartificial intelligence\b` }], note: 'Not counted: "LLM", "ChatGPT", "Claude", "chatbot".' },
	{
		term: 'illness / healing',
		variants: [{ re: String.raw`\b(ill|illness|illnesses|sick|sickness|unwell)\b` }, { re: String.raw`\bheal(s|ed|ing)?\b` }],
		note: 'Counts "ill", "illness", "sick", "sickness", "unwell", "heal", "healed", "healing". Not counted: "health", "healthy", "fever", "flu", "cold".',
	},
];

/** The body as a reader meets it: no frontmatter, markup, picture syntax, link targets or bare addresses. */
function plain(raw) {
	return raw
		.replace(/\r\n/g, '\n')
		.replace(/^---\n[\s\S]*?\n---\n?/, '')
		.replace(/<!--[\s\S]*?-->/g, ' ')
		.replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ')
		.replace(/<[^>]+>/g, ' ')
		.replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
		.replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
		.replace(/https?:\/\/\S+/g, ' ')
		.replace(/&[a-z]+;/gi, ' ');
}

function pubDate(raw) {
	const m = /^pubDate:\s*['"]?(\d{1,2})\/(\d{1,2})\/(\d{4})/m.exec(raw);
	return m ? `${m[3]}${m[1].padStart(2, '0')}${m[2].padStart(2, '0')}` : undefined;
}

const entries = [];
for (const type of SECTIONS) {
	const dir = path.join(root, 'src/content', type);
	for (const file of fs.readdirSync(dir).sort()) {
		if (!/\.mdx?$/.test(file)) continue;
		const raw = fs.readFileSync(path.join(dir, file), 'utf8');
		const date = pubDate(raw);
		if (!date || Number(date.slice(0, 4)) !== year) continue;
		entries.push({ slug: file.replace(/\.mdx?$/, ''), type, date, text: plain(raw) });
	}
}
entries.sort((a, b) => a.date.localeCompare(b.date) || a.type.localeCompare(b.type) || a.slug.localeCompare(b.slug));

const months = Array.from({ length: 12 }, (_, i) => String(i + 1).padStart(2, '0'));
const perMonthEntries = months.map((m) => entries.filter((e) => e.date.slice(4, 6) === m).length);

const terms = TERMS.map(({ term, variants, note }) => {
	const forms = {};
	const byMonth = months.map(() => 0);
	const entriesByMonth = months.map(() => 0);
	const byEntry = [];
	let total = 0;
	for (const entry of entries) {
		let count = 0;
		for (const { re, cs } of variants) {
			for (const match of entry.text.matchAll(new RegExp(re, cs ? 'g' : 'gi'))) {
				const form = match[0].replace(/\s+/g, ' ');
				forms[form] = (forms[form] ?? 0) + 1;
				count += 1;
			}
		}
		if (!count) continue;
		total += count;
		const month = Number(entry.date.slice(4, 6)) - 1;
		byMonth[month] += count;
		entriesByMonth[month] += 1;
		byEntry.push({ slug: entry.slug, type: entry.type, date: entry.date, count });
	}
	return {
		term,
		...(note ? { note } : {}),
		patterns: variants.map(({ re, cs }) => `/${re}/${cs ? '' : 'i'}`),
		total,
		entries: byEntry.length,
		first: byEntry[0] ? { date: byEntry[0].date, slug: byEntry[0].slug, type: byEntry[0].type } : null,
		forms: Object.fromEntries(Object.entries(forms).sort((a, b) => b[1] - a[1])),
		byMonth,
		entriesByMonth,
		byEntry,
	};
});

const stamp = new Date();
const data = {
	year,
	counted: `${stamp.getFullYear()}${String(stamp.getMonth() + 1).padStart(2, '0')}${String(stamp.getDate()).padStart(2, '0')}`,
	about: 'Counts of Anton’s own terms in the entry bodies (frontmatter, markup, picture syntax, link targets and bare addresses left out). Plain text matching, no model. `total` is matches; `entries` is how many entries have at least one. Every `byMonth` and `entriesByMonth` list runs January to December.',
	entryCount: entries.length,
	entriesBySection: Object.fromEntries(SECTIONS.map((s) => [s, entries.filter((e) => e.type === s).length])),
	entriesByMonth: perMonthEntries,
	terms,
};

const out = path.join(root, 'src/data', `subjects-terms-${year}.json`);
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, JSON.stringify(data, null, '\t') + '\n');

console.log(`${entries.length} entries of ${year}; ${terms.length} terms -> ${path.relative(root, out)}`);
for (const t of terms) console.log(String(t.total).padStart(5), String(t.entries).padStart(4), ' ', t.first?.date ?? '--------', ' ', t.term);
