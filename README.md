# Kristina Desjardins Art

Static site, no build step. Run it with any web server: `python3 -m http.server 4612`

- `index.html`: all text, prices and store links. Buy buttons open the matching product page on her Squarespace store, so prices here must match the store. The two oils are one of a kind: when one sells, change its `.buy` line.
- `app.js`: `OBJ` at the top lists every cut-out object, its size and its starting place on the table.
- `style.css`: colors are at the top. The table blue comes from the bicycle in Whimsical Blooms.
- `tools/make_assets.py`: straightens the painting photos, cuts out the objects and makes their shadows. Needs `tools/lift.swift` compiled (macOS 14 or later).
