import rss from '@astrojs/rss';
import { getCollection } from 'astro:content';
import type { APIContext } from 'astro';
import { getItems, type Section } from '../lib/entries';

export const prerender = true;

export async function GET(context: APIContext) {
  // Load each collection
  const [art, M43, essays, fieldNotes] = await Promise.all([
    getCollection('art'),
    getCollection('M43'),
    getCollection('essays'),
    getCollection('field-notes'),
  ]);

  // The title a reader sees. A Field Note's frontmatter title is its date;
  // lib/entries.ts reads the real one from the entry's opening heading.
  const sections: Section[] = ['art', 'M43', 'essays', 'field-notes'];
  const titles = new Map(
    (await Promise.all(sections.map(getItems))).flat().map((item) => [`${item.section}/${item.id}`, item.title]),
  );

  // Flatten. Do not create your own `collection` field.
  const all = [...art, ...M43, ...essays, ...fieldNotes];

  // Labels and base paths keyed by the built-in post.collection value
  const labels = {
    art: 'Art',
    M43: 'M43',
    essays: 'Essays',
    'field-notes': 'Field Notes',
  } as const;

  const basePaths = {
    art: '/art/',
    M43: '/M43/',
    essays: '/essays/',
    'field-notes': '/field-notes/',
  } as const;

  // Sort newest first by updatedDate, then pubDate
  all.sort((a, b) => {
    const da = new Date(a.data.updatedDate ?? a.data.pubDate).valueOf();
    const db = new Date(b.data.updatedDate ?? b.data.pubDate).valueOf();
    return db - da;
  });

  const recent = all.slice(0, 100);

  const items = recent.map((post) => {
    const name = post.collection as keyof typeof basePaths;
    const label = labels[name];
    const base = basePaths[name];

    const linkPath = `${base}${post.id}`;
    const absLink = new URL(linkPath, context.site!).toString();

    const bg = post.data.background
      ? new URL(post.data.background, context.site!).toString()
      : null;

    const enclosure = bg ? `<enclosure url="${bg}" length="0" type="${inferMime(bg)}" />` : '';
    const author = post.data.author ? `<author>${escapeXml(post.data.author)}</author>` : '';
    const guid = `<guid isPermaLink="true">${absLink}</guid>`;
    const category = `<category>${escapeXml(label)}</category>`;

    return {
      title: titles.get(`${name}/${post.id.replace(/\.md$/, '')}`) ?? post.data.title ?? post.id,
      description: post.data.description ?? '',
      link: linkPath,
      pubDate: post.data.updatedDate ?? post.data.pubDate,
      customData: `${guid}${author}${category}${enclosure}`,
    };
  });

  return rss({
    site: context.site!, // site is set in astro.config.mjs
    title: 'Percept Index',
    description: 'Illustrated field notes on consciousness, practice, and the life around it: new Field Notes, essays, art and photographs.',
    items,
  });
}

// ---- helpers ----
function inferMime(url: string): string {
  const u = url.toLowerCase();
  if (u.endsWith('.jpg') || u.endsWith('.jpeg')) return 'image/jpeg';
  if (u.endsWith('.png')) return 'image/png';
  if (u.endsWith('.webp')) return 'image/webp';
  if (u.endsWith('.gif')) return 'image/gif';
  return 'image/*';
}

function escapeXml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}
