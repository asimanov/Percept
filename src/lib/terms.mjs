// Anton's own terms and how they are counted in the entries: plain text
// matching, no model. Used by the year page at build time and by
// tools/term-counts.mjs, which writes the same counts to a data file.

// One row per term. Each variant is a regular expression source; `cs` makes it
// case-sensitive. Every match of every variant counts once toward the term.
// `note` travels into the data file so a reader knows what was and was not counted.
// `common` marks an everyday word, whose count is every use and not only Anton's sense of it.
export const TERMS = [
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
	{ term: 'Belief', common: true, variants: [{ re: String.raw`\bbeliefs?\b` }], note: 'An everyday word: this is every use, not only the ledger term.' },
	{
		term: 'Experience',
		common: true,
		variants: [{ re: String.raw`(?<!gateway\s)\bexperiences?\b` }],
		note: 'An everyday word: this is every use of the noun or verb "experience(s)", not only the ledger term. "Gateway Experience" is left to Gateway / Monroe.',
	},
	{ term: 'Knowledge', common: true, variants: [{ re: String.raw`\bknowledge\b` }], note: 'An everyday word: this is every use, not only the ledger term.' },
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
export function plainText(raw) {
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

/**
 * Counts every term in a set of entries.
 * @param {{ slug: string, type: string, date: string, text: string }[]} entries  date is YYYYMMDD; text is already plain
 */
export function countTerms(entries) {
	const sorted = [...entries].sort((a, b) => a.date.localeCompare(b.date) || a.type.localeCompare(b.type) || a.slug.localeCompare(b.slug));
	const months = Array.from({ length: 12 }, (_, i) => i);
	const entriesByMonth = months.map((m) => sorted.filter((e) => Number(e.date.slice(4, 6)) - 1 === m).length);
	const terms = TERMS.map(({ term, variants, note, common }) => {
		const forms = {};
		const byMonth = months.map(() => 0);
		const inMonth = months.map(() => 0);
		const byEntry = [];
		let total = 0;
		for (const entry of sorted) {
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
			inMonth[month] += 1;
			byEntry.push({ slug: entry.slug, type: entry.type, date: entry.date, count });
		}
		return {
			term,
			...(note ? { note } : {}),
			...(common ? { common: true } : {}),
			patterns: variants.map(({ re, cs }) => `/${re}/${cs ? '' : 'i'}`),
			total,
			entries: byEntry.length,
			first: byEntry[0] ? { date: byEntry[0].date, slug: byEntry[0].slug, type: byEntry[0].type } : null,
			forms: Object.fromEntries(Object.entries(forms).sort((a, b) => b[1] - a[1])),
			byMonth,
			entriesByMonth: inMonth,
			byEntry,
		};
	});
	return { entriesByMonth, terms };
}
