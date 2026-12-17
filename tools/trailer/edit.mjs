// The edit, in the music's own steps (eighth notes of the game's jingle).
// bed.mjs renders the jingle with these moods; compose.mjs cuts the shots to them.
// The jingle changes tempo with its mood, as it does in the game.
export const BPM = { candy: 132, truth: 84, real: 100, quiet: 100 };
export const stepLen = (mode) => 60 / BPM[mode] / 2;

// [mood, steps, what plays over it]
export const MUSIC = [
  ['candy', 40, 'card, the meadow, the shepherd, card, the glasses in the mud'],
  // once the glasses are on the music stays dark, to the end
  ['truth', 88, 'the glasses go on; convince, investigate, three chapters; desktop and phone; the end card'],
];

// start time of each section, and of every step, from the first note
export const sections = [];
export const steps = []; // steps[i] = time of step i
{
  let t = 0;
  for (const [mode, n, what] of MUSIC) {
    sections.push({ mode, n, what, at: t, step: stepLen(mode), first: steps.length });
    for (let i = 0; i < n; i++) { steps.push(t); t += stepLen(mode); }
  }
  sections.end = t;
  steps.push(t);
}
export const LENGTH = sections.end;

// the desktop-and-phone frame: where each take's window sits (cards.mjs draws it)
export const DESK = { x: 110, y: 251, w: 1240, h: 698, r: 16 }, PHONE = { x: 1450, y: 170, w: 360, h: 779, r: 44 };
