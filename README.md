# Kristina Desjardins Art

Static site, no build step. Run it with any web server: `python3 -m http.server 4612`

- `index.html`: all text, prices and store links. Buy buttons open the matching product page on her Squarespace store, so prices here must match the store. The two oils are one of a kind: when one sells, change its `.buy` line.
- `app.js`: the table. `OBJ` at the top lists every cut-out object, its size, starting place and weight. Physics, the draggable sun and petals are here. Without WebGL the objects still show and move.
- `paintings.js`: what each painting does when clicked, dragged or started with its button: bicycle wheel, lamp over the sunflowers, water and waves. Moving the mouse over a painting never bends it, on purpose. Left alone, each shows the painting as she painted it.
- `style.css`: colors are at the top. The table blue comes from the bicycle in Whimsical Blooms.
- `tools/make_assets.py`: straightens the painting photos, cuts out the objects. Needs `tools/lift.swift` compiled (macOS 14 or later).
- `tools/make_maps.py`: run after it. Makes the surface, depth, wheel and petal images. Shapes are traced by hand per painting.

Visitors who ask their device for reduced motion get a still page that they can still rearrange.
