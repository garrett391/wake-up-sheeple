// The recorder: drives the real game in Edge on a virtual clock and saves
//   out/<shot>/00000.jpg ...   one frame per 1/30 s of game time
//   out/<shot>/sound.wav       the game's own sound over the same clock
//   out/<shot>/log.json        frame times and marks (moments a shot logs)
//
// The clock: performance.now, Date.now, requestAnimationFrame and the timers
// are replaced, and the page only moves when we step it. However long a
// screenshot takes, the game sees exactly 1/30 s per frame.
//
// The sound: the game makes every sound with Web Audio, and asks the context
// for its currentTime. Here the AudioContext is an OfflineAudioContext whose
// currentTime is the virtual clock, so each note and effect is scheduled at the
// game time it happens. At the end the whole thing renders in one go, in sync
// with the frames. With music: false the music bus is cut, leaving the effects.
import puppeteer from 'puppeteer-core';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { BROWSER, GAME, FPS, SR } from './common.mjs';

const DT = 1000 / FPS;
const PACE = 200; // real ms per recorded frame; CSS animations are slowed to match

export const CLOCK = `(() => {
  let now = 0; const t0 = Date.now();
  const rafQ = []; let rafId = 0;
  const timers = new Map(); let tid = 1;
  performance.now = () => now;
  Date.now = () => t0 + now;
  window.requestAnimationFrame = (cb) => { const id = ++rafId; rafQ.push([id, cb]); return id; };
  window.cancelAnimationFrame = (id) => { const i = rafQ.findIndex((e) => e[0] === id); if (i >= 0) rafQ.splice(i, 1); };
  window.setTimeout = (cb, ms = 0, ...a) => { const id = tid++; timers.set(id, { at: now + Math.max(0, +ms || 0), cb, a }); return id; };
  window.clearTimeout = (id) => { timers.delete(id); };
  window.setInterval = (cb, ms = 0, ...a) => { const id = tid++; timers.set(id, { at: now + Math.max(1, +ms || 1), cb, a, every: Math.max(1, +ms || 1) }); return id; };
  window.clearInterval = window.clearTimeout;
  window.__step = (ms) => {
    const end = now + ms;
    for (;;) {
      let next = null;
      for (const e of timers) if (e[1].at <= end && (!next || e[1].at < next[1].at)) next = e;
      if (!next) break;
      const [id, t] = next;
      now = Math.max(now, t.at);
      if (t.every) t.at += t.every; else timers.delete(id);
      try { if (typeof t.cb === 'function') t.cb(...t.a); } catch (e) { console.error(e); }
    }
    now = end;
    const q = rafQ.splice(0);
    for (const [, cb] of q) { try { cb(now); } catch (e) { console.error(e); } }
  };
  window.__now = () => now;
})();`;

export const AUDIO = (len, music, fx = true) => `(() => {
  const Base = window.OfflineAudioContext;
  class Clocked extends Base {
    constructor() { super(2, ${SR} * ${len}, ${SR}); this.__gains = 0; window.__actx = this; }
    get currentTime() { return performance.now() / 1000; }
    get state() { return 'running'; }
    resume() { return Promise.resolve(); }
    suspend() { return Promise.resolve(); }
    createGain() {
      const g = super.createGain();
      // Snd makes master, then the music bus, then the effects bus
      const n = ++this.__gains;
      if ((n === 2 && !${music}) || (n === 3 && !${fx})) g.connect = (d) => d;
      return g;
    }
  }
  window.AudioContext = window.webkitAudioContext = Clocked;
})();`;

// a finger on a phone screen, as a screen recording shows it: a soft white dot
const FINGER = `(() => {
  const st = document.createElement('style');
  st.textContent = '.__f{position:fixed;z-index:99999;pointer-events:none;width:46px;height:46px;margin:-23px 0 0 -23px;border-radius:50%;border:2px solid rgba(255,255,255,.95);background:rgba(255,255,255,.35);box-shadow:0 0 10px rgba(0,0,0,.3)}';
  document.addEventListener('DOMContentLoaded', () => document.head.appendChild(st));
  window.__finger = (id, x, y) => {
    let d = document.getElementById('__f' + id);
    if (x == null) { if (d) d.remove(); return; }
    if (!d) { d = document.createElement('div'); d.id = '__f' + id; d.className = '__f'; document.body.appendChild(d); }
    d.style.left = x + 'px'; d.style.top = y + 'px';
  };
})();`;

export async function recorder(name, { music = false, audioLen = 150, width = 1280, height = 720, scale = 1.5, store = null, mobile = false } = {}) {
  const dir = name;
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  const browser = await puppeteer.launch({
    executablePath: BROWSER,
    headless: true,
    args: ['--hide-scrollbars', '--mute-audio', `--window-size=${width},${height}`],
    defaultViewport: { width, height, deviceScaleFactor: scale, isMobile: mobile, hasTouch: mobile },
  });
  const page = await browser.newPage();
  if (mobile) {
    await page.setUserAgent('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1');
    await page.evaluateOnNewDocument(FINGER);
  }
  const errors = [];
  page.on('pageerror', (e) => { errors.push(e.message); console.log('PAGE ERROR', e.message); });
  page.on('console', (m) => { if (m.type() === 'error') { errors.push(m.text()); console.log('CONSOLE', m.text().slice(0, 300)); } });
  await page.evaluateOnNewDocument(CLOCK);
  await page.evaluateOnNewDocument(AUDIO(audioLen, music));
  // a fresh save (or the one given), so every take starts the same way
  await page.evaluateOnNewDocument((s) => { try { localStorage.clear(); if (s) localStorage.setItem('wake-up-sheeple', s); } catch (e) {} }, store ? JSON.stringify(store) : null);
  const cdp = await page.createCDPSession();
  await cdp.send('Animation.enable');
  await page.goto(GAME, { waitUntil: 'load' });
  await page.evaluate(() => document.fonts.ready);
  await cdp.send('Animation.setPlaybackRate', { playbackRate: DT / PACE });

  const S = (fn, ...a) => page.evaluate(fn, ...a);
  let frame = 0, recording = true, t0 = Date.now(), perFrame = null;
  const times = [], marks = {};
  const held = new Set();

  const r = {
    page, S, errors,
    get frame() { return frame; },
    vt: () => S(() => window.__now() / 1000),
    // run something before every step (keep a camera or a cone where we want it)
    every(fn) { perFrame = fn; },
    async step({ capture = recording } = {}) {
      if (perFrame) await perFrame();
      await S((ms) => window.__step(ms), DT);
      if (!capture) return;
      const buf = await page.screenshot({ type: 'jpeg', quality: 94, optimizeForSpeed: true });
      writeFileSync(`${dir}/${String(frame).padStart(5, '0')}.jpg`, buf);
      times.push(await r.vt());
      frame++;
      const late = Date.now() - (t0 + frame * PACE);
      if (late < 0) await new Promise((res) => setTimeout(res, -late));
    },
    async hold(seconds, each) {
      const n = Math.round(seconds * FPS);
      for (let i = 0; i < n; i++) { if (each && (await each(i)) === 'stop') break; await r.step(); }
    },
    // game time that passes without being filmed
    async skip(seconds, each) {
      const was = recording; recording = false;
      const n = Math.round(seconds * FPS);
      for (let i = 0; i < n; i++) { if (each && (await each(i)) === 'stop') break; await r.step(); }
      recording = was;
      // let CSS (which runs on real time, slowed) catch up with the virtual clock
      await cdp.send('Animation.setPlaybackRate', { playbackRate: 1 });
      await new Promise((res) => setTimeout(res, 1200));
      await cdp.send('Animation.setPlaybackRate', { playbackRate: DT / PACE });
      t0 = Date.now() - frame * PACE;
    },
    // name this moment: the next frame to be saved
    mark(label) { marks[label] = frame; console.log(`  mark ${label} @ frame ${frame} (${(frame / FPS).toFixed(2)} s)`); },
    async down(k) { if (!held.has(k)) { held.add(k); await page.keyboard.down(k); } },
    async up(k) { if (held.has(k)) { held.delete(k); await page.keyboard.up(k); } },
    async upAll() { for (const k of [...held]) await r.up(k); },
    async press(k) { await page.keyboard.down(k); await r.step(); await page.keyboard.up(k); },
    // touches, with the finger dot drawn where they land
    async touchDown(x, y) { await S((x, y) => window.__finger(0, x, y), x, y); r.__touch = await page.touchscreen.touchStart(x, y); },
    async touchMove(x, y) { await S((x, y) => window.__finger(0, x, y), x, y); await r.__touch.move(x, y); },
    async touchUp() { await S(() => window.__finger(0)); await r.__touch.end(); r.__touch = null; },
    async tapEl(sel) {
      const b = await S((s) => { const r = document.querySelector(s).getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; }, sel);
      await S((x, y) => window.__finger(1, x, y), b.x, b.y);
      await page.touchscreen.tap(b.x, b.y);
      await r.step(); await r.step(); await r.step();
      await S(() => window.__finger(1));
    },
    pos: () => S(() => { const p = window.__wus.G.player; return { x: p.x, y: p.y }; }),
    // walk with the keys toward (x, y), filming, until there or out of time
    async walkTo(x, y, { tol = 10, max = 8, film = true, until = null } = {}) {
      const n = Math.round(max * FPS);
      for (let i = 0; i < n; i++) {
        const p = await r.pos(), dx = x - p.x, dy = y - p.y;
        if (Math.abs(dx) <= tol && Math.abs(dy) <= tol) break;
        if (until && (await until())) break;
        // ease off one axis when it's nearly there, so the path doesn't zigzag
        await (dx > tol ? r.down('d') : r.up('d'));
        await (dx < -tol ? r.down('a') : r.up('a'));
        await (dy > tol ? r.down('s') : r.up('s'));
        await (dy < -tol ? r.down('w') : r.up('w'));
        if (film) await r.step(); else await r.step({ capture: false });
      }
      for (const k of ['w', 'a', 's', 'd']) await r.up(k);
    },
    async finish() {
      await r.upAll();
      // render the sound: the whole virtual timeline, cut to the filmed part
      // the filmed stretches of game time (a skip in the middle of a shot leaves a gap)
      const runs = [];
      for (const t of times) {
        const last = runs[runs.length - 1];
        if (last && t - last[1] < 1.5 * DT / 1000) last[1] = t; else runs.push([t - DT / 1000, t]);
      }
      const first = runs.length ? runs[0][0] : 0;
      const pcm = await S(async (runs, sr) => {
        const ctx = window.__actx;
        if (!ctx) return null;
        const buf = await OfflineAudioContext.prototype.startRendering.call(ctx);
        const L = buf.getChannelData(0), R = buf.getChannelData(1), out = [];
        // each stretch is a whole number of frames, so the sound stays frame-exact
        for (const [from, to] of runs) {
          const a = Math.round(from * sr), b = Math.min(buf.length, Math.round(to * sr));
          for (let i = a; i < b; i++) out.push(L[i] || 0, R[i] || 0);
        }
        const pcm = new Int16Array(out.length);
        for (let i = 0; i < out.length; i++) pcm[i] = Math.max(-32768, Math.min(32767, Math.round(out[i] * 32767)));
        window.__pcm = new Uint8Array(pcm.buffer);
        return window.__pcm.length;
      }, runs, SR);
      let audio = null;
      if (pcm) {
        const parts = [];
        for (let i = 0; i < pcm; i += 1 << 22) {
          const b64 = await S((i, n) => { const u = window.__pcm.subarray(i, i + n); let s = ''; for (let j = 0; j < u.length; j += 0x8000) s += String.fromCharCode(...u.subarray(j, j + 0x8000)); return btoa(s); }, i, 1 << 22);
          parts.push(Buffer.from(b64, 'base64'));
        }
        audio = Buffer.concat(parts);
        writeFileSync(`${dir}/sound.wav`, Buffer.concat([wavHeader(audio.length), audio]));
      }
      writeFileSync(`${dir}/log.json`, JSON.stringify({ frames: frame, fps: FPS, start: first, runs, marks, errors }, null, 1));
      console.log(`${name}: ${frame} frames (${(frame / FPS).toFixed(1)} s)${audio ? `, sound ${(audio.length / 4 / SR).toFixed(1)} s` : ''}${errors.length ? `, ${errors.length} errors` : ''}`);
      await browser.close();
    },
  };
  return r;
}

function wavHeader(bytes) {
  const b = Buffer.alloc(44);
  b.write('RIFF', 0); b.writeUInt32LE(36 + bytes, 4); b.write('WAVE', 8); b.write('fmt ', 12);
  b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(2, 22); b.writeUInt32LE(SR, 24);
  b.writeUInt32LE(SR * 4, 28); b.writeUInt16LE(4, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(bytes, 40);
  return b;
}
