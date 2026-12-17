# Wake Up Sheeple

*The grass isn't greener. It's painted.*

A satirical stealth-persuasion game for the browser. You're a sheep who finds a pair of glasses in the mud. Through them, the kindly shepherds are wolves. Find proof, wake the flock, and stampede the fence.

**Play it:** https://garrett391.github.io/wake-up-sheeple/

**Trailer** (Chroma Awards submission video, Game Division): https://youtu.be/4ofQctqmWEk

Three chapters of about 10 minutes each, on desktop or phone. Each chapter has its own ending, plus a bad one if nobody believes you (and a way to keep going if that happens).

- **Chapter 1: Greener Pastures.** Sneak around the ranch, Sunny Acres, the North and South Pasture, the chapel, and the Bleat, Bellwether's TV studio, where the cameras catch anything that moves while ON AIR. Find the proof each sheep cares about, wake 4 of them, and lead the stampede with a Big Baa. Watch out for Granny's free sugar licks: kick them over before your friends eat one and fall back asleep.
- **Chapter 2: Hogwash.** It unlocks once you beat Chapter 1; pick it from Chapters on the title screen. The wolves are back as "reformed" Farm Security, and through the glasses they have strings. The strings lead to the Farmhouse, where the pigs live. Your friends need two pieces of proof each, and the crows report you to the Bureau.
- **Chapter 3: The Farmer.** It unlocks once you beat Chapter 2. The pigs answer to the Farmer in the Big House up the hill, and nobody has ever seen him. Your friends won't take proof this time: lead each one up the hill, past the hounds, scarecrows and searchlight, to see through a window of the Big House with their own eyes. Then meet the Farmer, and decide what to do with his hat.

## Controls

| Action | Keyboard | Touch |
| --- | --- | --- |
| Move | WASD or arrow keys | Drag on the left side |
| Glasses on or off | Space | Glasses |
| Graze, bow or freeze (head down) | Hold Shift | Hold Graze |
| Talk, or kick over a sugar lick | E | Talk (Kick) |
| Baa | B | Baa |
| Show or hide the objective | O | Tap the objective |
| Pause / sound | Esc / M | Pause / sound buttons |

Pause has Restart chapter and Main menu.

## Build and test

The game is plain HTML, CSS and JavaScript: canvas graphics and Web Audio sound, with no libraries, images or audio files. The three fonts (Baloo 2, Titan One, Special Elite) are embedded in the page, so the built file runs offline; their licenses are in `src/fonts/`.

```sh
python3 build.py          # src/ -> index.html (GitHub Pages) + local test copies
```

Edit files in `src/`, then rebuild. `index.html` is generated, so don't edit it by hand.

The play-tests drive the game in headless Chromium with Playwright:

```sh
pip install playwright && playwright install chromium
python3 build.py
python3 test/smoke.py     # Chapter 1 start to finish, desktop and phone
python3 test/ch2.py       # Chapter 2 start to finish
python3 test/ch3.py all   # Chapter 3 start to finish, both endings, desktop and phone
```

Screenshots land in `shots/`, which is not committed.

URL options: `?chapter=2` (or `?chapter=3`) unlocks that chapter without beating the ones before it; `?debug` adds a `window.__wus` test API.

## Layout

```
index.html        built game, served by GitHub Pages
build.py          builds index.html from src/
src/page.html     markup, styles and HUD; the scripts are inlined at /*GAME_JS*/
src/js/*.js       the game, concatenated in filename order
src/fonts/        embedded fonts (Latin subset) and their licenses
src/icon.svg      favicon
src/icon-app.svg  home-screen icon, rendered to icons/ by test/icons.py
manifest.webmanifest  name and icons for home-screen shortcuts
press/            share image, cover and screenshots
test/             Playwright play-tests and audio checks
CLAUDE.md         working notes for continuing development with Claude
```

## Press kit

`press/` has a 1200×630 share image (`og.jpg`, used for link previews), a 1260×1000 cover (`cover.png`, the 630×500 ratio itch.io asks for) and eight 1920×1080 screenshots across the three chapters. `press/SUBMISSION.md` has a store-page description, controls and a submission checklist. `python3 test/press.py` regenerates the images.
