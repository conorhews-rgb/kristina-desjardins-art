// What you can do with each painting. Uses the helpers at the top of app.js.
// House rule: nothing bends, tints or lights a painting. Left alone, each one looks exactly as she painted it.

// The frame swings flat as it scrolls into view.
for (const fig of document.querySelectorAll('.work figure')) {
  const side = fig.closest('.flip') ? -1 : 1;
  whileSeen(fig, () => {
    const r = fig.parentElement.getBoundingClientRect(), off = calm.matches ? 0 : clamp((r.top + r.height / 2 - innerHeight / 2) / innerHeight, -1, 1), far = Math.sign(off) * Math.max(0, Math.abs(off) - .12);
    fig.style.transform = `perspective(1500px) rotateX(${(far * -2).toFixed(2)}deg) rotateY(${(far * 5 * side).toFixed(2)}deg)`;
  });
}

const VS = `in vec2 a;out vec2 q;void main(){q=vec2(a.x,1.-a.y);gl_Position=vec4(a*2.-1.,0,1);}`;
const HEAD = `in vec2 q;out vec4 o;uniform sampler2D C,M;uniform vec2 P;uniform float t;`;

async function painting(id, frag, extra, setup) {
  const pic = $(`.pic[data-pic=${id}]`), fig = pic.closest('figure'), c = document.createElement('canvas'), g = GL.open(c);
  const s = { pic, g, c, x: .5, y: .5, over: false, down: false, t: 0, frame() {}, uniforms() {} };
  const put = e => { const r = pic.getBoundingClientRect(); s.x = (e.clientX - r.left) / r.width; s.y = (e.clientY - r.top) / r.height; };
  pic.addEventListener('pointerenter', e => { put(e); s.over = true; });
  pic.addEventListener('pointerleave', () => { s.over = false; });
  pic.addEventListener('pointermove', e => { put(e); s.move?.(e); });
  pic.addEventListener('pointerdown', e => { put(e); s.down = true; s.over = true; s.press?.(e); });
  for (const k of ['pointerup', 'pointercancel']) addEventListener(k, e => { if (s.down) { s.down = false; s.release?.(e); if (e.pointerType !== 'mouse') s.over = false; } });

  if (!g) return;
  const names = [`${id}-s`, ...extra], im = await Promise.all(names.map(n => loadImg(`img/${n}.webp`)));
  const p = GL.prog(g, VS, HEAD + frag); GL.quad(g); g.useProgram(p.p); s.u = p.u;
  // Upload everything before assigning slots, because uploading takes over the current slot.
  im.map((m, n) => GL.tex(g, m, n === 0)).forEach((t, n) => GL.use(g, n, t)); g.uniform1i(p.u.C, 0); if (p.u.M) g.uniform1i(p.u.M, 1); if (p.u.W) g.uniform1i(p.u.W, 2);
  setup(s); c.className = 'live'; $('img', pic).after(c);
  c.addEventListener('webglcontextlost', () => c.remove());
  whileSeen(fig, dt => {
    s.t += dt;
    // hold still while an object is lit up, so the highlight lines up
    s.still = pic.classList.contains('lit') || calm.matches;
    s.frame(dt); GL.fit(c, g, 1.75); g.useProgram(p.p);
    if (p.u.t) g.uniform1f(p.u.t, s.t); if (p.u.P) g.uniform2f(p.u.P, s.x, s.y);
    s.uniforms(); g.drawArrays(g.TRIANGLE_STRIP, 0, 4);
  });
}
const failed = e => console.warn('Painting without motion:', e);

/* ---------- Whimsical Blooms: the wheel spins ---------- */
painting('bike', `uniform sampler2D W;uniform float B,S,A;
  float spokes(vec2 e,float r,float g){float th=atan(e.y,e.x)-g,s=asin(min(1.,.055/r))-.055,m=0.;   // each spoke leaves the side of the hub, so it is a straight line that just misses the middle
   
    for(int i=0;i<2;i++){float k=(th+(i==0?s:-s))*2.5465+(i==0?.0:.5);m=max(m,smoothstep(.0125,.006,abs(fract(k)-.5)/2.5465*r));}return m;}
  void main(){vec2 p=q;
    vec4 c=texture(C,p);vec2 e=(p*2200.-vec2(1380.,1955.))/vec2(475.,515.);float r=length(e);
    float k=S*smoothstep(.968,.955,r)*smoothstep(.06,.075,r)*(1.-texture(M,p).b);
    if(k>.001){vec3 n=texture(W,(p*2200.-vec2(880.,1420.))/vec2(1000.,780.)).rgb;float h=0.;for(int i=0;i<8;i++)h+=spokes(e,r,A-B*float(i)/8.);h/=8.;
      c.rgb=mix(c.rgb,mix(n,mix(vec3(.86,.83,.78),vec3(.58,.54,.5),smoothstep(-.4,.6,e.y)),h*.92),k);}
    o=vec4(c.rgb,1);}`, ['bike-m', 'wheel'], s => {
  let ang = 0, speed = 0, show = 0, last = scrollY, grip = null;
  const angle = () => Math.atan2((s.y * 2200 - 1955) / 515, (s.x * 2200 - 1380) / 475), inside = () => Math.hypot((s.x * 2200 - 1380) / 610, (s.y * 2200 - 1955) / 660) < 1;
  const spin = v => { speed = clamp(speed + v, -26, 26); };
  s.press = () => { if (inside()) { grip = { a: angle(), t: performance.now(), go: 0 }; } };
  s.move = () => { s.pic.style.cursor = inside() ? 'grab' : ''; if (grip) { let d = angle() - grip.a; d = Math.atan2(Math.sin(d), Math.cos(d)); const n = performance.now(), v = d / Math.max((n - grip.t) / 1000, .008); grip.go += Math.abs(d); ang += d; speed = mix(speed, clamp(v, -26, 26), .4); show = Math.max(show, .9); grip.a = angle(); grip.t = n; } };
  s.release = e => { if (grip && grip.go < .05 && e.type === 'pointerup') spin(11); grip = null; };
  $('[data-play=bike]').onclick = () => { spin(15); };
  s.frame = dt => {
    const dy = scrollY - last; last = scrollY; if (!calm.matches && !s.still) speed = clamp(speed + clamp(dy, -60, 60) * .007, -26, 26);   // it rolls as you scroll past
    if (!grip) { speed *= Math.exp(-.42 * dt); if (Math.abs(speed) < .25) speed *= Math.exp(-4 * dt); ang += speed * dt; }
    show = mix(show, s.still ? 0 : grip || Math.abs(speed) > .3 ? 1 : 0, ease(s.still ? 9 : 3.5, dt)); s.blur = speed * Math.max(dt, .012) * .9;
  };
  s.uniforms = () => { const { g, u } = s; g.uniform1f(u.B, s.blur); g.uniform1f(u.S, show < .004 ? 0 : show); g.uniform1f(u.A, ang); };
}).catch(failed);

/* ---------- Vibrant Sunflower and Apple: take apples out of the painting ---------- */
{
  const work = $('#sun'), fig = $('figure', work), pic = $('.pic', work), take = $('[data-play=sun]'), back = $('#apples-back');
  // where the apples are in the painting: across, down, radius, as parts of its width and height
  const IN = [[.757, .657, .133], [.605, .378, .107], [.243, .392, .145], [.487, .447, .09], [.39, .325, .09]];
  const shelf = document.createElement('div'); shelf.className = 'shelf'; shelf.setAttribute('aria-hidden', 'true'); work.append(shelf);
  const all = []; let turn = 0, held = null, L = 0, R = 0, F = 0, W = 0;
  const measure = () => { const w = fig.offsetWidth; shelf.style.left = fig.offsetLeft - 14 + 'px'; shelf.style.width = w + 28 + 'px'; shelf.style.top = Math.round(fig.offsetTop + fig.offsetHeight + w * .2) + 'px'; if (w === W && F === shelf.offsetTop) return; const k = W ? w / W : 1, l = fig.offsetLeft, f = shelf.offsetTop; for (const b of all) { b.x = l + (b.x - L) * k; b.y = f + (b.y - F) * k; b.r *= k; } L = l; R = l + w; F = f; W = w; };
  const spot = n => { const [x, y] = IN[n]; return [L + x * W, fig.offsetTop + y * pic.offsetHeight]; };
  function add(n, x, y) {
    const el = new Image(), sh = document.createElement('i'), size = [1, .92, 1.06, .88, .95][n]; el.src = 'img/apple.webp'; el.alt = ''; el.draggable = false; el.className = 'apple'; sh.className = 'under'; work.append(sh, el);
    const b = { n, el, sh, x, y, r: W * .079 * size, vx: 0, vy: 0, a: 0, grow: 1, home: 0 }; all.push(b); el.style.width = sh.style.width = b.r * 2.12 + 'px';
    el.onpointerdown = e => { if (e.button || b.home) return; el.setPointerCapture(e.pointerId); const q = work.getBoundingClientRect(); held = { b, dx: b.x - (e.clientX - q.left), dy: b.y - (e.clientY - q.top), x: b.x, y: b.y }; el.classList.add('held'); e.preventDefault(); };
    el.onpointermove = e => { if (held?.b === b) { const q = work.getBoundingClientRect(); held.x = e.clientX - q.left + held.dx; held.y = e.clientY - q.top + held.dy; } };
    el.onpointerup = el.onpointercancel = () => { if (held?.b === b) held = null; el.classList.remove('held'); };
    return b;
  }
  const extras = () => all.filter(b => !b.keep && !b.home);
  function pick(n) {
    measure(); const [x, y] = spot(n), b = add(n, x, y); b.grow = IN[n][2] * W / b.r;      // it leaves the painting at its painted size
    b.vx = (Math.random() - .5) * 320; b.vy = calm.matches ? 0 : -430; if (calm.matches) b.y = F - b.r;
    if (extras().length > 12) extras()[0].home = 1e-4; back.hidden = false;
  }
  take.onclick = () => pick(turn++ % IN.length);
  back.onclick = () => { extras().forEach((b, k) => b.home = 1e-4 - k * .05); back.hidden = true; };
  const hit = e => { const q = pic.getBoundingClientRect(), x = (e.clientX - q.left) / q.width, y = (e.clientY - q.top) / q.height; return IN.findIndex(([cx, cy, cr]) => Math.hypot(x - cx, y - cy) < cr); };
  pic.addEventListener('pointermove', e => { pic.style.cursor = hit(e) < 0 ? '' : 'pointer'; });
  pic.addEventListener('click', e => { const n = hit(e); if (n >= 0) pick(n); });

  function step(dt) {
    for (const b of all) {
      if (b.home) continue;
      if (held?.b === b) { const k = 1 - Math.exp(-26 * dt), nx = clamp(mix(b.x, held.x, k), L + b.r, R - b.r), ny = Math.min(mix(b.y, held.y, k), F - b.r); b.vx = clamp((nx - b.x) / dt, -1500, 1500); b.vy = clamp((ny - b.y) / dt, -1200, 1200); b.x = nx; b.y = ny; continue; }
      b.vy += 2400 * dt; b.x += b.vx * dt; b.y += b.vy * dt;
      if (b.y > F - b.r) { b.y = F - b.r; b.vy = b.vy > 90 ? b.vy * -.38 : 0; b.vx *= Math.exp(-1.5 * dt); if (Math.abs(b.vx) < 3) b.vx = 0; b.a += b.vx * dt / b.r; } else b.a += b.vx * dt / b.r * .6;
      if (b.x < L + b.r) { b.x = L + b.r; b.vx = Math.abs(b.vx) * .5; } if (b.x > R - b.r) { b.x = R - b.r; b.vx = -Math.abs(b.vx) * .5; }
    }
    for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
      const p = all[i], q = all[j]; if (p.home || q.home) continue;
      const dx = q.x - p.x, dy = q.y - p.y, d = Math.hypot(dx, dy) || 1, gap = p.r + q.r - d; if (gap <= 0) continue;
      const nx = dx / d, ny = dy / d, wp = held?.b === p ? 0 : 1, wq = held?.b === q ? 0 : 1, w = wp + wq || 1, v = (q.vx - p.vx) * nx + (q.vy - p.vy) * ny;
      p.x -= nx * gap * wp / w; p.y -= ny * gap * wp / w; q.x += nx * gap * wq / w; q.y += ny * gap * wq / w;
      if (v < 0) { const f = -(1 + (v < -80 ? .3 : 0)) * v / w; p.vx -= nx * f * wp; p.vy -= ny * f * wp; q.vx += nx * f * wq; q.vy += ny * f * wq; }
    }
    for (const b of all) if (!b.home) { b.x = clamp(b.x, L + b.r, R - b.r); b.y = Math.min(b.y, F - b.r); }
  }
  // Two are out on the shelf already, so you can tell they come loose.
  measure(); for (const [n, x] of [[0, .16], [1, .31]]) { const b = add(n, L + W * x, 0); b.y = F - b.r; b.a = n ? .5 : -.12; b.keep = true; }
  whileSeen(work, dt => {
    measure(); for (let k = 0; k < 4; k++) step(Math.max(dt, .001) / 4);
    for (let i = all.length - 1; i >= 0; i--) {
      const b = all[i]; let { x, y, a } = b, s = b.grow = mix(b.grow, 1, ease(5, dt));
      if (b.home) {                                        // back into the painting it goes
        b.home += dt / .7; const t = clamp(b.home), k = t * t * (3 - 2 * t), [hx, hy] = spot(b.n); x = mix(x, hx, k); y = mix(y, hy, k) - Math.sin(k * Math.PI) * 60; s = mix(1, IN[b.n][2] * W / b.r, k); a = mix(a, Math.round(a / 6.2832) * 6.2832, k); b.el.style.opacity = clamp((1 - t) * 6);
        if (b.home >= 1) { b.el.remove(); b.sh.remove(); all.splice(i, 1); continue; }
      }
      const w = b.r * 2.12, up = clamp((F - b.r - y) / (W * .5)); b.el.style.width = w + 'px'; b.el.style.transform = `translate(${(x - w / 2).toFixed(1)}px,${(y - w / 2.2).toFixed(1)}px) rotate(${a.toFixed(3)}rad) scale(${s.toFixed(3)})`;
      b.sh.style.width = w + 'px'; b.sh.style.opacity = b.home ? 0 : (1 - up) * .5; b.sh.style.transform = `translate(${(x - w / 2).toFixed(1)}px,${F - 5}px) scaleX(${(.72 + up * .5).toFixed(2)})`;
    }
  });
}

/* ---------- Sea Side Finds: a jigsaw puzzle ---------- */
{
  const fig = $('#sea figure'), pic = $('.pic', fig), go = $('[data-play=sea]'), note = $('#pieces'), C = 4, N = 3, IW = 1200, IH = 1141, w = IW / C, h = IH / N, pad = 108;
  let box = null, bits = [], z = 10; const label = go.textContent;
  // One edge from a to b with a knob on it. s is which way the knob points.
  const edge = (a, b, s) => { const dx = b[0] - a[0], dy = b[1] - a[1]; return [[0, 0], [.2, 0], [.5, -.1], [.4, .1], [.3, .3], [.7, .3], [.6, .1], [.5, -.1], [.8, 0], [1, 0]].map(([t, n]) => [a[0] + dx * t - dy * n * s, a[1] + dy * t + dx * n * s]); };
  function cutUp(img) {
    const sg = () => Math.random() < .5 ? -1 : 1, across = [], down = [];
    for (let y = 0; y <= N; y++) for (let x = 0; x <= C; x++) { across[y * 9 + x] = y % N ? sg() : 0; down[y * 9 + x] = x % C ? sg() : 0; }
    const line = (g, pts, flip) => { if (flip) pts = pts.slice().reverse(); for (let i = 1; i < 10; i += 3) g.bezierCurveTo(...pts[i], ...pts[i + 1], ...pts[i + 2]); };
    const straight = (a, b, s) => s ? edge(a, b, s) : Array.from({ length: 10 }, (_, i) => [mix(a[0], b[0], i / 9), mix(a[1], b[1], i / 9)]);
    for (let y = 0; y < N; y++) for (let x = 0; x < C; x++) {
      const c = document.createElement('canvas'), g = c.getContext('2d'), p = (i, j) => [(x + i) * w, (y + j) * h]; c.width = w + pad * 2; c.height = h + pad * 2; g.translate(pad - x * w, pad - y * h);
      g.beginPath(); g.moveTo(...p(0, 0)); line(g, straight(p(0, 0), p(1, 0), across[y * 9 + x])); line(g, straight(p(1, 0), p(1, 1), down[y * 9 + x + 1])); line(g, straight(p(0, 1), p(1, 1), across[(y + 1) * 9 + x]), true); line(g, straight(p(0, 0), p(0, 1), down[y * 9 + x]), true); g.closePath();
      g.save(); g.shadowColor = '#14211f80'; g.shadowBlur = 12; g.shadowOffsetX = 4; g.shadowOffsetY = 6; g.fill(); g.restore();
      g.save(); g.clip(); g.drawImage(img, 0, 0, IW, IH); g.lineWidth = 5; g.strokeStyle = '#ffffff70'; g.translate(1.5, 1.5); g.stroke(); g.translate(-3, -3); g.lineWidth = 4; g.strokeStyle = '#0b141380'; g.stroke(); g.restore();
      c.className = 'bit'; c.tabIndex = 0; c.setAttribute('role', 'button'); c.setAttribute('aria-label', `Puzzle piece, row ${y + 1}, column ${x + 1}. Press Enter to put it in place.`);
      c.style.width = c.width / IW * 100 + '%'; bits.push({ c, hx: (x * w - pad) / IW, hy: (y * h - pad) / IH, x: 0, y: 0, a: 0, in: true }); box.append(c);
    }
  }
  const put = b => { b.c.style.left = (b.hx + b.x) * 100 + '%'; b.c.style.top = (b.hy + b.y) * 100 + '%'; b.c.style.transform = `rotate(${b.a}deg)`; };
  const count = () => { const n = bits.filter(b => b.in).length; note.textContent = n === bits.length ? 'You finished the puzzle.' : `${n} of ${bits.length} in place. Drag the pieces.`; if (n === bits.length) close(); };
  const seat = b => { b.x = b.y = b.a = 0; b.in = true; b.c.tabIndex = -1; b.c.style.zIndex = 1; b.c.classList.add('glide', 'in'); put(b); };
  function close(now) { const old = box; if (!old) return; box = null; bits = []; go.textContent = label; if (now) { old.remove(); note.textContent = ''; } else { setTimeout(() => old.classList.add('done'), 420); setTimeout(() => old.remove(), 1100); } }
  function open() {
    box = document.createElement('div'); box.className = 'puzzle'; cutUp($('img', pic)); bits.forEach(put); fig.append(box); go.textContent = 'Solve it for me';
    // Scatter over the picture and its mat, one piece to each part. These shifts never land a piece on its own place.
    const n = bits.length, shift = [1, 2, 3, 5, 6, 7, 9, 10, 11][Math.floor(Math.random() * 9)], reach = [1.2, 1.18]; void box.offsetWidth;
    bits.forEach((b, i) => { const k = (i * 5 + shift) % n, gx = k % C, gy = k / C | 0; let tx = ((gx + .5) / C - .5) * reach[0] + .5, ty = ((gy + .5) / N - .5) * reach[1] + .5; tx += (Math.random() - .5) * .07; ty += (Math.random() - .5) * .07;
      b.x = tx - b.hx - (w / 2 + pad) / IW; b.y = ty - b.hy - (h / 2 + pad) / IH; b.a = Math.round((Math.random() - .5) * 16); b.in = false; b.c.style.zIndex = ++z; b.c.classList.add('glide'); b.c.style.transitionDelay = i * 22 + 'ms'; put(b); });
    setTimeout(() => bits.forEach(b => b.c.style.transitionDelay = ''), 900); count();
    let g = null; const at = e => { const r = box.getBoundingClientRect(); return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height]; };
    // The canvases overlap at their clear edges, so pick the piece whose middle is nearest.
    box.onpointerdown = e => { if (e.button) return; const [x, y] = at(e), near = bits.filter(b => !b.in).map(b => ({ b, d: Math.max(Math.abs(x - b.hx - b.x - (w / 2 + pad) / IW) * C, Math.abs(y - b.hy - b.y - (h / 2 + pad) / IH) * N) })).filter(o => o.d < .56).sort((p, q) => q.b.c.style.zIndex - p.b.c.style.zIndex)[0]; if (!near) return; const { b } = near; e.preventDefault(); box.setPointerCapture(e.pointerId); g = { b, dx: b.x - x, dy: b.y - y }; b.a = 0; b.c.style.zIndex = ++z; b.c.classList.remove('glide'); b.c.classList.add('held'); put(b); };
    box.onpointermove = e => { if (!g) return; const [x, y] = at(e); g.b.x = clamp(x + g.dx, -g.b.hx - .3, 1.02 - g.b.hx - w / IW); g.b.y = clamp(y + g.dy, -g.b.hy - .3, 1.02 - g.b.hy - h / IH); put(g.b); };
    box.onpointerup = box.onpointercancel = () => { if (!g) return; const { b } = g; g = null; b.c.classList.remove('held'); if (Math.hypot(b.x * C, b.y * N) < .34) { seat(b); count(); } };
    box.onkeydown = e => { const b = bits.find(b => b.c === e.target); if (!b || b.in || (e.key !== 'Enter' && e.key !== ' ')) return; e.preventDefault(); const next = bits.find(o => !o.in && o !== b); seat(b); (next?.c || go).focus(); count(); };
  }
  go.onclick = () => { if (!box) return open(); bits.forEach((b, i) => { b.c.style.transitionDelay = i * 30 + 'ms'; seat(b); }); note.textContent = ''; close(); };
  addEventListener('find', e => { if (e.detail === 'sea') close(true); });   // finding a shell needs the whole picture
}

/* ---------- small things further down ---------- */
{ // her words come up to full ink as you reach them
  const big = $('.big'); big.innerHTML = big.textContent.split(' ').map(w => `<span>${w.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</span>`).join(' ');
  const words = [...big.children];
  if (!calm.matches) whileSeen(big, () => { const r = big.getBoundingClientRect(), p = clamp((innerHeight * .92 - r.top) / (innerHeight * .5 + r.height * .5)); words.forEach((w, n) => w.classList.toggle('dim', n / words.length > p * 1.02)); });
}
{ // the sea urchin by the email form can be flicked
  const u = $('.sit'), im = u.lastElementChild; let x = 0, v = 0, z = 0, vz = 0, a = 0, on = false;
  u.onclick = e => { const r = u.getBoundingClientRect(); v = (e.clientX < r.left + r.width / 2 ? 1 : -1) * (calm.matches ? 0 : 420); vz = calm.matches ? 0 : 430; };
  whileSeen(u, dt => {
    v += (-x * 9 - v * 1.5) * dt; x += v * dt; if (z > 0 || vz > 0) { vz -= 2000 * dt; z += vz * dt; if (z < 0) { z = 0; vz = vz < -140 ? vz * -.35 : 0; } } a = x / (u.offsetWidth * .5);
    if (!on && Math.abs(v) + Math.abs(x) + z < .4) return; u.style.transform = `translateX(${x.toFixed(1)}px)`; im.style.transform = `translateY(${-z.toFixed(1)}px) rotate(${a.toFixed(3)}rad)`;
  });
}
