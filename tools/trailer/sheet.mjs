// A contact sheet of a shot, to check it at a glance: out/sheet-<shot>.jpg
// Usage: node sheet.mjs <shot> [every=15 frames] [cols=5]
import { execFileSync } from 'node:child_process';
import { readdirSync } from 'node:fs';
import './common.mjs';
const [shot, every = 15, cols = 5] = process.argv.slice(2);
const n = readdirSync(shot).filter((f) => f.endsWith('.jpg')).length;
const rows = Math.ceil(n / every / cols);
execFileSync('ffmpeg', ['-v', 'error', '-y', '-framerate', '30', '-i', `${shot}/%05d.jpg`, '-vf',
  `select='not(mod(n\\,${every}))',scale=384:-1,tile=${cols}x${rows}`,
  '-frames:v', '1', `sheet-${shot}.jpg`], { stdio: 'inherit' });
console.log(`sheet-${shot}.jpg: ${n} frames, every ${every}`);
