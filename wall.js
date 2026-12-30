// See them on a wall. One unit is one inch, and 0,0 is the middle of the tabletop, so sizes here are real sizes.
{
  const ART = {
    bike: { name: 'Whimsical Blooms', size: 24, img: 'bike-s', ar: 1 },
    sun: { name: 'Vibrant Sunflower and Apple', size: 16, img: 'sun-s', ar: 1200 / 1217 },
    sea: { name: 'Sea Side Finds', size: 16, img: 'sea-s', ar: 1200 / 1141, mat: true },
  };
  const FRAMES = { 'No frame': null, Oak: ['#b98a58', '#d8b083', '#94693c'], Black: ['#1d2322', '#3b4442', '#0c100f'], White: ['#f6f4ee', '#ffffff', '#d5d1c5'] };
  const WALLS = { Cream: '#f3ead3', White: '#fafafa', 'Urchin green': '#c8d2ab', 'Peony pink': '#ecc4cc', 'Mussel blue': '#56759a', 'Deep green': '#21403b' };
  const svg = $('#room'), st = { frame: 'Oak', wall: 'Cream', own: null, k: 1 }, on = ['bike'], pos = {}, sway = {}; let view = [0, 0, 1, 1], drag = null, raf = 0, last = 0;

  // Always show at least the whole table, on any shape of screen.
  function fitView() { const r = svg.getBoundingClientRect(), a = (r.width || 1440) / (r.height || 700); let H = 68, W = H * a; if (W < 80) { W = 80; H = W / a; } view = [-W / 2, -H * .7, W, H]; svg.setAttribute('viewBox', view.join(' ')); }
  const thing = (id, x, w, y = 0) => { const h = w / OBJ[id].ar; return `<ellipse cx="${x + w * .06}" cy="${y - .1}" rx="${w * .46}" ry="${w * .045}" fill="#14211f" opacity=".32" filter="url(#soft)"/><image href="img/${id}.webp" x="${x - w / 2}" y="${y - h + w * .02}" width="${w}" height="${h}"/>`; };
  const tableArt = () => `<rect x="-36" y="-1.2" width="72" height="2.6" fill="#8fc0e4"/><rect x="-36" y="1.4" width="72" height=".5" fill="#4f8dbb"/><rect x="-33.5" y="1.9" width="67" height="5" fill="#5f9ccb"/><path d="M-33.5 1.9H33.5V2.9H-33.5Z" fill="#14211f" opacity=".16"/>
    <path d="M-33.5 6.9h4.4l-.9 60h-2.6ZM33.5 6.9h-4.4l.9 60h2.6Z" fill="#5f9ccb"/>` + thing('basket', -25.5, 13.5, -.7) + thing('apple', 23, 3.4, -.5) + thing('urchin', 27.6, 4, -.3);
  function picture(id) {
    const a = ART[id], s = a.size, h = a.mat ? s : s / a.ar, f = FRAMES[st.frame], b = f ? 1.1 : 0, x = -s / 2, y = -h / 2, o = s / 2 + b, q = h / 2 + b;
    const iw = a.mat ? s * .75 : s, ih = iw / a.ar;
    return `<g class="hung" data-id="${id}" tabindex="0" role="img" aria-label="${a.name}, ${a.size} by ${a.size} inches. Use the arrow keys to move it."><g class="in">
      <rect x="${-o + .7}" y="${-q + 1.3}" width="${o * 2}" height="${q * 2}" fill="#14211f" opacity=".38" filter="url(#soft)"/>
      ${f ? `<rect x="${-o}" y="${-q}" width="${o * 2}" height="${q * 2}" fill="${f[0]}"/><path d="M${-o} ${-q}H${o}L${o - b} ${-q + b}H${-o + b}V${q - b}L${-o} ${q}Z" fill="${f[1]}"/><path d="M${-o} ${q}H${o}L${o - b} ${q - b}H${-o + b}Z" fill="${f[2]}"/>` : ''}
      ${a.mat ? `<rect x="${x}" y="${y}" width="${s}" height="${h}" fill="#f3f0e4"/><rect x="${-iw / 2 - .12}" y="${-ih / 2 - .12}" width="${iw + .24}" height="${ih + .24}" fill="#fff" stroke="#14211f" stroke-opacity=".18" stroke-width=".06"/>` : ''}
      <image href="img/${a.img}.webp" x="${-iw / 2}" y="${-ih / 2}" width="${iw}" height="${ih}"/>${!f && !a.mat ? `<path d="M${x} ${h / 2 - .12}H${-x}V${h / 2}H${x}Z" fill="#000" opacity=".3"/>` : ''}
      <rect class="ring" x="${-o - .5}" y="${-q - .5}" width="${o * 2 + 1}" height="${q * 2 + 1}" fill="none" stroke="none" stroke-width=".35"/></g></g>`;
  }
  const place = id => { const g = svg.querySelector(`[data-id=${id}]`); if (!g) return; const half = ART[id].size / 2; g.setAttribute('transform', `translate(${pos[id][0]} ${pos[id][1]}) scale(${st.k})`); g.firstElementChild.setAttribute('transform', `rotate(${(sway[id]?.a || 0).toFixed(2)} 0 ${-half - 3})`); };
  function draw() {
    const [x, y, w, h] = view;
    svg.innerHTML = `<defs><filter id="soft" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation=".75"/></filter><radialGradient id="glow" cx=".5" cy=".3" r=".8"><stop stop-color="#fff" stop-opacity=".3"/><stop offset="1" stop-color="#5a4a2a" stop-opacity=".07"/></radialGradient></defs>` +
      (st.own ? `<image href="${st.own}" x="${x}" y="${y}" width="${w}" height="${h}" preserveAspectRatio="xMidYMid slice"/>` : `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${WALLS[st.wall]}"/><rect x="${x}" y="${y}" width="${w}" height="${h}" fill="url(#glow)"/>${tableArt()}`) + on.map(picture).join('');
    on.forEach(place);
  }
  // Space whatever is hanging evenly, middles level, clear of the table.
  function lineUp() { const gap = 5, W = on.reduce((s, i) => s + ART[i].size + 2, 0) + gap * (on.length - 1); let x = -W / 2; for (const i of on) { const s = ART[i].size + 2; pos[i] = [x + s / 2, st.own ? view[1] + view[3] * .4 : -31]; x += s + gap; } draw(); }
  const move = (id, x, y) => { const e = ART[id].size / 2 * st.k + 1; pos[id] = [clamp(x, view[0] + e, view[0] + view[2] - e), clamp(y, view[1] + e, view[1] + view[3] - e)]; place(id); };

  // A picture swings a little on its nail when you move it, then settles.
  function settle(t) { const dt = clamp((t - last) / 1000, 0, .04); last = t; let busy = false; for (const id of on) { const s = sway[id]; if (!s) continue; s.v += (-90 * s.a - 5 * s.v) * dt; s.a = clamp(s.a + s.v * dt, -7, 7); if (Math.abs(s.a) + Math.abs(s.v) > .04 || drag?.id === id) busy = true; else s.a = s.v = 0; place(id); } raf = busy ? requestAnimationFrame(settle) : 0; }
  const nudge = (id, v) => { if (calm.matches) return; const s = sway[id] ??= { a: 0, v: 0 }; s.v = clamp(s.v + v, -60, 60); if (!raf) { last = performance.now(); raf = requestAnimationFrame(settle); } };

  const inch = () => view[2] / svg.getBoundingClientRect().width;
  svg.addEventListener('pointerdown', e => { const g = e.target.closest('.hung'); if (!g || e.button) return; const id = g.dataset.id; drag = { id, x: e.clientX, y: e.clientY, px: pos[id][0], py: pos[id][1], lx: e.clientX }; svg.setPointerCapture(e.pointerId); on.splice(on.indexOf(id), 1); on.push(id); svg.append(g); });
  svg.addEventListener('pointermove', e => { if (!drag) return; const k = inch(); move(drag.id, drag.px + (e.clientX - drag.x) * k, drag.py + (e.clientY - drag.y) * k); nudge(drag.id, (e.clientX - drag.lx) * k * -5); drag.lx = e.clientX; });
  for (const k of ['pointerup', 'pointercancel']) svg.addEventListener(k, () => { drag = null; });
  svg.addEventListener('keydown', e => { const id = e.target.dataset?.id, d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (id && d) { e.preventDefault(); move(id, pos[id][0] + d[0], pos[id][1] + d[1]); } });

  const btn = (box, text, fn, cls = 'play') => { const b = document.createElement('button'); b.type = 'button'; b.className = cls; b.textContent = text; b.onclick = fn; box.append(b); return b; };
  const press = (list, on) => list.forEach(b => b.setAttribute('aria-pressed', b === on));
  const order = Object.keys(ART), hang = order.map(id => btn($('#hang'), ART[id].name, () => { on.includes(id) ? on.splice(on.indexOf(id), 1) : on.push(id); show(); }));
  const show = () => { on.sort((a, b) => order.indexOf(a) - order.indexOf(b)); hang.forEach((b, n) => b.setAttribute('aria-pressed', on.includes(order[n]))); lineUp(); };
  const frames = Object.keys(FRAMES).map(n => btn($('#frames'), n, e => { st.frame = n; press(frames, e.currentTarget); draw(); })); press(frames, frames[1]);
  const walls = Object.keys(WALLS).map(n => { const b = btn($('#walls'), '', e => { st.wall = n; press(walls, e.currentTarget); draw(); }, ''); b.style.setProperty('--c', WALLS[n]); b.title = n; b.setAttribute('aria-label', n); return b; }); press(walls, walls[0]);
  const own = url => { if (st.own) URL.revokeObjectURL(st.own); st.own = url; $('#drawn').hidden = $('#sizer').hidden = !url; $('#walls').closest('fieldset').hidden = !!url; st.k = 1; $('#size').value = 100; lineUp(); };
  $('#photo').onchange = e => { const f = e.target.files[0]; if (f) own(URL.createObjectURL(f)); e.target.value = ''; };
  $('#drawn').onclick = () => own(null); $('#size').oninput = e => { st.k = e.target.value / 100; on.forEach(i => move(i, ...pos[i])); };

  // "See it hanging up" beside each painting brings you here with just that one on the wall.
  for (const b of document.querySelectorAll('[data-hang]')) b.onclick = () => { const id = b.dataset.hang; on.splice(0, 9, id); if (st.own) own(null); show(); $('#wall').scrollIntoView(); setTimeout(() => nudge(id, 34), calm.matches ? 0 : 700); };
  new ResizeObserver(() => { fitView(); order.forEach(i => pos[i] && on.includes(i) && move(i, ...pos[i])); draw(); }).observe(svg);
  fitView(); show();
}
