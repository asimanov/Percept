# Percept Index

The website at [perceptindex.com](https://perceptindex.com/): illustrated field notes on consciousness, practice, and the life around it.

![Percept Index](public/share.jpg)

This repository is the source of truth for everything published. An entry goes up here first and to other platforms after.

## Run it

Needs Node 22.

```sh
npm install
npm run dev        # http://localhost:4321
npm run build      # type check, then build into dist/
npm run preview    # serve dist/
```

Pushing `main` deploys the site through Cloudflare Pages.

## How it is put together

It is a static [Astro](https://astro.build/) site. Every entry is a Markdown file numbered by its date, `YYYYMMDD.md`, and that number is its address.

| Folder | Holds |
| --- | --- |
| `src/content/field-notes/` | Field Notes |
| `src/content/essays/` | Essays |
| `src/content/art/` | Drawings that stand on their own, grouped into series by `collection` |
| `src/content/M43/` | Photographs |
| `public/Media/` | The full-size pictures the entries point at |
| `src/pages/` | The lists, the entry routes, the pages about the project, the feeds |
| `src/components/`, `src/layouts/` | `Site.astro` is the page shell; `Entry.astro` is the entry page all four sections share |
| `src/lib/` | Reads the collections into one shape (`entries.ts`), finds each entry's title (`lead.mjs`), counts the year (`year.ts`) |
| `src/styles/` | `site.css`, on top of the vendored [Baseline](https://github.com/asimanov/baseline) stylesheet |
| `functions/api/` | Two Cloudflare Pages Functions: the contact form and the response form under an entry |
| `tools/` | `share-image.mjs` draws the link preview and the touch icon |

### An entry

```md
---
title: '20261228'
description: 'One or two sentences for lists and link previews.'
pubDate: 'Dec 28 2026'
background: '/Media/2026/20261228-s9.jpg'
---

### The title of the entry

##### Field Notes: an optional line under the title

The text.
```

- A Field Note's title is its opening `###` heading. An essay's title is its frontmatter `title`. Art and photographs may go without a title and are then named by series and number.
- `background` (or `asset`, for art and photographs) is the entry's picture. It is shown whole, never cropped. Small versions are made at build time and served from `/t/`; the full-size file is never resized or committed twice.
- A picture wider than 2.5 to 1 is treated as a banner. A picture several entries share is treated as a backdrop and left off; those entries show as text only.

Astro keeps each rendered entry until its file changes. After editing the code that renders entries (`src/lib/lead.mjs`), delete `.astro/data-store.json` and restart `npm run dev` to see the change.

### Old addresses

Entries once lived under `/journal/`. The build writes a redirect from each old address to today's, and links inside entries are rewritten as they are rendered, so nothing needs editing by hand.

### The year page

`/2026` is generated from the collections: counts, words, every picture of the year. Nothing on it is maintained by hand.

## Rights

The writing, drawings and photographs are Anton Simanov's, all rights reserved, and so is the site's code. `LICENSE` has the terms and names the work by others that the site uses.

## Feeds

- `/rss.xml`: everything, newest first
- `/rss/substack.xml`: the entries marked `exportToSubstack`

## Third parties

Pages load nothing from other sites except Google Analytics, and only on perceptindex.com. Cloudflare adds its own Web Analytics script to the live pages; that is a setting in the Cloudflare dashboard, not something in this repository. An entry can embed something of its own, such as a player. Fonts are served from `public/fonts/`: Instrument Sans, Literata and IBM Plex Mono, each under the SIL Open Font License.
