// Cuts the trailer together on the jingle's steps (edit.mjs), with captions, the
// game's own sound for each shot and the music bed under all of it.
// Usage: node compose.mjs [out.mp4]
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { FPS } from './common.mjs';
import { steps, sections, LENGTH, DESK, PHONE } from './edit.mjs';

const OUT = process.argv[2] || 'trailer.mp4';
const log = (shot) => JSON.parse(readFileSync(`${shot}/log.json`, 'utf8'));

// The cuts, in order. Each lasts `steps` of the music. A card (cards.mjs) has the
// screen to itself; a clip is the game alone, with nothing over it. Where a clip starts:
//   from: a mark, plus `off` seconds    or    mark/markAt: that mark lands `markAt` s into the cut
//   cont: carry on where the previous cut of this shot stopped
// Each section line in edit.mjs must fall on a cut (checked below).
const CUTS = [
  // candy: a morning at Greener Pastures
  { card: 'greener', steps: 10 },
  { shot: 'meadow', from: 'walk', off: 0.2, steps: 7 },
  { shot: 'shepherd', from: 'in', off: 0.1, steps: 7 },
  { card: 'glasses', steps: 8 },
  { shot: 'meadow', from: 'dialog', off: 0.25, steps: 8 },
  // truth: the glasses go on as the music turns
  { shot: 'meadow', from: 'glassesOn', steps: 11 },
  { card: 'convince', steps: 5 },
  { shot: 'barbara', mark: 'woke', markAt: 3.0, steps: 11 },
  { card: 'investigate', steps: 5 },
  { shot: 'proof', mark: 'doc', markAt: 0.5, steps: 5 },
  { shot: 'studio', from: 'in', off: 0.3, steps: 5 },
  // Chapters 2 and 3
  { card: 'chapters', steps: 6 },
  { shot: 'strings', from: 'in', steps: 6 },
  { shot: 'pigs', from: 'in', steps: 5 },
  { shot: 'hill', from: 'in', steps: 5 },
  // the same play on a desktop and a phone, then the end card
  { devices: true, from: 'in', steps: 12 },
  { end: true, steps: 12 },
];

const inputs = [], vf = [], af = [];
const input = (args) => { inputs.push(...args); return inputs.filter((a) => a === '-i').length - 1; };
const seq = (dir) => input(['-framerate', String(FPS), '-i', `${dir}/%05d.jpg`]);
const still = (file, t) => input(['-loop', '1', '-framerate', String(FPS), '-t', t.toFixed(3), '-i', file]);
const norm = `fps=${FPS},scale=1920:1080,setsar=1,format=yuv420p,settb=AVTB,setpts=PTS-STARTPTS`;

let k = 0;
const lines = new Set(sections.map((s) => s.first));
const stopped = {};
const vl = [], al = [];
const table = [];
for (const [i, c] of CUTS.entries()) {
  lines.delete(k);
  const t0 = steps[k], t1 = steps[k + c.steps];
  if (t1 == null) throw new Error(`the cuts run past the music (cut ${i})`);
  const f0 = Math.round(t0 * FPS), N = Math.round(t1 * FPS) - f0, dur = N / FPS;
  k += c.steps;
  if (c.end || c.card) {
    const img = still(c.end ? 'cards/end.png' : `cards/card-${c.card}.png`, dur);
    vf.push(`[${img}]${norm}${c.end ? `,fade=t=out:st=${(dur - 1.0).toFixed(3)}:d=1.0` : ''}[v${i}]`);
    vl.push(`[v${i}]`);
    // cards are silent: the music carries them
    const q = input(['-f', 'lavfi', '-t', dur.toFixed(4), '-i', 'anullsrc=r=48000:cl=stereo']);
    af.push(`[${q}]atrim=end=${dur.toFixed(4)},asetpts=PTS-STARTPTS[s${i}]`);
    al.push(`[s${i}]`);
    table.push([t0, c.end ? 'end card' : 'card', c.card || '', N]);
    continue;
  }
  if (c.devices) {
    // the desktop and phone takes, each in its window, with the desktop's sound
    const D = log('desk'), P = log('phone'), ad = D.marks[c.from], ap = P.marks[c.from];
    if (ad + N > D.frames || ap + N > P.frames) console.log(`! devices: desk ${ad + N}/${D.frames}, phone ${ap + N}/${P.frames} frames`);
    const d = seq('desk'), ph = seq('phone'), fr = still('cards/frame-devices.png', dur);
    vf.push(`color=c=white:s=1920x1080:r=${FPS}:d=${dur.toFixed(3)},setsar=1,format=yuv420p,settb=AVTB[dv${i}bg]`,
      `[${d}]trim=start_frame=${ad}:end_frame=${ad + N},setpts=PTS-STARTPTS,scale=${DESK.w}:${DESK.h}[dv${i}d]`,
      `[${ph}]trim=start_frame=${ap}:end_frame=${ap + N},setpts=PTS-STARTPTS,scale=${PHONE.w}:${PHONE.h}[dv${i}p]`,
      `[${fr}]fps=${FPS},format=rgba,setpts=PTS-STARTPTS[dv${i}f]`,
      `[dv${i}bg][dv${i}d]overlay=${DESK.x}:${DESK.y}[dv${i}1]`, `[dv${i}1][dv${i}p]overlay=${PHONE.x}:${PHONE.y}[dv${i}2]`,
      `[dv${i}2][dv${i}f]overlay=0:0:shortest=1,${norm}[v${i}]`);
    vl.push(`[v${i}]`);
    const sd = input(['-i', 'desk/sound.wav']);
    af.push(`[${sd}]atrim=start=${(ad / FPS).toFixed(4)}:end=${((ad + N) / FPS).toFixed(4)},asetpts=PTS-STARTPTS,apad=whole_dur=${dur.toFixed(4)}[s${i}]`);
    al.push(`[s${i}]`);
    table.push([t0, 'devices', '', N, ad]);
    continue;
  }
  const L = log(c.shot);
  // the Big Baa's last beat: the highest press mark
  const presses = Object.keys(L.marks).filter((m) => /^press\d+$/.test(m)).sort((x, y) => +x.slice(5) - +y.slice(5));
  if (presses.length) L.marks.lastPress = L.marks[presses[presses.length - 1]];
  const mk = (m) => { if (L.marks[m] == null) throw new Error(`${c.shot} has no mark ${m}`); return L.marks[m]; };
  let a;
  if (c.cont) a = stopped[c.shot];
  else if (c.mark) a = mk(c.mark) - Math.round(c.markAt * FPS);
  else a = mk(c.from) + Math.round((c.off || 0) * FPS);
  if (a < 0 || a + N > L.frames) console.log(`! ${c.shot}: frames ${a}..${a + N} but the shot has ${L.frames}`);
  stopped[c.shot] = a + N;
  const v = seq(c.shot);
  vf.push(`[${v}]trim=start_frame=${a}:end_frame=${a + N},${norm}[b${i}]`);
  vf.push(`[b${i}]null[v${i}]`);
  vl.push(`[v${i}]`);
  // the shot's own sound, over the same frames
  const snd = `${c.shot}/sound.wav`;
  const s = existsSync(snd) ? input(['-i', snd]) : input(['-f', 'lavfi', '-t', String(a / FPS + dur + 1), '-i', 'anullsrc=r=48000:cl=stereo']);
  af.push(`[${s}]atrim=start=${(a / FPS).toFixed(4)}:end=${((a + N) / FPS).toFixed(4)},asetpts=PTS-STARTPTS,afade=t=in:d=0.01,afade=t=out:st=${(dur - 0.02).toFixed(4)}:d=0.02,apad=whole_dur=${dur.toFixed(4)}[s${i}]`);
  al.push(`[s${i}]`);
  table.push([t0, c.shot, '', N, a]);
}
const total = steps[k];
for (const l of lines) console.log(`! no cut on the section line at step ${l}: the music turns mid-shot`);
vf.push(`${vl.join('')}concat=n=${vl.length}:v=1:a=0[v]`);
const bed = input(['-i', 'bed.wav']);
af.push(`${al.join('')}concat=n=${al.length}:v=0:a=1,apad[fx]`,
  `[${bed}]atrim=end=${total.toFixed(4)},volume=15dB,afade=t=out:st=${(total - 1.4).toFixed(3)}:d=1.4[mu]`,
  `[fx]volume=11dB[fx2]`,
  `[mu][fx2]amix=inputs=2:normalize=0:duration=first,loudnorm=I=-14:TP=-1.5:LRA=11,aresample=48000[a]`);

for (const [t, shot, cap, n, a] of table) console.log(`${t.toFixed(2).padStart(6)} s  ${shot.padEnd(9)} ${cap.padEnd(9)} ${(n / FPS).toFixed(2)} s${a != null ? `  from frame ${a}` : ''}`);
console.log(`total ${total.toFixed(2)} s (music ${LENGTH.toFixed(2)} s)`);
const args = ['-y', '-v', 'error', '-stats', ...inputs, '-filter_complex', [...vf, ...af].join(';\n'), '-map', '[v]', '-map', '[a]',
  '-c:v', 'libx264', '-preset', 'slow', '-crf', '18', '-maxrate', '16M', '-bufsize', '32M', '-pix_fmt', 'yuv420p', '-r', String(FPS),
  '-c:a', 'aac', '-b:a', '256k', '-ar', '48000', '-movflags', '+faststart', '-t', total.toFixed(3), OUT];
execFileSync('ffmpeg', args, { stdio: 'inherit' });
console.log('wrote', OUT);
