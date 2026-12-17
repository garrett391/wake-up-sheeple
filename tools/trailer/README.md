# Trailer

The scripts that make the Wake Up Sheeple trailer from the game itself. Every
shot is real play: the trailer presses the keys (WASD, Space, Shift, E, B) and
clicks the buttons a player would. It uses the debug API only to set a scene up
off camera, for example to teleport to the chapel or to wake the flock before
the Big Baa.

- **Picture.** Shots are recorded frame by frame on a virtual clock
  (`rec.mjs`). The game sees exactly 1/30 s per frame, however long a
  screenshot takes, so the motion is smooth.
- **Sound.** The game makes all of its sound with Web Audio. While recording,
  its AudioContext is an OfflineAudioContext whose clock is the virtual clock.
  Every bleat, kick and tick is scheduled at the game time it happens, then
  rendered in one go, in sync with the frames.
- **Music.** The bed is the game's own jingle, played by the game's own synth
  (`bed.mjs`). It's the candy version until the glasses go on, then the slow
  truth version to the end, switching on the same frame as the glasses wipe.
  The edit (`edit.mjs`) is counted in the jingle's steps, so every cut lands on
  the music.
- **Words** get the screen to themselves: plain full-screen cards between the
  clips, never over the gameplay (`cards.mjs`). Before the glasses they're
  white with the candy type; after, the game's paper with typewriter text.
- **Desktop and phone.** The `desk` and `phone` shots play the same few
  seconds; the phone take uses real touches on the joystick and Glasses button,
  with a dot where the finger is. Compose sets them side by side in a frame.

Everything is written to `tools/trailer/out/`, which git ignores.

## Needs

- Node 20+, with `npm install` run in this folder (for `puppeteer-core`)
- ffmpeg on the PATH
- Edge (the default) or another Chromium; set `SHEEPLE_BROWSER` to its path
- The game built: `python build.py` at the repo root (writes `test/index.html`)

## Making it

From this folder:

```sh
node shots.mjs meadow shepherd proof barbara studio strings pigs hill desk phone
node bed.mjs        # the music bed
node cards.mjs      # title cards, the device frame and the end card
node compose.mjs    # out/trailer.mp4
```

Each shot takes a minute or two. (`title`, `graze`, `chapel` and `finale` are
recorded by the script too, but the current cut doesn't use them.) `node sheet.mjs <shot>` tiles a shot's frames
into `out/sheet-<shot>.jpg` to check it at a glance.

## Changing it

- **The cut.** `CUTS` in `compose.mjs`: a card or a shot, where it starts (a mark
  plus an offset, or "this mark lands this far in") and how many music steps it
  lasts. Shots log their marks as they record, for example `glassesOn`, `woke`
  and each Big Baa press.
- **The music.** `MUSIC` in `edit.mjs`: the mood and length of each section.
  Change it and re-run `bed.mjs` and `compose.mjs`. Cuts must add up to the
  sections, and compose warns when a section line has no cut on it.
- **Words.** `CARDS`, the device frame and the end card (credits included) are
  in `cards.mjs`.
- **Framing.** `ZOOM` in `shots.mjs` (the game's own view is about 1.42 at this
  size; the trailer comes in to 1.9).
