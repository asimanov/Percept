// Counts Anton's own terms in the entries of one year and writes the result
// to a data file. The terms and the counting live in src/lib/terms.mjs, which
// the year page also uses at build time; this file is for reading the counts
// outside the site. No entry is changed. Step 1 of the subject pass (spec of
// 20261226).
//
//   npm run term-counts [-- year]
//
// Writes src/data/subjects-terms-<year>.json.

import fs from 'node:fs';
import path from 'node:path';
import { countTerms, plainText } from '../src/lib/terms.mjs';

const year = Number(process.argv[2] ?? 2026);
const SECTIONS = ['field-notes', 'essays', 'art'];
const root = path.resolve(import.meta.dirname, '..');

function pubDate(raw) {
	const m = /^pubDate:\s*['"]?(\d{1,2})\/(\d{1,2})\/(\d{4})/m.exec(raw);
	return m ? `${m[3]}${m[1].padStart(2, '0')}${m[2].padStart(2, '0')}` : undefined;
}

const entries = [];
for (const type of SECTIONS) {
	const dir = path.join(root, 'src/content', type);
	for (const file of fs.readdirSync(dir).sort()) {
		if (!/\.mdx?$/.test(file)) continue;
		const raw = fs.readFileSync(path.join(dir, file), 'utf8').replace(/\r\n/g, '\n');
		const date = pubDate(raw);
		if (!date || Number(date.slice(0, 4)) !== year) continue;
		const body = raw.replace(/^---\n[\s\S]*?\n---\n?/, '');
		entries.push({ slug: file.replace(/\.mdx?$/, ''), type, date, text: plainText(body) });
	}
}

const { entriesByMonth, terms } = countTerms(entries);

const data = {
	year,
	about: 'Counts of Anton’s own terms in the entry bodies (frontmatter, markup, picture syntax, link targets and bare addresses left out). Plain text matching, no model. `total` is matches; `entries` is how many entries have at least one. Every `byMonth` and `entriesByMonth` list runs January to December. `common` marks an everyday word.',
	entryCount: entries.length,
	entriesBySection: Object.fromEntries(SECTIONS.map((s) => [s, entries.filter((e) => e.type === s).length])),
	entriesByMonth,
	terms,
};

const out = path.join(root, 'src/data', `subjects-terms-${year}.json`);
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, JSON.stringify(data, null, '\t') + '\n');

console.log(`${entries.length} entries of ${year}; ${terms.length} terms -> ${path.relative(root, out)}`);
for (const t of terms) console.log(String(t.total).padStart(5), String(t.entries).padStart(4), ' ', t.first?.date ?? '--------', ' ', t.term);
