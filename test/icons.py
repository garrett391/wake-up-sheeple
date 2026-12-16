"""App icons: renders src/icon-app.svg (full-bleed square, artwork inside the safe zone) to icons/.
apple-touch-icon.png  180x180, for Add to Home Screen on iPhone and iPad (iOS rounds the corners itself)
icon-192.png, icon-512.png  for the web app manifest (Android home screen shortcuts)"""
import io
import pathlib
from PIL import Image
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / "icons"; OUT.mkdir(exist_ok=True)
svg = (ROOT / "src/icon-app.svg").read_text()

with sync_playwright() as p:
    b = p.chromium.launch()
    for name, size in (("apple-touch-icon.png", 180), ("icon-192.png", 192), ("icon-512.png", 512)):
        pg = b.new_page(viewport={"width": size, "height": size})
        pg.set_content('<body style="margin:0">' + svg.replace("<svg ", f'<svg width="{size}" height="{size}" ', 1) + "</body>")
        im = Image.open(io.BytesIO(pg.screenshot())).convert("RGB")  # no alpha: iOS fills transparency with black
        im.save(OUT / name, optimize=True)
        print("wrote icons/" + name, im.size)
        pg.close()
    b.close()
