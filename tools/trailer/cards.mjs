// The trailer's title cards and end card as 1920x1080 PNGs, in the game's own
// type and colors. The words get the screen to themselves, between the clips: a
// card takes the look of the game's UI at that point in the music, candy (white)
// before the glasses go on, plain typewriter paper after.
import puppeteer from 'puppeteer-core';
import { mkdirSync } from 'node:fs';
import { BROWSER, FONTS } from './common.mjs';
import { DESK, PHONE } from './edit.mjs';

// name: [look, line, smaller line under it]
export const CARDS = {
  greener: ['candy', 'At Greener Pastures,', 'the grass is always greener.'],
  glasses: ['candy', 'Until you find the glasses.'],
  convince: ['truth', 'Convince the flock.'],
  investigate: ['truth', 'Investigate the conspiracy.'],
  free: ['truth', 'Free the flock.'],
  chapters: ['truth', 'Three chapters.', 'It goes all the way up.'],
};

const CSS = `
@font-face { font-family: 'Baloo 2'; font-weight: 500 800; src: url('${FONTS}/Baloo2.woff2') format('woff2'); }
@font-face { font-family: 'Titan One'; src: url('${FONTS}/TitanOne.woff2') format('woff2'); }
@font-face { font-family: 'Special Elite'; src: url('${FONTS}/SpecialElite.woff2') format('woff2'); }
:root { --grape:#3E1F7A; --grape-soft:#6A4BB0; --pink:#FF5FA2; --lemon:#FFE14D; --paper:#D9D5C9; --ink:#22211F; --ink-soft:#55524B; --stamp:#B3261E; --leaf:#24502C; --meadow:#F1F6EA; --sprout:#5FA046; }
html, body { margin: 0; width: 1920px; height: 1080px; background: transparent; -webkit-font-smoothing: antialiased; }
.card { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; padding: 0 160px; }
.card b { display: block; font-weight: inherit; }
.card span { display: block; margin-top: 18px; }
.card.candy { background: #fff; color: var(--grape); font: 400 112px/1.08 'Titan One'; }
.card.candy span { font: 800 64px/1.15 'Baloo 2'; color: var(--pink); }
.card.truth { background: var(--paper); color: var(--ink); font: 400 96px/1.15 'Special Elite'; }
.card.truth span { font-size: 54px; color: var(--stamp); }
/* the end card */
.end { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; background: #fff; }
.logo { margin: 0; font: 400 172px/.86 'Titan One'; text-transform: uppercase; color: var(--lemon); -webkit-text-stroke: 9px var(--grape); paint-order: stroke fill; text-shadow: 10px 11px 0 var(--pink); text-align: center; }
.logo span { display: block; } .logo span + span { color: #fff; margin-left: .16em; }
.tag { margin: 40px 0 0; padding: 10px 22px 8px; font: 400 40px/1.25 'Special Elite'; background: var(--paper); color: var(--ink); transform: rotate(-2deg); box-shadow: 0 5px 0 var(--ink); }
.play { margin: 64px 0 0; font: 800 50px/1.1 'Baloo 2'; color: var(--grape); }
.url { margin: 18px 0 0; padding: 12px 36px 10px; font: 800 44px/1.1 'Baloo 2'; color: var(--grape); background: #fff; border: 5px solid var(--grape); border-radius: 999px; box-shadow: 6px 6px 0 var(--pink); }
.fine { margin: 36px 0 0; font: 600 28px/1.6 'Baloo 2'; color: var(--grape-soft); text-align: center; }
`;

const cards = {};
for (const [k, [look, line, sub]] of Object.entries(CARDS)) {
  cards[`card-${k}`] = `<div class="card ${look}"><b>${line}</b>${sub ? `<span>${sub}</span>` : ''}</div>`;
}
cards.end = `<div class="end">
  <h1 class="logo"><span>Wake up</span><span>Sheeple</span></h1>
  <p class="tag">The grass isn't greener. It's painted.</p>
  <p class="play">Three chapters · Play free in your browser</p>
  <p class="url">garrett391.github.io/wake-up-sheeple</p>
  <p class="fine">Desktop or phone · No download<br>Made by Garrett Michael · Story by Nick Finksy · Built with Claude<br>Every picture and sound is made in code</p>
</div>`;

// the desktop-and-phone frame: white, with two windows the clips play behind
const hole = (b) => `<rect x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}" rx="${b.r}"/>`;
const label = (b, t) => `<text x="${b.x + b.w / 2}" y="${b.y + b.h + 62}" text-anchor="middle" font-family="'Baloo 2'" font-weight="800" font-size="34" letter-spacing="5" fill="#6A4BB0">${t}</text>`;
cards['frame-devices'] = `<svg width="1920" height="1080" style="position:absolute;inset:0">
  <defs><mask id="m"><rect width="1920" height="1080" fill="#fff"/><g fill="#000">${hole(DESK)}${hole(PHONE)}</g></mask></defs>
  <g fill="#FF5FA2" mask="url(#m)"><g transform="translate(8 8)">${hole(DESK)}${hole(PHONE)}</g></g>
  <rect width="1920" height="1080" fill="#fff" mask="url(#m)"/>
  <g fill="none" stroke="#3E1F7A" stroke-width="6">${hole(DESK)}${hole(PHONE)}</g>
  <text x="${DESK.x + DESK.w / 2}" y="185" text-anchor="middle" font-family="Titan One" font-size="84" fill="#3E1F7A">Play on desktop or phone.</text>
  ${label(DESK, 'DESKTOP')}${label(PHONE, 'PHONE')}
</svg>`;

mkdirSync('cards', { recursive: true });
const browser = await puppeteer.launch({ executablePath: BROWSER, headless: true, args: ['--hide-scrollbars'], defaultViewport: { width: 1920, height: 1080 } });
const page = await browser.newPage();
await page.goto(`${FONTS}/OFL-Baloo2.txt`); // same origin as the fonts
for (const [name, html] of Object.entries(cards)) {
  await page.setContent(`<!DOCTYPE html><html><head><meta charset="utf-8"><style>${CSS}</style></head><body>${html}</body></html>`);
  await page.evaluate(() => Promise.all([...document.fonts].map((f) => f.load())));
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: `cards/${name}.png`, omitBackground: name === 'frame-devices' });
}
console.log('cards:', Object.keys(cards).join(' '));
await browser.close();
