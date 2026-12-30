// Every object cut out of a painting.
// w: width in px on a 1440 x 900 screen. at / phone: starting place, [across, back to front], 0 to 1.
// ar, box, sh come from tools/make_assets.py: shape, where it sits in its painting (%), shadow size and offset.
const OBJ = {
  basket: { name: 'Basket of flowers', pic: 'bike', w: 430, at: [0.785, 0.3], phone: [0.7, 0.26], ar: 0.86, box: [4.59, 20.23, 48.68, 56.82], sh: [178.33, -10.0, -16.78] },
  rose: { name: 'Rose', pic: 'sea', w: 215, at: [0.555, 0.5], phone: [0.27, 0.2], ar: 0.78, box: [46.63, 5.83, 29.29, 39.43], sh: [183.75, -10.0, -15.79] },
  mussel: { name: 'Mussel shell', pic: 'sea', w: 150, at: [0.905, 0.62], phone: [0.88, 0.6], ar: 0.68, box: [44.62, 45.14, 17.55, 27.14], sh: [193.33, -10.0, -14.29] },
  snail: { name: 'Snail shell', pic: 'sea', w: 88, at: [0.505, 0.9], phone: [0.46, 0.4], ar: 1.36, box: [56.63, 72.91, 10.98, 8.46], sh: [156.67, -10.0, -22.43] },
  apple: { name: 'Apple', pic: 'sun', w: 215, at: [0.4, 0.8], phone: [0.55, 0.74], ar: 1.1, box: [62.49, 53.6, 26.67, 23.99], sh: [165.42, -10.0, -19.67] },
  urchin: { name: 'Sea urchin', pic: 'sea', w: 215, at: [0.69, 0.9], phone: [0.83, 0.97], ar: 1.14, box: [61.85, 38.34, 28.53, 26.29], sh: [163.75, -10.0, -20.17] },
  sunflower: { name: 'Sunflower', pic: 'sun', w: 285, at: [0, 1], phone: [0, 1], ar: 0.87, box: [0.0, 51.37, 42.84, 48.63], sh: [177.5, -10.0, -17.02] },
};
const PICS = { bike: 'Whimsical Blooms', sun: 'Vibrant Sunflower and Apple', sea: 'Sea Side Finds' };

const $ = (s, r = document) => r.querySelector(s);
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

/* ---------- the table ---------- */
{
  const stage = $('#stage'), table = $('.table'), say = $('#say'), reset = $('#reset');
  const hello = say.textContent;
  const items = Object.entries(OBJ).map(([id, o]) => {
    const el = document.createElement('button'), sh = new Image(), im = new Image();
    el.type = 'button'; el.className = 'obj'; sh.className = 'shade'; sh.alt = im.alt = '';
    el.setAttribute('aria-label', `${o.name}. Use the arrow keys to move it.`);
    im.src = `img/${id}.webp`; sh.src = `img/${id}-sh.webp`; im.draggable = false;
    el.append(im); table.append(sh); stage.append(el);  // shadows live in the table so they stop at its back edge
    // The sunflower runs off the edge of its canvas, so it stays put at the edge of the page.
    return { id, o, el, sh, im, fixed: id === 'sunflower', x: 0, y: 0 };
  });
  let W, H, T, u, small;

  // x: middle of the object. y: where it touches the table. Things get bigger as they come forward.
  const size = i => { const s = u * (.84 + .3 * clamp((i.y - T) / (H - T), 0, 1)), w = i.o.w * s; return [w, w / i.o.ar]; };
  function draw(i) {
    const [w, h] = size(i), ground = Math.max(i.y, T + 6), x = i.fixed ? -2 : i.x - w / 2;
    i.w = w; i.h = h; i.left = x;
    i.el.style.width = i.o.w * u + 'px'; i.el.style.height = i.o.w * u / i.o.ar + 'px';
    const k = w / (i.o.w * u);
    i.el.style.transform = `translate(${x + w / 2 - i.o.w * u / 2}px,${i.y - i.o.w * u / i.o.ar}px) scale(${k})`;
    const sw = w * i.o.sh[0] / 100, up = i.held ? 14 : 0;
    i.sh.style.width = i.o.w * u * i.o.sh[0] / 100 + 'px';
    i.sh.style.transform = `translate(${x + w * i.o.sh[1] / 100 + up}px,${ground - T - i.sh.offsetHeight + sw * .055 + up * .4}px) scale(${k})`;
    i.el.style.zIndex = i.held ? 9999 : 10 + Math.round(ground);
  }
  function place() { for (const i of items) { const [a, b] = small ? i.o.phone : i.o.at; i.x = a * W; i.y = T + b * (H - T); draw(i); } }
  function measure() {
    const w = stage.clientWidth, h = stage.clientHeight, first = !W, was = small;
    const old = items.map(i => [i.x / W, (i.y - T) / (H - T)]);
    W = w; H = h; T = table.offsetTop; small = W < 600;
    u = small ? Math.min(W / 760, H / 1250) : Math.min(W / 1440, H / 790);
    if (first || was !== small) return place();
    items.forEach((i, n) => { i.x = old[n][0] * W; i.y = T + old[n][1] * (H - T); draw(i); });
  }
  const tell = i => {
    say.textContent = `${i.o.name}, from `;
    const a = document.createElement('a'); a.href = '#' + i.o.pic; a.textContent = PICS[i.o.pic]; a.onclick = () => light(i.id);
    say.append(a, '.'); reset.hidden = false;
  };
  const keep = i => { i.x = clamp(i.x, i.w * .3, W - i.w * .3); i.y = clamp(i.y, i.h * .4, H - 4); };
  function drop(i) {
    i.held = false; i.el.classList.remove('up');
    if (i.y < T + 8) {                                   // let go in mid air: it falls to the back of the table
      const d = T + 8 - i.y; i.y = T + 8;
      i.el.style.setProperty('--t', Math.sqrt(d) * .021 + 's'); i.el.classList.add('fall');
      setTimeout(() => i.el.classList.remove('fall'), 700);
    }
    draw(i);
  }

  // Only the painted part of an object can be picked up, not the empty corners around it.
  const seen = (i, x, y) => {
    const px = (x - i.left) / i.w, py = (y - (i.y - i.h)) / i.h;
    if (px < 0 || py < 0 || px >= 1 || py >= 1) return false;
    if (!i.a) {
      if (!i.im.naturalWidth) return false;
      const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
      try { g.drawImage(i.im, 0, 0, 64, 64); i.a = g.getImageData(0, 0, 64, 64).data; } catch { return true; }
    }
    return i.a[((py * 64 | 0) * 64 + (px * 64 | 0)) * 4 + 3] > 60;
  };
  const under = e => {
    const r = stage.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
    return [items.filter(i => seen(i, x, y)).sort((a, b) => b.el.style.zIndex - a.el.style.zIndex)[0], x, y];
  };
  let hold = null;
  stage.addEventListener('pointerdown', e => {
    if (e.button || hold) return;
    const [i, x, y] = under(e); if (!i) return;
    tell(i); if (i.fixed) return;
    e.preventDefault();
    hold = { i, id: e.pointerId, dx: i.x - x, dy: i.y - y };
    stage.setPointerCapture(e.pointerId); stage.classList.add('held');
    i.held = true; i.el.classList.remove('fall'); i.el.classList.add('up'); draw(i);
  });
  stage.addEventListener('pointermove', e => {
    if (!hold) { if (e.pointerType === 'mouse') { const [i] = under(e); stage.classList.toggle('can', !!i && !i.fixed); } return; }
    if (e.pointerId !== hold.id) return;
    const r = stage.getBoundingClientRect(), { i } = hold;
    i.x = e.clientX - r.left + hold.dx; i.y = e.clientY - r.top + hold.dy; keep(i); draw(i);
  });
  const end = e => { if (hold && e.pointerId === hold.id) { drop(hold.i); hold = null; stage.classList.remove('held'); } };
  for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) stage.addEventListener(t, end);

  for (const i of items) i.el.addEventListener('keydown', e => {
    const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (e.key === 'Enter' || e.key === ' ') tell(i);
    if (!d || i.fixed) return;
    e.preventDefault(); tell(i);
    i.x += d[0] * 24; i.y = Math.max(T + 8, i.y + d[1] * 16); keep(i); draw(i);
  });
  reset.onclick = () => { place(); say.textContent = hello; reset.hidden = true; };

  const ro = new ResizeObserver(measure); ro.observe(stage);
  for (const i of items) i.sh.addEventListener('load', () => W && draw(i));
  measure();
  // Things are set down one at a time when the page opens. No fade, so a stalled animation can never hide them.
  if (!calm.matches) items.forEach((i, n) => {
    const a = i.im.animate([{ transform: 'translateY(-46px)' }, { transform: 'none' }],
      { duration: 420, delay: 120 + n * 90, easing: 'cubic-bezier(.4,0,.6,1)', fill: 'backwards' });
    setTimeout(() => a.cancel(), 1800);                  // if the browser paused it, set everything down anyway
  });
}

/* ---------- find an object in its painting ---------- */
const spots = {};
function light(id, on = true) {
  const { pic } = OBJ[id];
  for (const k in spots) if (OBJ[k].pic === pic) {
    const yes = on && k === id;
    spots[k].im.classList.toggle('on', yes); spots[k].b.setAttribute('aria-pressed', yes);
  }
  $(`.pic[data-pic=${pic}]`).classList.toggle('lit', on);
}
for (const row of document.querySelectorAll('.find')) for (const id of row.dataset.find.split(' ')) {
  const o = OBJ[id], im = new Image(), b = document.createElement('button'), t = new Image();
  im.className = 'spot'; im.alt = t.alt = ''; im.src = t.src = `img/${id}.webp`;
  ['left', 'top', 'width', 'height'].forEach((p, n) => im.style[p] = o.box[n] + '%');
  $(`.pic[data-pic=${o.pic}]`).append(im);
  b.type = 'button'; b.title = o.name; b.setAttribute('aria-label', `Find the ${o.name.toLowerCase()} in the painting`); b.setAttribute('aria-pressed', false);
  b.append(t); row.append(b); spots[id] = { im, b };
  let stay = false;                                      // hover to peek, click to keep it lit
  b.onpointerenter = e => { if (e.pointerType === 'mouse') { stay = b.getAttribute('aria-pressed') === 'true'; light(id); } };
  b.onpointerleave = e => { if (e.pointerType === 'mouse' && !stay) light(id, false); };
  b.onclick = e => { stay = e.pointerType === 'mouse' ? !stay : b.getAttribute('aria-pressed') !== 'true'; light(id, stay); };
}

/* ---------- up close ---------- */
{
  const box = $('#close-up'), pan = $('.pan'), big = $('img', pan);
  let g = null;
  for (const p of document.querySelectorAll('.pic')) p.onclick = e => {
    const r = p.getBoundingClientRect(), small = $('img', p), id = p.dataset.pic;
    const fx = e.detail ? (e.clientX - r.left) / r.width : .5, fy = e.detail ? (e.clientY - r.top) / r.height : .5;
    const w = Math.max(innerWidth * 1.25, innerHeight * 1.5, 1300);
    big.width = w; big.height = w * small.naturalHeight / small.naturalWidth;
    big.alt = small.alt; big.src = small.currentSrc;     // show the small one right away, then swap in the sharp one
    const full = new Image(); full.onload = () => { if (box.open && box.dataset.id === id) big.src = full.src; }; full.src = `img/${id}.webp`;
    box.dataset.id = id; box.showModal();
    pan.scrollTo({ left: fx * big.width - innerWidth / 2, top: fy * big.height - innerHeight / 2, behavior: 'instant' });
  };
  pan.onpointerdown = e => { if (e.pointerType !== 'mouse' || e.button) return; g = [e.clientX + pan.scrollLeft, e.clientY + pan.scrollTop]; pan.setPointerCapture(e.pointerId); pan.classList.add('held'); };
  pan.onpointermove = e => { if (g) pan.scrollTo(g[0] - e.clientX, g[1] - e.clientY); };
  pan.onpointerup = pan.onpointercancel = () => { g = null; pan.classList.remove('held'); };
  $('#shut').onclick = () => box.close();
}

/* ---------- custom paintings ---------- */
$('#ask').onsubmit = e => {
  e.preventDefault();
  const of = $('#of').value.trim();
  location.href = 'mailto:desjarktina@gmail.com?subject=' + encodeURIComponent('Custom painting') +
    '&body=' + encodeURIComponent(`Hi Kristina,\n\nI'd like a painting of ${of || '...'}.\n\n`);
};
$('#yr').textContent = new Date().getFullYear();
