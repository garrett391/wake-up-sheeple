// Trailer shots, played for real on a virtual clock (see rec.mjs).
// Usage: node shots.mjs <shot> [<shot> ...]    (node shots.mjs all for every one)
import { recorder } from './rec.mjs';

const W = (r, js) => r.S(new Function(`return (${js})`)); // run a line of game code
const choose = (r, i = 0) => W(r, `__wus.choose(${i})`);
const choiceIndex = (r, text) => r.S((t) => __wus.choices().findIndex((c) => c.toLowerCase().includes(t)), text.toLowerCase());

// The game shows about 900 world px across; the trailer comes in closer, so the
// sheep read on a phone screen.
const ZOOM = 1.9;
const zoomIn = (r, z = ZOOM) => W(r, `__wus.setZoom(${z})`);

// start Chapter 1 from the title, as a player would, and get past the opening
async function playCh1(r, { reveal = true } = {}) {
  await r.skip(0.4);
  await r.page.click('#btn-play');
  await zoomIn(r);
  await r.skip(0.6);
  if (reveal) await W(r, `(__wus.skipReveal(), __wus.G.invuln = 999, __wus.wear(true))`);
  await r.skip(0.6);
}
// how far Granny's cone is from pointing at the player (radians past its edge)
const grannyGap = (r) => W(r, `(() => { const w = __wus.G.wolves.find((q) => q.id === 'granny'), p = __wus.G.player; const a = Math.atan2(p.y - w.y, p.x - w.x); const d = Math.abs(((a - w.dir) + Math.PI * 3) % (Math.PI * 2) - Math.PI); return { gap: d - w.half, x: p.x }; })()`);
// keep the player safe from being caught without changing how anything looks
const safe = (r) => r.every(() => W(r, `(__wus.G.invuln = 999)`));

// press B on the Big Baa's beat (the ring closes every 0.6 s)
async function bigBaaBeat(r) {
  return W(r, `(() => { const g = __wus.G.rh; if (!g || g.done) return 'done'; const k = Math.round((g.t - g.start) / g.iv), off = g.t - (g.start + k * g.iv); return k >= 0 && k !== g.hit && off > -0.034 && off <= 0 ? 'press' : ''; })()`);
}

const shots = {
  // the title screen, buttons hidden: the glasses drift over the shepherd
  async title() {
    const r = await recorder('title');
    await r.skip(0.6);
    await W(r, `(document.querySelector('.title-bottom').style.visibility = 'hidden', __wus.G.titleClean = true)`);
    await r.skip(0.6);
    r.mark('in');
    await r.hold(5);
    await r.finish();
  },
  // Candy morning: follow the butterfly east, find the glasses, put them on.
  // marks: walk, glassesOn (the frame Space is pressed), wolf (the reveal lands on the shepherd)
  async meadow() {
    const r = await recorder('meadow');
    await playCh1(r, { reveal: false });
    r.mark('walk');
    for (const [x, y] of [[760, 905], [900, 862], [1040, 832], [1160, 806], [1300, 798]]) await r.walkTo(x, y, { tol: 14, max: 3 });
    // "A pair of glasses, half-buried in the mud."
    r.mark('mud');
    for (let i = 0; i < 90 && (await W(r, '__wus.G.modal')) !== 'dialog'; i++) { await r.down('d'); await r.step(); }
    await r.up('d');
    r.mark('dialog');
    await r.hold(2.2);
    await choose(r);
    await r.skip(0.7);
    // Space goes down with this frame: the wipe starts on it
    r.mark('glassesOn');
    await r.press(' ');
    await r.hold(2.4);
    r.mark('wolf');
    await r.hold(4.5);
    await r.finish();
  },
  // Candy: the kind shepherd waving from the hill (before the glasses)
  async shepherd() {
    const r = await recorder('shepherd');
    await playCh1(r, { reveal: false });
    await W(r, `__wus.tp(560, 640)`);
    await r.skip(1);
    r.mark('in');
    await r.walkTo(700, 640, { max: 1.4 });
    await r.hold(2.2);
    await r.finish();
  },
  // Granny's cone sweeps over: head down, it passes, walk on
  async graze() {
    const r = await recorder('graze');
    await playCh1(r);
    safe(r);
    await W(r, `__wus.tp(500, 935)`);
    // wait, unfilmed, until the cone is swinging our way but still clear of us
    let prev = 9;
    await r.skip(12, async () => { const { gap } = await grannyGap(r); const ok = gap > 0.75 && gap < 1.0 && gap < prev; prev = gap; return ok ? 'stop' : ''; });
    r.mark('in');
    // walk east; head down as the cone arrives; up again once it has passed
    let grazed = false, clearT = 0;
    await r.hold(8, async () => {
      const s = await grannyGap(r), near = s.gap < 0.3;
      if (!grazed && near) { grazed = true; r.mark('graze'); }
      if (grazed && !near) clearT++;
      if (grazed && clearT < 8) { await r.up('d'); await r.down('Shift'); }
      else {
        await r.up('Shift');
        await (s.x < 700 ? r.down('d') : r.up('d'));
        if (grazed && !r.__clear) { r.__clear = true; r.mark('clear'); }
      }
      if (clearT > 45) return 'stop';
    });
    await r.finish();
  },
  // a piece of proof in the grass, only through the glasses
  async proof() {
    const r = await recorder('proof');
    await playCh1(r);
    safe(r);
    await W(r, `__wus.tp(600, 784)`);
    await r.skip(1);
    r.mark('in');
    await r.walkTo(790, 782, { tol: 6, max: 3, until: () => W(r, `!document.getElementById('doc').hidden`) });
    r.mark('doc');
    await r.hold(3.5);
    await r.page.click('#doc-ok');
    await r.hold(0.5);
    await r.finish();
  },
  // Listen to Barbara, show her the label: she wakes up
  async barbara() {
    const r = await recorder('barbara');
    await playCh1(r);
    safe(r);
    await W(r, `(__wus.give('label'), __wus.tp(690, 880))`);
    await r.skip(1.2);
    r.mark('in');
    await r.walkTo(712, 884, { tol: 6, max: 1 });
    await r.press('e');
    await r.hold(1.6);
    const say = async (t, wait) => { const i = await choiceIndex(r, t); if (i < 0) console.log('  no choice', t, await W(r, '__wus.choices()')); else await choose(r, i); await r.hold(wait); };
    await say('wrong', 2.2);
    r.mark('show');
    let opts = await W(r, '__wus.choices()'); console.log('  choices', opts);
    await say('show', 0.8);
    opts = await W(r, '__wus.choices()'); console.log('  choices', opts);
    await say('label', 2.6);
    r.mark('woke');
    for (let i = 0; i < 3 && (await W(r, '__wus.choices().length')); i++) { await choose(r); await r.hold(0.6); }
    await r.hold(2.4);
    await r.finish();
  },
  // Sunday service: heads down while the pastor prays
  async chapel() {
    const r = await recorder('chapel');
    await playCh1(r);
    safe(r);
    await W(r, `__wus.portal('chapel')`);
    await r.skip(3.6); // past the chapel's banner
    await W(r, `(__wus.tp(700, 2040), __wus.setChurch('pray', 0))`);
    await r.skip(0.4);
    r.mark('in');
    await r.down('Shift');
    await r.hold(5);
    await r.up('Shift');
    await r.hold(1);
    await r.finish();
  },
  // the Bleat, ON AIR: freeze, then move on the break
  async studio() {
    const r = await recorder('studio');
    await playCh1(r);
    safe(r);
    await W(r, `(__wus.tp(171, 1012), __wus.portal('studio'))`);
    await r.skip(3.6); // past the studio's banner
    await W(r, `(__wus.setStudio('air', 1), __wus.tp(560, 2700))`);
    await r.skip(0.5);
    r.mark('in');
    await r.hold(3);
    await W(r, `__wus.setStudio('wrap', 0)`);
    await r.hold(2);
    r.mark('break');
    await r.walkTo(760, 2640, { max: 2.5 });
    await r.hold(1);
    await r.finish();
  },
  // wake the flock (off camera), lead them to the gate, Big Baa on the beat, stampede
  async finale() {
    const r = await recorder('finale', { audioLen: 200 });
    await playCh1(r);
    safe(r);
    await W(r, `['label', 'checks', 'prices', 'guestbook'].forEach((k) => __wus.give(k))`);
    for (const [id, proof] of [['barbara', 'label'], ['doug', 'campaign'], ['nana', 'guest'], ['shirley', 'price']]) {
      await W(r, `__wus.talk('${id}')`); await r.skip(0.3);
      await choose(r, await choiceIndex(r, 'wrong')); await r.skip(0.3);
      const pick = await choiceIndex(r, 'show'); if (pick >= 0) { await choose(r, pick); await r.skip(0.3); }
      const i = await choiceIndex(r, proof); if (i >= 0) await choose(r, i);
      await r.skip(0.3);
      for (let k = 0; k < 3 && (await W(r, '__wus.choices().length')); k++) { await choose(r); await r.skip(0.3); }
    }
    console.log('  state', await W(r, '__wus.state()'));
    await r.skip(5);
    await W(r, `__wus.tp(660, 820)`);
    await r.skip(2.5);
    r.mark('walk');
    await r.walkTo(620, 900, { max: 2 });
    await r.hold(1.5, async () => (await W(r, '__wus.G.phase')) === 'bigbaa' ? 'stop' : '');
    r.mark('bigbaa');
    console.log('  phase', await W(r, '__wus.G.phase'));
    let pressed = 0;
    await r.hold(9, async () => {
      const ph = await W(r, '__wus.G.phase');
      if (ph === 'stampede') { if (!r.__st) { r.__st = true; r.mark('stampede'); } return; }
      if ((await bigBaaBeat(r)) === 'press') { pressed++; r.mark('press' + pressed); await r.page.keyboard.press('b'); }
    });
    console.log('  presses', pressed);
    await r.hold(4);
    await r.finish();
  },
  // the same few seconds on a desktop and on a phone, for the side-by-side:
  // walk, glasses off (candy), walk, glasses on (truth)
  async desk() {
    const r = await recorder('desk');
    await playCh1(r);
    safe(r);
    await W(r, `__wus.tp(560, 700)`);
    await r.skip(1.2);
    r.mark('in');
    await r.hold(0.3);
    await r.down('d'); await r.hold(1.2); await r.up('d');
    await r.press(' ');
    await r.hold(0.5);
    await r.down('d'); await r.down('s'); await r.hold(1.1); await r.up('d'); await r.up('s');
    await r.press(' ');
    await r.hold(1.6);
    await r.finish();
  },
  async phone() {
    const r = await recorder('phone', { mobile: true, width: 390, height: 844, scale: 2 });
    await r.skip(0.4);
    await r.tapEl('#btn-play');
    await zoomIn(r, 1.1);
    await r.skip(0.6);
    await W(r, `(__wus.skipReveal(), __wus.G.invuln = 999, __wus.wear(true))`);
    safe(r);
    await W(r, `__wus.tp(560, 700)`);
    await r.skip(1.2);
    r.mark('in');
    // the joystick: thumb down on the left, slide right
    const jx = 90, jy = 690;
    await r.touchDown(jx, jy); await r.step();
    for (let i = 1; i <= 6; i++) { await r.touchMove(jx + i * 9, jy); await r.step(); }
    await r.hold(1.0);
    await r.touchUp();
    await r.tapEl('#t-specs');
    await r.hold(0.4);
    await r.touchDown(jx, jy); await r.step();
    for (let i = 1; i <= 6; i++) { await r.touchMove(jx + i * 7, jy + i * 7); await r.step(); }
    await r.hold(0.9);
    await r.touchUp();
    await r.tapEl('#t-specs');
    await r.hold(1.6);
    await r.finish();
  },
  // Chapter 2: the wolves are back, and through the glasses they have strings
  async strings() {
    const r = await recorder('strings', { store: { ch2: true, best: 600 } });
    await r.skip(0.4);
    await W(r, `(__wus.ch2(), __wus.setZoom(${ZOOM}), __wus.skipReveal(), __wus.G.invuln = 999, __wus.wear(true))`);
    safe(r);
    const w = await W(r, `__wus.wolf('wolfgang')`); console.log('  wolfgang', w);
    await W(r, `__wus.tp(${w.x - 200}, ${w.y + 190})`);
    await r.skip(1);
    r.mark('in');
    await r.walkTo(w.x + 60, w.y + 150, { max: 3 });
    await r.hold(1.2);
    await r.walkTo(w.x + 240, w.y + 170, { max: 2 });
    await r.finish();
  },
  // Chapter 2: the pigs' boardroom
  async pigs() {
    const r = await recorder('pigs', { store: { ch2: true, best: 600 } });
    await r.skip(0.4);
    await W(r, `(__wus.ch2(), __wus.setZoom(${ZOOM}), __wus.skipReveal(), __wus.G.invuln = 999, __wus.wear(true), __wus.tp(2160, 2540))`);
    safe(r);
    await r.skip(3);
    r.mark('in');
    await r.walkTo(2300, 2540, { max: 1.5 });
    await r.hold(3.5);
    await r.finish();
  },
  // Chapter 3: up the hill at night, to the Big House
  async hill() {
    const r = await recorder('hill', { store: { ch2: true, best: 600, best2: 600 } });
    await r.skip(0.4);
    await W(r, `(__wus.ch3(), __wus.setZoom(${ZOOM}), __wus.skipReveal(), __wus.G.invuln = 999, __wus.wear(true), __wus.portal('hillRoad'))`);
    safe(r);
    await r.skip(1);
    await W(r, `__wus.tp(640, 3640)`);
    await r.skip(3);
    r.mark('in');
    await r.walkTo(660, 3420, { max: 3 });
    await r.hold(2.5);
    await r.finish();
  },
};

const want = process.argv.slice(2);
for (const name of want[0] === 'all' ? Object.keys(shots) : want) {
  if (!shots[name]) { console.log('no shot', name, '- shots:', Object.keys(shots).join(' ')); continue; }
  console.log('shot', name);
  await shots[name]();
}
