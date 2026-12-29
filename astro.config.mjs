import { defineConfig } from 'astro/config';
import mdx from '@astrojs/mdx';
import sitemap from '@astrojs/sitemap';
import { unified } from '@astrojs/markdown-remark';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { journalHomes, remarkJournalLinks, remarkLead } from './src/lib/lead.mjs';

// Until 2025 every entry lived under /journal/. Each old address is sent to
// the entry's place today, so links out on the web still arrive. The lines
// are added to the _redirects file Cloudflare Pages reads.
const journalRedirects = {
	name: 'journal-redirects',
	hooks: {
		'astro:build:done': ({ dir }) => {
			const file = path.join(fileURLToPath(dir), '_redirects');
			// Cloudflare matches the address exactly, so each one is listed with and without its closing slash.
			const lines = ['/journal /field-notes 301', '/journal/ /field-notes 301'];
			for (const [id, section] of [...journalHomes()].sort()) {
				lines.push(`/journal/${id} /${section}/${id} 301`, `/journal/${id}/ /${section}/${id} 301`);
			}
			const kept = fs.existsSync(file) ? fs.readFileSync(file, 'utf8').trimEnd() : '';
			fs.writeFileSync(file, `${kept}\n${lines.join('\n')}\n`);
		},
	},
};

// https://astro.build/config
export default defineConfig({
	site: 'https://perceptindex.com',
	// /links is a private list of bookmarks, marked noindex, so it stays out of the sitemap.
	integrations: [mdx(), sitemap({ filter: (page) => !/\/links\/?$/.test(page) }), journalRedirects],
	trailingSlash: 'ignore', // Options: 'always', 'never', or 'ignore'
	compressHTML: true,
	// Keep the pre-v7 remark/rehype markdown pipeline; the v7 default (Sätteri)
	// changes dash/quote typography and heading ids in rendered content.
	// remarkLead lifts an entry's opening headings out of its body, so the page
	// can set them as its own title; remarkJournalLinks points old /journal/
	// links at today's addresses (both in src/lib/lead.mjs).
	markdown: { processor: unified({ remarkPlugins: [remarkLead, remarkJournalLinks] }) },
	// Astro's own cache defaults to node_modules/.astro, also inside Dropbox.
	// `astro check` keeps a second Vite cache there (vite-sync) and hits the
	// same EBUSY rename as below, so it moves out with it.
	cacheDir: path.join(os.homedir(), '.cache', 'astro-percept-index'),
	vite: {
		// Vite's dep-optimizer cache defaults to node_modules/.vite, which lives
		// inside the Dropbox tree. Dropbox's file watcher (and Defender) briefly
		// lock that folder during the `deps_temp_* -> deps` rename, causing the
		// intermittent "EBUSY: resource busy or locked, rename ..." build failures.
		// Point the cache at a local path outside Dropbox so the rename is never
		// contended.
		cacheDir: path.join(os.homedir(), '.cache', 'vite-percept-index'),
	},
});
