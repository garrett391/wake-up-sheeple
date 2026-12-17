// The music bed: the game's own jingle, played by the game's own synth, with its
// mood changing on the edit's section lines (edit.mjs). Writes out/bed.wav, with
// time 0 at the first note.
import puppeteer from 'puppeteer-core';
import { writeFileSync } from 'node:fs';
import { BROWSER, GAME, SR } from './common.mjs';
import { CLOCK, AUDIO } from './rec.mjs';
import { sections, LENGTH } from './edit.mjs';

const TAIL = 3; // let the last notes ring
const browser = await puppeteer.launch({ executablePath: BROWSER, headless: true, args: ['--mute-audio'] });
const page = await browser.newPage();
page.on('pageerror', (e) => console.log('PAGE ERROR', e.message));
await page.evaluateOnNewDocument(CLOCK);
await page.evaluateOnNewDocument(AUDIO(Math.ceil(LENGTH + TAIL + 4), true, false)); // music only
await page.evaluateOnNewDocument(() => { try { localStorage.clear(); } catch (e) {} });
await page.goto(GAME, { waitUntil: 'load' });
const S = (fn, ...a) => page.evaluate(fn, ...a);
await S(() => window.__step(200));
// start the jingle: Snd schedules its first note 0.15 s after init
const t0 = await S(() => { window.__wus.Snd.init(); window.__wus.Snd.setMode('candy'); return window.__now() / 1000 + 0.15; });
// The synth looks 0.14 s ahead, so a mood set 0.15 s before a step governs that
// step and nothing earlier.
for (const s of sections.slice(1)) {
  const at = t0 + s.at - 0.15;
  await S((ms) => { while (window.__now() + 10 <= ms) window.__step(10); window.__step(ms - window.__now()); }, at * 1000);
  await S((m) => window.__wus.Snd.setMode(m), s.mode);
}
await S((ms) => { while (window.__now() + 10 <= ms) window.__step(10); }, (t0 + LENGTH + TAIL) * 1000);
// the jingle loops forever; silence anything scheduled past the end card
const n = await S(async (t0, len, sr) => {
  const buf = await OfflineAudioContext.prototype.startRendering.call(window.__actx);
  const a = Math.round(t0 * sr), b = Math.min(buf.length, Math.round((t0 + len) * sr));
  const L = buf.getChannelData(0), R = buf.getChannelData(1), out = new Int16Array((b - a) * 2);
  for (let i = a; i < b; i++) { out[2 * (i - a)] = Math.round(Math.max(-1, Math.min(1, L[i])) * 32767); out[2 * (i - a) + 1] = Math.round(Math.max(-1, Math.min(1, R[i])) * 32767); }
  window.__pcm = new Uint8Array(out.buffer); return window.__pcm.length;
}, t0, LENGTH + TAIL, SR);
const parts = [];
for (let i = 0; i < n; i += 1 << 22) {
  const b64 = await S((i, k) => { const u = window.__pcm.subarray(i, i + k); let s = ''; for (let j = 0; j < u.length; j += 0x8000) s += String.fromCharCode(...u.subarray(j, j + 0x8000)); return btoa(s); }, i, 1 << 22);
  parts.push(Buffer.from(b64, 'base64'));
}
const pcm = Buffer.concat(parts), h = Buffer.alloc(44);
h.write('RIFF', 0); h.writeUInt32LE(36 + pcm.length, 4); h.write('WAVE', 8); h.write('fmt ', 12);
h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(2, 22); h.writeUInt32LE(SR, 24);
h.writeUInt32LE(SR * 4, 28); h.writeUInt16LE(4, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(pcm.length, 40);
writeFileSync('bed.wav', Buffer.concat([h, pcm]));
for (const s of sections) console.log(`${s.at.toFixed(2).padStart(6)} s  ${s.mode.padEnd(6)} ${s.n} steps  ${s.what}`);
console.log(`bed.wav: ${(pcm.length / 4 / SR).toFixed(2)} s (the edit is ${LENGTH.toFixed(2)} s)`);
await browser.close();
