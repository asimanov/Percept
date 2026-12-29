// Draws the pictures other sites show for this one, in the site's own type:
//   public/share.jpg       the link preview for pages with no drawing of their own, 1200 x 630
//   public/touch-icon.png  the home-screen and bookmark icon, 180 x 180
// An entry's link preview is its own drawing; this one stands for the home
// page, the lists and the pages about the project.
// Run with `npm run share-image` when the name or the line under it changes,
// and keep SHARE_IMAGE_ALT in src/consts.ts in step with what the preview says.
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const base64 = async (path) => (await readFile(new URL(path, import.meta.url))).toString('base64');
const font = (file) => base64(`../public/fonts/${file}`);
const out = (file) => fileURLToPath(new URL(`../public/${file}`, import.meta.url));
const mark = `data:image/png;base64,${await base64('../public/assets/product/images/percept.png')}`;

const preview = `<!doctype html><html lang="en"><meta charset="utf-8"><style>
@font-face { font-family: "Literata"; font-weight: 200 900; src: url(data:font/woff2;base64,${await font('literata-latin-wght-normal.woff2')}); }
@font-face { font-family: "Literata"; font-style: italic; font-weight: 200 900; src: url(data:font/woff2;base64,${await font('literata-latin-wght-italic.woff2')}); }
@font-face { font-family: "IBM Plex Mono"; font-weight: 500; src: url(data:font/woff2;base64,${await font('ibm-plex-mono-latin-500-normal.woff2')}); }
* { box-sizing: border-box; margin: 0; }
body { background: #100f0f; color: #fffcf0; display: grid; grid-template-rows: auto 1fr auto; height: 630px; padding: 60px 72px 54px; width: 1200px; }
.record { align-items: center; color: #b7b5ac; display: flex; font: 500 22px/1 "IBM Plex Mono"; gap: 18px; letter-spacing: 0.1em; text-transform: uppercase; }
.record i { background: #8b7ec8; height: 12px; width: 12px; }
.record b { background: #575653; flex: 1; height: 2px; }
.record span:last-child { color: #fffcf0; letter-spacing: 0.04em; text-transform: none; }
.name { align-items: center; align-self: center; display: flex; gap: 44px; }
.name img { height: 190px; width: 190px; }
h1 { font: 500 132px/0.98 "Literata"; letter-spacing: -0.025em; }
.lead { color: #cecdc3; font: italic 400 33px/1.35 "Literata"; white-space: nowrap; }
</style><body>
<p class="record"><i></i><span>Field Notes · Essays · Art</span><b></b><span>perceptindex.com</span></p>
<div class="name"><img src="${mark}" alt=""><h1>Percept<br>Index</h1></div>
<p class="lead">Illustrated field notes on consciousness, practice, and the life around it.</p>
</body></html>`;

const icon = `<!doctype html><html><meta charset="utf-8"><style>
* { margin: 0; } body { background: #100f0f; display: grid; height: 180px; place-items: center; width: 180px; } img { height: 148px; width: 148px; }
</style><body><img src="${mark}" alt=""></body></html>`;

let browser;
for (const channel of ['msedge', 'chrome']) {
	try {
		browser = await chromium.launch({ channel });
		break;
	} catch {}
}
if (!browser) throw new Error('No Edge or Chrome found to draw with.');

try {
	const draw = async (html, width, height, file, options) => {
		const page = await browser.newPage({ viewport: { width, height } });
		await page.setContent(html, { waitUntil: 'load' });
		await page.evaluate(() => document.fonts.ready);
		await page.screenshot({ path: out(file), ...options });
		await page.close();
		console.log(`Wrote ${out(file)}`);
	};
	await draw(preview, 1200, 630, 'share.jpg', { type: 'jpeg', quality: 90 });
	await draw(icon, 180, 180, 'touch-icon.png', { type: 'png' });
} finally {
	await browser.close();
}
