#!/usr/bin/env python3
"""Build Wake Up Sheeple from src/.

Concatenates src/js/*.js (in filename order) into one IIFE, inlines it into src/page.html, and writes:
  index.html              the GitHub Pages copy (full HTML document). Commit this.
  wake-up-sheeple.html    the bare page body, as published to the claude.ai artifact (git-ignored)
  test/index.html         a local copy the Playwright tests load (git-ignored)
"""
import base64
import pathlib
import re
import urllib.parse

root = pathlib.Path(__file__).resolve().parent
page = (root / "src/page.html").read_text()
parts = sorted((root / "src/js").glob("*.js"))
js = "(() => {\n'use strict';\n" + "\n".join(p.read_text() for p in parts) + "\n})();"
assert "</script" not in js, "script text must not close the tag"
# a repeated name in the sound table silently replaces the earlier sound
sfx_at = js.index("const SFX = {")
sfx_names = re.findall(r"^ {4}(\w+)\(", js[sfx_at:js.index("return {", sfx_at)], re.M)
dup = sorted({n for n in sfx_names if sfx_names.count(n) > 1})
assert not dup, f"sound names used twice in SFX: {dup}"
out = page.replace("/*GAME_JS*/", js)
assert '<div id="app"' in out, "page.html must contain the #app element"

# fonts: embedded (Latin subset, licenses in src/fonts), so the page needs nothing from the network.
# The Google Fonts copy stays as a second source in case a host's policy refuses data: fonts.
FONTS = [  # family, file, weight range, Google Fonts URL
    ("Baloo 2", "Baloo2.woff2", "500 800", "https://fonts.gstatic.com/s/baloo2/v23/wXKrE3kTposypRyd51jcAA.woff2"),
    ("Special Elite", "SpecialElite.woff2", "400", "https://fonts.gstatic.com/s/specialelite/v20/XLYgIZbkc4JPUL5CVArUVL0ntnAOSA.woff2"),
    ("Titan One", "TitanOne.woff2", "400", "https://fonts.gstatic.com/s/titanone/v17/mFTzWbsGxbbS_J5cQcjClDgm.woff2"),
]
faces = "".join(
    "@font-face{font-family:'%s';font-style:normal;font-weight:%s;font-display:swap;"
    "src:url(data:font/woff2;base64,%s) format('woff2'),url(%s) format('woff2')}\n"
    % (fam, wt, base64.b64encode((root / "src/fonts" / f).read_bytes()).decode(), url)
    for fam, f, wt, url in FONTS
)
assert "<!--FONTS-->" in out, "page.html must keep the <!--FONTS--> marker"
out = out.replace("<!--FONTS-->", "<style>\n" + faces + "</style>", 1)

# artifact source: the artifact host wraps it in its own document skeleton
(root / "wake-up-sheeple.html").write_text(out)

# GitHub Pages: a complete document, head and body split at the #app element
SITE = "https://garrett391.github.io/wake-up-sheeple/"
PAGES_HEAD = (
    '<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n'
    '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">\n'
    '<meta name="description" content="Wake Up Sheeple. Put on the glasses, dodge the wolf shepherds, '
    'and wake the flock. Then find out who pulls the strings.">\n'
    '<meta name="theme-color" content="#FF5FA2">\n'
    '<link rel="icon" type="image/svg+xml" href="data:image/svg+xml,%s">\n'
    '<link rel="apple-touch-icon" href="icons/apple-touch-icon.png">\n'
    '<link rel="manifest" href="manifest.webmanifest">\n'
    '<meta property="og:type" content="website">\n'
    '<meta property="og:title" content="Wake Up Sheeple">\n'
    '<meta property="og:description" content="Put on the glasses, dodge the wolf shepherds, and wake the flock. '
    'A stealth comedy in three short chapters. Free, in the browser.">\n'
    '<meta property="og:url" content="%s">\n'
    '<meta property="og:image" content="%spress/og.jpg">\n'
    '<meta property="og:image:width" content="1200">\n<meta property="og:image:height" content="630">\n'
    '<meta property="og:image:alt" content="Wake Up Sheeple: a candy-colored sheep ranch, seen through dark glasses that reveal a wolf.">\n'
    '<meta name="twitter:card" content="summary_large_image">\n'
    "<style>:root{padding-top:env(safe-area-inset-top);padding-bottom:env(safe-area-inset-bottom)}"
    "[hidden]{display:none!important}</style>\n"
) % (urllib.parse.quote(" ".join((root / "src/icon.svg").read_text().split())), SITE, SITE)
i = out.index('<div id="app"')
pages = PAGES_HEAD + out[:i].rstrip() + "\n\n</head>\n<body>\n" + out[i:].rstrip() + "\n\n</body>\n</html>\n"
(root / "index.html").write_text(pages)

# test copy, wrapped like the artifact skeleton
skeleton = (
    '<!doctype html><html><head><meta charset="utf-8">'
    '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">'
    "<style>:root{color-scheme:light;padding-top:env(safe-area-inset-top);padding-bottom:env(safe-area-inset-bottom)}"
    "body{margin:0;font:14px system-ui}img{max-width:100%}[hidden]{display:none!important}</style>"
    "</head><body>" + out + "</body></html>"
)
(root / "test/index.html").write_text(skeleton)

# screenshot folders the tests write into (git-ignored)
for d in ("shots", "shots/ch2", "shots/church", "shots/audio"):
    (root / d).mkdir(parents=True, exist_ok=True)

print(f"built {len(out):,} bytes from {len(parts)} scripts")
