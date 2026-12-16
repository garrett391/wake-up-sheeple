"""Press images: regenerates press/ from the built game (run python3 build.py first).
og.jpg      1200x630 link preview (title art, no buttons or hint)
cover.png   1260x1000 cover (itch.io's 630x500 ratio)
shot-*.jpg  1920x1080 screenshots across the three chapters
Pass names to redo only some: og cover ch1 ch2 ch3."""
import io
import pathlib
import sys
from PIL import Image
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
URL = (ROOT / "test/index.html").as_uri() + "?debug=1"
OUT = ROOT / "press"; OUT.mkdir(exist_ok=True)
only = sys.argv[1:]
errs = []
CLEAN_TITLE = "document.querySelector('.title-bottom').style.visibility = 'hidden'; __wus.G.titleClean = true"

def page(b, w=1280, h=720, s=1.5):
    pg = b.new_page(viewport={"width": w, "height": h}, device_scale_factor=s)
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.goto(URL); pg.wait_for_timeout(900)
    return pg

def save(pg, name):
    im = Image.open(io.BytesIO(pg.screenshot())).convert("RGB")
    if name.endswith(".jpg"): im.save(OUT / name, quality=88, optimize=True)
    else: im.save(OUT / name, optimize=True)
    print("wrote press/" + name, im.size)

def want(k): return not only or k in only

with sync_playwright() as p:
    b = p.chromium.launch()
    if want("og"):
        pg = page(b, 1200, 630, 1); pg.evaluate(CLEAN_TITLE); pg.wait_for_timeout(300); save(pg, "og.jpg"); pg.close()
    if want("cover"):
        pg = page(b, 630, 500, 2); pg.evaluate(CLEAN_TITLE); pg.wait_for_timeout(300); save(pg, "cover.png"); pg.close()
    if want("ch1"):
        pg = page(b)
        pg.click("#btn-play"); pg.wait_for_timeout(3500); save(pg, "shot-1-meadow.jpg")
        pg.evaluate("__wus.skipReveal(); __wus.G.invuln = 99; __wus.wear(true); __wus.tp(700, 886)"); pg.wait_for_timeout(1200)
        save(pg, "shot-2-glasses-on.jpg")
        pg.evaluate("__wus.talk('barbara')"); pg.wait_for_timeout(2500); save(pg, "shot-3-dialog.jpg")
        pg.evaluate("__wus.choose(__wus.choices().length - 1)"); pg.wait_for_timeout(400)
        pg.evaluate("__wus.portal('chapel')"); pg.wait_for_timeout(4500)
        pg.evaluate("__wus.tp(700, 2040); __wus.setChurch('pray', 0)"); pg.wait_for_timeout(1500)
        save(pg, "shot-4-chapel.jpg")
        pg.evaluate("__wus.portal('chapelOut')"); pg.wait_for_timeout(500)
        pg.evaluate("__wus.tp(171, 1012); __wus.portal('studio')"); pg.wait_for_timeout(4500)
        pg.evaluate("__wus.setStudio('air', 1); __wus.tp(700, 2690)"); pg.wait_for_timeout(1200)
        save(pg, "shot-5-the-bleat.jpg"); pg.close()
    if want("ch2"):
        pg = page(b)
        pg.evaluate("__wus.ch2()"); pg.wait_for_timeout(600)
        pg.evaluate("__wus.skipReveal(); __wus.G.invuln = 99; __wus.wear(true); __wus.tp(2160, 2540)"); pg.wait_for_timeout(4500)
        save(pg, "shot-6-ch2-boardroom.jpg"); pg.close()
    if want("ch3"):
        pg = page(b)
        pg.evaluate("__wus.ch3()"); pg.wait_for_timeout(600)
        pg.evaluate("__wus.skipReveal(); __wus.G.invuln = 99; __wus.wear(true); __wus.portal('hillRoad')"); pg.wait_for_timeout(900)
        pg.evaluate("__wus.tp(640, 3420)"); pg.wait_for_timeout(4500); save(pg, "shot-7-ch3-big-house.jpg")
        pg.evaluate("__wus.march(); __wus.tp(2350, 3380)"); pg.wait_for_timeout(4500)
        pg.evaluate("__wus.wear(true)"); pg.wait_for_timeout(800); save(pg, "shot-8-ch3-farmer.jpg"); pg.close()
    b.close()

print("errors:", errs)
sys.exit(1 if errs else 0)
