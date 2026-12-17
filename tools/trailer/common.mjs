// Shared settings for the trailer scripts. Everything they write goes in out/.
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
export const ROOT = resolve(here, '../..');
export const OUT = resolve(here, 'out');
// the built game (python build.py writes test/index.html)
export const GAME = pathToFileURL(resolve(ROOT, 'test/index.html')).href + '?debug=1';
export const FONTS = pathToFileURL(resolve(ROOT, 'src/fonts')).href;
// a Chromium browser; Edge on Windows by default
export const BROWSER = process.env.SHEEPLE_BROWSER || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
export const FPS = 30;
export const SR = 48000;

mkdirSync(OUT, { recursive: true });
process.chdir(OUT);
