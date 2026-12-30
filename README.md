# Kristina Desjardins Art

Live at https://conorhews-rgb.github.io/kristina-desjardins-art/. Pushing to `main` updates it in about a minute.

Static site, no build step. Run it with any web server: `python3 -m http.server 4612`

- `index.html`: all text, prices and store links. Buy buttons open the matching product page on her Squarespace store, so prices here must match the store. The two oils are one of a kind: when one sells, change its `.buy` line.
- `app.js`: the table. `OBJ` at the top lists every cut-out object, its size, starting place and weight. Physics, the draggable sun and petals are here. Without WebGL the objects still show and move.
- `paintings.js`: what you can do with each painting: spin the bicycle wheel, find small details in the still life (the list is `LOOK`), put the seaside print together as a puzzle. House rule: nothing bends, tints or lights a painting.
- `wall.js`: the room at true scale, one unit per inch. Sizes are in `ART` at the top; frames and wall colors are just below. The frames are only a preview.
- `style.css`: colors are at the top. The table blue comes from the bicycle in Whimsical Blooms.
- `tools/make_assets.py`: straightens the painting photos, cuts out the objects. Needs `tools/lift.swift` compiled (macOS 14 or later).
- `tools/make_maps.py`: run after it. Makes the surface, depth, wheel and petal images. Shapes are traced by hand per painting.

Visitors who ask their device for reduced motion get a still page that they can still rearrange.
