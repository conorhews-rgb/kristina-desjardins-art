// Every object cut out of a painting.
// w: width in px on a 1440 x 900 screen. at / phone: starting place, [across, back to front], 0 to 1.
// ar, box, sh come from tools/make_assets.py: shape, where it sits in its painting (%), shadow size and offset.
// foot: how wide it stands. gloss: shine. stiff: how fast it rights itself. round: it rolls instead of tipping.
const OBJ = {
  basket: { name: 'Basket of flowers', pic: 'bike', w: 430, at: [0.785, 0.3], phone: [0.7, 0.26], ar: 0.86, box: [4.59, 20.23, 48.68, 56.82], sh: [178.33, -10.0, -16.78], foot: .27, gloss: .1, stiff: 70 },
  rose: { name: 'Rose', pic: 'sea', w: 215, at: [0.555, 0.5], phone: [0.27, 0.2], ar: 0.78, box: [46.63, 5.83, 29.29, 39.43], sh: [183.75, -10.0, -15.79], foot: .3, gloss: .12, stiff: 60 },
  mussel: { name: 'Mussel shell', pic: 'sea', w: 150, at: [0.905, 0.62], phone: [0.88, 0.6], ar: 0.68, box: [44.62, 45.14, 17.55, 27.14], sh: [193.33, -10.0, -14.29], foot: .3, gloss: .5, stiff: 60 },
  snail: { name: 'Snail shell', pic: 'sea', w: 88, at: [0.505, 0.9], phone: [0.46, 0.4], ar: 1.36, box: [56.63, 72.91, 10.98, 8.46], sh: [156.67, -10.0, -22.43], foot: .42, gloss: .35, stiff: 26, round: 1 },
  apple: { name: 'Apple', pic: 'sun', w: 215, at: [0.4, 0.8], phone: [0.55, 0.74], ar: 1.1, box: [62.49, 53.6, 26.67, 23.99], sh: [165.42, -10.0, -19.67], foot: .42, gloss: .5, stiff: 16, round: 1 },
  urchin: { name: 'Sea urchin', pic: 'sea', w: 215, at: [0.69, 0.9], phone: [0.83, 0.97], ar: 1.14, box: [61.85, 38.34, 28.53, 26.29], sh: [163.75, -10.0, -20.17], foot: .42, gloss: .16, stiff: 30, round: 1 },
  sunflower: { name: 'Sunflower', pic: 'sun', w: 285, at: [0, 1], phone: [0, 1], ar: 0.87, box: [0.0, 51.37, 42.84, 48.63], sh: [177.5, -10.0, -17.02], foot: .4, gloss: .06, stiff: 60 },
};
const PICS = { bike: 'Whimsical Blooms', sun: 'Vibrant Sunflower and Apple', sea: 'Sea Side Finds' };

const $ = (s, r = document) => r.querySelector(s);
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const mix = (a, b, t) => a + (b - a) * t;
const ease = (rate, dt) => 1 - Math.exp(-rate * dt);
const plainImg = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
// Pictures go through fetch so WebGL may read them even inside a sandboxed frame.
const loadImg = src => fetch(src).then(r => { if (!r.ok) throw Error(src); return r.blob(); }).then(b => plainImg(URL.createObjectURL(b))).catch(() => plainImg(src));

// Where the mouse is, -1 to 1 across the window. Phones that report tilt use that instead.
const look = { x: 0, y: 0 };
addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { look.x = e.clientX / innerWidth * 2 - 1; look.y = e.clientY / innerHeight * 2 - 1; } }, { passive: true });
addEventListener('deviceorientation', e => { if (e.gamma != null && matchMedia('(pointer: coarse)').matches) { look.x = clamp(e.gamma / 25, -1, 1); look.y = clamp((e.beta - 45) / 30, -1, 1); } });

/* ---------- small WebGL helpers ---------- */
const GL = {
  open(c) { const g = c.getContext('webgl2', { alpha: true, antialias: false, premultipliedAlpha: true }); if (g) g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); return g; },
  prog(g, vs, fs) {
    const p = g.createProgram();
    for (const [t, s] of [[g.VERTEX_SHADER, vs], [g.FRAGMENT_SHADER, fs]]) {
      const o = g.createShader(t); g.shaderSource(o, '#version 300 es\nprecision highp float;\n' + s); g.compileShader(o);
      if (!g.getShaderParameter(o, g.COMPILE_STATUS)) throw Error(g.getShaderInfoLog(o)); g.attachShader(p, o);
    }
    g.bindAttribLocation(p, 0, 'a'); g.linkProgram(p); const u = {};
    for (let i = 0, n = g.getProgramParameter(p, g.ACTIVE_UNIFORMS); i < n; i++) { const k = g.getActiveUniform(p, i).name.replace('[0]', ''); u[k] = g.getUniformLocation(p, k); }
    return { p, u };
  },
  tex(g, img, mips) {
    const t = g.createTexture(); g.bindTexture(g.TEXTURE_2D, t); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, img);
    for (const k of [g.TEXTURE_WRAP_S, g.TEXTURE_WRAP_T]) g.texParameteri(g.TEXTURE_2D, k, g.CLAMP_TO_EDGE);
    if (mips) g.generateMipmap(g.TEXTURE_2D);
    g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, mips ? g.LINEAR_MIPMAP_LINEAR : g.LINEAR); return t;
  },
  quad(g) { g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), g.STATIC_DRAW); g.enableVertexAttribArray(0); g.vertexAttribPointer(0, 2, g.FLOAT, false, 0, 0); },
  use(g, unit, t) { g.activeTexture(g.TEXTURE0 + unit); g.bindTexture(g.TEXTURE_2D, t); },
  fit(c, g, max = 2) { const k = Math.min(devicePixelRatio || 1, max) * pace.sharp, w = Math.round(c.clientWidth * k), h = Math.round(c.clientHeight * k); if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } g.viewport(0, 0, w, h); },
};
// If frames keep coming slower than 26 a second, draw a little softer instead of stuttering.
const pace = { sharp: 1, slow: 0, tick(dt) { this.slow = dt > .038 ? this.slow + 1 : Math.max(0, this.slow - 2); if (this.slow > 70 && this.sharp > .6) { this.sharp -= .2; this.slow = 0; } } };
// Runs a frame function only while its element is on screen.
function whileSeen(el, frame) {
  let on = false, raf = 0, last = 0;
  const tick = t => { raf = requestAnimationFrame(tick); const dt = clamp((t - last) / 1000, 0, .05); last = t; pace.tick(dt); frame(dt, t / 1000); };
  const io = new IntersectionObserver(([e]) => { if (e.isIntersecting === on) return; on = e.isIntersecting; if (on) { last = performance.now(); raf = requestAnimationFrame(tick); } else cancelAnimationFrame(raf); }, { rootMargin: '80px' });
  io.observe(el);
}

/* ---------- the table ---------- */
const table = (() => {
  const hero = $('.hero'), stage = $('#stage'), top = $('.table'), say = $('#say'), reset = $('#reset'), sun = $('.sun'), grab = $('#sun-grab'), h1 = $('h1');
  const hello = say.textContent, canvas = document.createElement('canvas'); canvas.className = 'scene';
  const items = Object.entries(OBJ).map(([id, o]) => {
    const el = document.createElement('button'), sh = new Image(), im = new Image();
    el.type = 'button'; el.className = 'obj'; sh.className = 'shade'; sh.alt = im.alt = '';
    el.setAttribute('aria-label', `${o.name}. Use the arrow keys to move it.`);
    im.src = `img/${id}.webp`; sh.src = `img/${id}-sh.webp`; im.draggable = false;
    el.append(im); top.append(sh); stage.append(el);
    // The sunflower runs off the edge of its canvas, so it stays put at the edge of the page.
    return { id, o, el, sh, im, fixed: id === 'sunflower', x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, a: 0, va: 0, w: 1, h: 1, m: o.w * o.w };
  });
  stage.prepend(canvas);
  let W = 0, H, T, u, small, gl = null, hold = null, clock = 0, home = 0, touched = false;
  const cam = { x: 0, y: 0 }, day = { x: 0, y: 0, r: 60, e: 1, moved: false };

  const place = i => { const [a, b] = small ? i.o.phone : i.o.at; return [i.fixed ? i.w * .3 : a * W, i.fixed ? H + 8 : T + b * (H - T)]; };
  const near = y => clamp((y - T) / (H - T));
  function size(i) { const s = u * (.84 + .3 * near(i.y)); i.w = i.o.w * s; i.h = i.w / i.o.ar; }
  function measure() {
    const first = !W, was = small, old = items.map(i => [i.x / W, (i.y - T) / (H - T)]), sx = day.x / W, sy = day.y / T;
    W = stage.clientWidth; H = stage.clientHeight; T = top.offsetTop; small = W < 600;
    u = small ? Math.min(W / 760, H / 1250) : Math.min(W / 1440, H / 790);
    day.r = clamp(W * .055, 38, 84); sun.style.width = sun.style.height = day.r * 2 + 'px'; grab.style.width = grab.style.height = day.r * 2 + 'px';
    items.forEach((i, n) => {
      size(i);
      if (first || was !== small || i.fixed) [i.x, i.y] = place(i); else { i.x = old[n][0] * W; i.y = T + old[n][1] * (H - T); }
      size(i);
      i.el.style.width = i.o.w * u + 'px'; i.el.style.height = i.o.w * u / i.o.ar + 'px'; i.sh.style.width = i.o.w * u * i.o.sh[0] / 100 + 'px';
    });
    if (first) drift(0); else { day.x = sx * W; day.y = sy * T; }
    paintDay(); show();
  }

  /* light: the sun's height sets the color of the wall, the table and everything on it */
  const skies = [ // height, wall, table, ledge, light, shade
    [-.02, [27, 40, 74], [43, 70, 116], [31, 52, 90], [.42, .5, .82], [.34, .42, .72]],
    [.10, [255, 170, 120], [104, 136, 184], [77, 108, 158], [1.12, .72, .5], [.62, .55, .68]],
    [.34, [255, 226, 196], [132, 176, 214], [95, 146, 192], [.98, .82, .64], [.66, .63, .64]],
    [.62, [255, 255, 255], [143, 192, 228], [95, 156, 203], [.74, .72, .68], [.66, .67, .69]]];
  const sky = { light: [1, 1, 1], shade: [1, 1, 1] };
  function paintDay() {
    day.e = (T - day.y) / T; let n = 0; while (n < skies.length - 2 && day.e > skies[n + 1][0]) n++;
    const a = skies[n], b = skies[n + 1], t = clamp((day.e - a[0]) / (b[0] - a[0])), m = k => a[k].map((v, j) => mix(v, b[k][j], t)), css = c => `rgb(${c.map(Math.round)})`;
    const wall = m(1); hero.style.setProperty('--wall', css(wall)); hero.style.setProperty('--cloth', css(m(2))); hero.style.setProperty('--edge', css(m(3)));
    hero.classList.toggle('night', wall[0] * .3 + wall[1] * .6 + wall[2] * .1 < 128);
    sky.light = m(4); sky.shade = m(5);
    const low = clamp(1 - day.e / .5); sun.style.background = css([255, mix(206, 104, low), mix(70, 54, low)]);
    sun.style.transform = `translate(${day.x - day.r}px,${day.y - day.r}px)`; grab.style.transform = sun.style.transform;
  }
  function drift(t) { const p = .43 + .13 * Math.sin(t * .16 - .9); day.x = W * p + (small ? W * .22 : W * .1); day.y = T * (small ? .5 : .42) - Math.sin(p * Math.PI) * T * .12 + (small ? 0 : T * .02); }

  /* things that happen */
  const tell = i => {
    const a = document.createElement('a'); a.href = '#' + i.o.pic; a.textContent = 'Find it in the painting';
    a.onclick = e => { e.preventDefault(); fly(i.id); };
    say.replaceChildren(`${i.o.name}, from ${PICS[i.o.pic]}. `, a); used();
  };
  const used = () => { touched = true; reset.hidden = false; };
  const petals = [];
  function shed(i, n, force = 1) {
    if (calm.matches) return;
    for (let k = 0; k < n && petals.length < 70; k++) petals.push({
      x: i.x + i.w * mix(-.2, .45, Math.random()), y: clamp(i.y + mix(-10, 30, Math.random()), T + 8, H - 6), z: i.z + i.h * mix(.45, .95, Math.random()),
      vx: (i.vx * .3 + mix(-90, 130, Math.random())) * force, vy: mix(-10, 26, Math.random()), vz: mix(20, 170, Math.random()) * force,
      a: Math.random() * 6, va: mix(-3, 3, Math.random()), f: Math.random() * 6, k: i.id === 'rose' ? k % 2 : Math.random() < .12 ? k % 2 : 2 + k % 2, s: mix(15, 28, Math.random()) * Math.max(u, .6), life: mix(9, 16, Math.random()) });
  }
  function land(i, v) {
    i.va += (Math.random() < .5 ? -1 : 1) * clamp(v / 500) * (i.o.round ? 3 : 1.6);
    if (v > 260 && (i.id === 'basket' || i.id === 'rose')) shed(i, Math.min(9, v / 90 | 0));
    if (v > 420) for (const j of items) if (j !== i && !j.fixed && !j.held && j.z < 2) { const d = Math.hypot(j.x - i.x, j.y - i.y); if (d < 330 * u) j.vz = Math.max(j.vz, clamp(v / 900) * 210 * (1 - d / (330 * u))); }
  }

  function step(dt) {
    for (const i of items) {
      size(i); if (i.fixed) continue;
      if (home > 0) {                                    // everything glides back to where it started
        const [x, y] = place(i), k = ease(7, dt); i.x = mix(i.x, x, k); i.y = mix(i.y, y, k); i.z = Math.max(0, mix(i.z, home > .7 ? 60 * u : 0, ease(9, dt))); i.vx = i.vy = i.vz = 0;
      } else if (i.held) {
        const by = hold.y, air = Math.max(0, T + 12 - by), x0 = i.x, y0 = i.y, z0 = i.z, k = ease(26, dt);
        i.x = mix(i.x, clamp(hold.x, i.w * .25, W - i.w * .25), k); i.y = mix(i.y, clamp(by, T + 12, H - 4), k); i.z = mix(i.z, air + 16, k);
        const s = ease(18, dt), q = 1 / Math.max(dt, .004), v0 = i.vx;
        i.vx = mix(i.vx, (i.x - x0) * q, s); i.vy = mix(i.vy, (i.y - y0) * q, s); i.vz = mix(i.vz, (i.z - z0) * q, s);
        i.va += (i.vx - v0) * -.0022; if (Math.abs(i.vx - v0) > 210 && i.id === 'basket' && Math.random() < .35) shed(i, 1, .6);
      } else {
        const air = i.z > .5 || i.vz > 1;
        if (air) { i.vz -= 2300 * dt; i.z += i.vz * dt; if (i.z <= 0) { const v = -i.vz; i.z = 0; i.vz = v > 130 ? v * .34 : 0; land(i, v); } }
        const f = air ? .4 : i.o.round ? 2.1 : 4.6, k = Math.exp(-f * dt), v0 = i.vx; i.vx *= k; i.vy *= k; i.x += i.vx * dt; i.y += i.vy * dt;
        if (!i.o.round) i.va += (i.vx - v0) * -.004;
        const l = i.w * .3, r = W - i.w * .3;
        if (i.x < l) { i.x = l; if (i.vx < 0) i.vx *= -.45; } if (i.x > r) { i.x = r; if (i.vx > 0) i.vx *= -.45; }
        if (i.y < T + 10) { i.y = T + 10; if (i.vy < 0) i.vy *= -.4; } if (i.y > H - 4) { i.y = H - 4; if (i.vy > 0) i.vy *= -.4; }
      }
      if (i.o.round && !i.held) i.a += i.vx * dt / (i.w * .5);
      i.a = Math.atan2(Math.sin(i.a), Math.cos(i.a));
      i.va += (-i.o.stiff * i.a * (Math.abs(i.vx) > 60 && i.o.round ? .1 : 1) - 4.2 * i.va) * dt; i.a = i.a + i.va * dt; if (!i.o.round) i.a = clamp(i.a, -.4, .4);
    }
    // bumping into each other. The table is seen at an angle, so front to back counts for more.
    if (home <= 0) for (let a = 0; a < items.length; a++) for (let b = a + 1; b < items.length; b++) {
      const p = items[a], q = items[b]; if (Math.abs(p.z - q.z) > Math.min(p.h, q.h) * .5) continue;
      const dx = q.x - p.x, dy = (q.y - p.y) / .5, d = Math.hypot(dx, dy) || 1, R = p.w * p.o.foot + q.w * q.o.foot; if (d >= R) continue;
      const nx = dx / d, ny = dy / d, wp = p.fixed || p.held ? 0 : 1 / p.m, wq = q.fixed || q.held ? 0 : 1 / q.m, s = wp + wq; if (!s) continue;
      const push = (R - d) * .6 / s; p.x -= nx * push * wp; p.y -= ny * push * wp * .5; q.x += nx * push * wq; q.y += ny * push * wq * .5;
      const v = (q.vx - p.vx) * nx + (q.vy - p.vy) / .5 * ny; if (v < 0) {
        const j = -1.45 * v / s; p.vx -= j * wp * nx; p.vy -= j * wp * ny * .5; q.vx += j * wq * nx; q.vy += j * wq * ny * .5;
        if (v < -170) { for (const o of [p, q]) if (!o.fixed && !o.held) o.va += (o === p ? -1 : 1) * nx * clamp(-v / 900) * 2.2; for (const o of [p, q]) if (o.id === 'basket' && v < -320) shed(o, 3); }
      }
    }
    for (let n = petals.length; n--;) {
      const p = petals[n]; p.life -= dt; if (p.life < 0) { petals.splice(n, 1); continue; }
      if (p.z > 0) { p.f += dt * 4; p.vz = Math.max(p.vz - 420 * dt, -92); p.vx += (Math.sin(p.f) * 60 - p.vx * .9) * dt; p.z += p.vz * dt; p.x += p.vx * dt; p.y = clamp(p.y + p.vy * dt, T + 6, H - 5); p.a += p.va * dt; if (p.z <= 0) { p.z = 0; p.vx *= .3; } }
      else { const k = Math.exp(-3 * dt); p.vx *= k; p.vy *= k; p.x += p.vx * dt; p.y = clamp(p.y + p.vy * dt, T + 6, H - 5); }
    }
  }

  /* drawing without WebGL: plain images and their ready-made shadows */
  function show() {
    for (const i of items) {
      const k = i.w / (i.o.w * u), w0 = i.o.w * u, x = seenX(i), y = i.y - i.z;
      i.el.style.transform = `translate(${x - w0 / 2}px,${y - w0 / i.o.ar}px) scale(${k})`; i.el.style.zIndex = i.held ? 9999 : 10 + Math.round(i.y);
      if (!gl) i.sh.style.transform = `translate(${x - i.w / 2 + i.w * i.o.sh[1] / 100}px,${i.y - T - i.sh.offsetHeight + i.w * i.o.sh[0] / 100 * .055}px) scale(${k})`;
    }
  }
  const seenX = i => (i.fixed ? i.w / 2 - 12 : i.x) + cam.x * mix(5, 24, near(i.y));

  /* drawing with WebGL */
  async function start() {
    const g = GL.open(canvas); if (!g) return;
    const vs = `in vec2 a;uniform vec2 R,O,X,Y;uniform float M;out vec2 q;void main(){vec2 k=mix(vec2(-M),vec2(1.+M),a);q=vec2(k.x,1.-k.y);vec2 p=(O+k.x*X+k.y*Y)/R*2.-1.;gl_Position=vec4(p.x,-p.y,0,1);}`;
    // Slide each point of the picture by how far it sticks out, so the object seems to turn, then light its surface.
    const sprite = GL.prog(g, vs, `in vec2 q;out vec4 o;uniform sampler2D C,N;uniform vec2 V;uniform vec3 L,K,S;uniform float A,G,D;
      float ht(vec2 p){return texture(N,clamp(p,0.,1.)).b;}
      void main(){vec2 p=q;for(int i=0;i<5;i++)p=q-V*(ht(p)-.35);
      if(p.x<0.||p.y<0.||p.x>1.||p.y>1.)discard;vec4 c=texture(C,p);if(c.a<.004)discard;
      vec3 n=texture(N,p).rgb*2.-1.;n.xy=vec2(n.x*cos(A)-n.y*sin(A),n.x*sin(A)+n.y*cos(A));n.z=sqrt(max(.04,1.-dot(n.xy,n.xy)));
      float d=max(0.,dot(n,L)),s=pow(max(0.,dot(n,normalize(L+vec3(0,0,1)))),36.)*G;
      o=vec4(c.rgb*(S+K*d*1.05)*D+K*s*c.a,c.a);}`);
    const shadow = GL.prog(g, vs, `in vec2 q;out vec4 o;uniform sampler2D C;uniform float P,B,T,H;void main(){
      float v=1.-q.y,a;if(B>.5){vec2 r=q*2.-1.;a=smoothstep(1.,.0,length(r));a*=a*P;}
      else{if(q.x<0.||q.x>1.||q.y<0.||q.y>1.)discard;a=textureLod(C,q,mix(1.5,4.8,clamp(v+H,0.,1.))).a*mix(1.,.35,v)*P*smoothstep(0.,.05,q.x)*smoothstep(1.,.95,q.x);}
      o=vec4(vec3(.03,.06,.16)*a,a);}`);
    const leaf = GL.prog(g, vs, `in vec2 q;out vec4 o;uniform sampler2D C;uniform float I,F;uniform vec3 K;void main(){if(q.x<0.||q.y<0.||q.x>1.||q.y>1.)discard;o=texture(C,vec2((q.x+I)/4.,q.y))*vec4(K,1)*F;}`);
    GL.quad(g);
    const need = await Promise.all(items.flatMap(i => [loadImg(`img/${i.id}.webp`), loadImg(`img/${i.id}-n.webp`)]).concat(loadImg('img/petals.webp')));
    items.forEach((i, n) => { i.pic = need[n * 2]; i.tc = GL.tex(g, i.pic, true); i.tn = GL.tex(g, need[n * 2 + 1]); }); const tp = GL.tex(g, need.at(-1), true);
    g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA);
    const box = (p, ox, oy, xx, xy, yx, yy, m = 0) => { g.uniform2f(p.u.R, W, H); g.uniform2f(p.u.O, ox, oy); g.uniform2f(p.u.X, xx, xy); g.uniform2f(p.u.Y, yx, yy); g.uniform1f(p.u.M, m); };
    const go = () => g.drawArrays(g.TRIANGLE_STRIP, 0, 4);

    function render() {
      GL.fit(canvas, g); g.clearColor(0, 0, 0, 0); g.disable(g.SCISSOR_TEST); g.clear(g.COLOR_BUFFER_BIT);
      const e = day.e, up = clamp(e / .1), long = clamp(.42 / (Math.max(e, 0) + .14), .5, 1.7), night = 1 - clamp((e + .02) / .12);
      // shadows stop at the back edge of the table and never pile up on each other
      const k = canvas.height / H; g.enable(g.SCISSOR_TEST); g.scissor(0, 0, canvas.width, Math.max(0, Math.round((H - T) * k))); g.blendEquation(g.MAX);
      g.useProgram(shadow.p); g.uniform1i(shadow.u.C, 0);
      for (const i of items) {
        const x = seenX(i), dx = clamp((x - day.x) / W * 2.1, -1.1, 1.1) * long, dy = .3 * long, b = i.y - i.h * .07, w = i.w * .94;
        GL.use(g, 0, i.tc); g.uniform1f(shadow.u.B, 0); g.uniform1f(shadow.u.H, clamp(i.z / 220) * .8);
        g.uniform1f(shadow.u.P, mix(.5, .16, clamp(i.z / 260)) * mix(.25, 1, up));
        const nz = night; box(shadow, x - w / 2 + i.z * mix(dx, .3, nz), b + i.z * dy * .6, w, 0, i.h * mix(dx, .35, nz), i.h * mix(dy, .3, nz)); go();
        const s = 1 + i.z / 260, cw = i.w * (i.id === 'basket' ? .5 : i.id === 'rose' ? .5 : .84) * s, cx = x - (i.id === 'basket' ? i.w * .2 : 0);
        g.uniform1f(shadow.u.B, 1); g.uniform1f(shadow.u.P, .62 / (s * s)); box(shadow, cx - cw / 2, i.y - i.h * .05 + cw * .13, cw, 0, 0, -cw * .3); go();
      }
      for (const p of petals) { const s = p.s * (1 + p.z / 120), a = clamp(p.life) * .4 / (1 + p.z / 50); g.uniform1f(shadow.u.B, 1); g.uniform1f(shadow.u.P, a); box(shadow, p.x - s / 2, p.y + s * .22, s, 0, 0, -s * .5); go(); }
      g.disable(g.SCISSOR_TEST); g.blendEquation(g.FUNC_ADD);

      const all = [...items, ...petals].sort((a, b) => (a.held ? 1e5 : a.y) - (b.held ? 1e5 : b.y));
      for (const i of all) {
        if (!i.o) {
          const flip = i.z > 0 ? mix(.25, 1, Math.abs(Math.cos(i.f * 1.3))) : .55, c = Math.cos(i.a) * i.s, s = Math.sin(i.a) * i.s, l = sky.light, d = sky.shade;
          const X = [c, s * flip], Y = [s, -c * flip], cx = i.x + cam.x * mix(5, 24, near(i.y)), cy = i.y - i.z - 3;
          g.useProgram(leaf.p); g.uniform1i(leaf.u.C, 0); GL.use(g, 0, tp); g.uniform1f(leaf.u.I, i.k); g.uniform1f(leaf.u.F, clamp(i.life)); g.uniform3f(leaf.u.K, ...l.map((v, n) => Math.min(1.1, d[n] + v * .5)));
          box(leaf, cx - (X[0] + Y[0]) / 2, cy - (X[1] + Y[1]) / 2, ...X, ...Y); go(); continue;
        }
        const x = seenX(i), y = i.y - i.z, c = Math.cos(i.a), s = Math.sin(i.a), pv = i.o.round ? .5 : .04, X = [i.w * c, i.w * s], Y = [i.h * s, -i.h * c];
        const px = x, py = y - i.h * pv;                 // turn round things about their middle, the rest about their foot
        let lx = (day.x - x) / (W * .42), ly = (day.y - (y - i.h * .5)) / (H * .5), lz = .62; if (night > 0) { lx = mix(lx, -.5, night); ly = mix(ly, -.8, night); }
        const n = Math.hypot(lx, ly, lz), seen = [clamp(cam.x * .7 + (x / W - .5) * .5 - i.vx * .0002, -1, 1), clamp(cam.y * .5 - .1, -1, 1)];
        g.useProgram(sprite.p); g.uniform1i(sprite.u.C, 0); g.uniform1i(sprite.u.N, 1); GL.use(g, 0, i.tc); GL.use(g, 1, i.tn);
        g.uniform2f(sprite.u.V, (seen[0] * c + seen[1] * s) * .085, (seen[1] * c - seen[0] * s) * .085); g.uniform3f(sprite.u.L, lx / n, ly / n, lz / n);
        g.uniform3f(sprite.u.K, ...sky.light); g.uniform3f(sprite.u.S, ...sky.shade); g.uniform1f(sprite.u.A, i.a); g.uniform1f(sprite.u.G, i.o.gloss); g.uniform1f(sprite.u.D, 1);
        box(sprite, px - X[0] / 2 - Y[0] * pv, py - X[1] / 2 - Y[1] * pv, ...X, ...Y, .08); go();
      }
    }
    canvas.addEventListener('webglcontextlost', () => { gl = null; hero.classList.remove('gl'); show(); });
    gl = { render }; render(); hero.classList.add('gl');
    // Everything drops onto the table when the page opens.
    if (!calm.matches && !touched) items.forEach((i, n) => { if (!i.fixed) { i.z = (130 + n * 95) * Math.max(u, .6); i.vz = 0; i.a = i.o.round ? .7 : .12 * (n % 2 ? 1 : -1); } });
  }

  let shedAt = 3;
  whileSeen(hero, (dt, t) => {
    clock += dt; const idle = calm.matches ? 0 : 1;
    cam.x = mix(cam.x, look.x * idle + Math.sin(clock * .5) * .22 * idle, ease(4, dt)); cam.y = mix(cam.y, look.y * idle, ease(4, dt));
    if (!day.moved && idle) { drift(clock); paintDay(); }
    if (home > 0) home -= dt; for (let k = 0; k < 2; k++) step(dt / 2);
    if (idle && (shedAt -= dt) < 0) { shedAt = mix(2.5, 5, Math.random()); shed(items[0], 1, .5); }
    h1.style.transform = `translateX(${(-cam.x * 7).toFixed(2)}px)`; show(); gl?.render();
  });

  // Only the painted part of an object can be picked up, not the empty corners around it.
  const hit = (i, x, y) => {
    const px = (x - seenX(i)) / i.w + .5, py = (y - (i.y - i.z - i.h)) / i.h; if (px < 0 || py < 0 || px >= 1 || py >= 1) return false;
    if (!i.map) { const im = i.pic || i.im; if (!im.naturalWidth) return false; const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); try { g.drawImage(im, 0, 0, 64, 64); i.map = g.getImageData(0, 0, 64, 64).data; } catch { return true; } }
    return i.map[((py * 64 | 0) * 64 + (px * 64 | 0)) * 4 + 3] > 60;
  };
  const at = e => { const r = stage.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  const under = (x, y) => items.filter(i => hit(i, x, y)).sort((a, b) => b.y - a.y)[0];
  const onSun = (x, y) => y < T + day.r && Math.hypot(x - day.x, y - day.y) < day.r + 12;
  const moveSun = (x, y) => { day.moved = true; day.x = clamp(x, day.r * .3, W - day.r * .3); day.y = clamp(y, day.r + 8, T + day.r * .3); paintDay(); used(); };
  stage.addEventListener('pointerdown', e => {
    if (e.button || hold) return; const [x, y] = at(e), i = under(x, y);
    if (!i && !onSun(x, y)) return; e.preventDefault(); stage.setPointerCapture(e.pointerId); stage.classList.add('held');
    if (!i) { hold = { sun: true, id: e.pointerId, dx: day.x - x, dy: day.y - y }; say.textContent = 'Drag the sun down for evening.'; return; }
    tell(i); hold = { i, id: e.pointerId, dx: i.x - x, dy: i.y - i.z - y, x: i.x, y: i.y - i.z, sx: x, sy: y, t: performance.now() };
    if (i.fixed) { i.va = 2; shed(i, 0); return; } i.held = true; home = 0;
  });
  stage.addEventListener('pointermove', e => {
    const [x, y] = at(e);
    if (!hold) {
      if (e.pointerType === 'mouse') {
        const i = under(x, y); stage.classList.toggle('can', i ? !i.fixed : onSun(x, y));
        for (const p of petals) if (p.z < 40) { const d = Math.hypot(p.x - x, (p.y - p.z - y) * 1.5); if (d < 70) { p.vx += e.movementX * 9; p.vy += e.movementY * 4; p.vz = 60; p.z += 2; } }  // the mouse stirs up fallen petals
      } return;
    }
    if (e.pointerId !== hold.id) return;
    if (hold.sun) return moveSun(x + hold.dx, y + hold.dy);
    hold.x = x + hold.dx; hold.y = y + hold.dy; hold.far = Math.max(hold.far || 0, Math.hypot(x - hold.sx, y - hold.sy));
  });
  const end = e => {
    if (!hold || e.pointerId !== hold.id) return; const { i } = hold; stage.classList.remove('held');
    if (i && !i.fixed) {
      i.held = false; i.vx = clamp(i.vx, -2200, 2200); i.vy = clamp(i.vy, -900, 900); i.vz = clamp(i.vz, -900, 1100);
      if ((hold.far || 0) < 6 && performance.now() - hold.t < 350 && !calm.matches) { i.vz = 520; i.vx = 0; i.va += 1.4; if (i.id === 'basket' || i.id === 'rose') shed(i, 4); }  // a tap makes it hop
    } hold = null;
  };
  for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) stage.addEventListener(t, end);

  const arrows = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
  for (const i of items) i.el.addEventListener('keydown', e => {
    const d = arrows[e.key]; if (e.key === 'Enter' || e.key === ' ') { tell(i); if (!i.fixed) i.vz = 420; } if (!d || i.fixed) return;
    e.preventDefault(); tell(i); i.vx += d[0] * 170; i.vy += d[1] * 130;
  });
  grab.addEventListener('keydown', e => { const d = arrows[e.key]; if (d) { e.preventDefault(); moveSun(day.x + d[0] * 36, day.y + d[1] * 26); } });
  reset.onclick = () => { home = 1.3; petals.length = 0; if (day.moved) { day.moved = false; clock = 0; if (calm.matches) { drift(0); paintDay(); } } say.textContent = hello; reset.hidden = true; };

  const ro = new ResizeObserver(measure); ro.observe(stage); measure();
  start().catch(e => console.warn('Still life without WebGL:', e));
  return { rectOf: id => { const i = items.find(i => i.id === id), r = stage.getBoundingClientRect(); return { left: r.left + seenX(i) - i.w / 2, top: r.top + i.y - i.z - i.h, width: i.w, height: i.h }; } };
})();

// Send an object from the table to its place in the painting, scrolling along with it.
function fly(id) {
  const { im } = spots[id], pic = im.closest('.work'), goal = () => scrollY + pic.getBoundingClientRect().top - Math.max(24, (innerHeight - pic.offsetHeight) / 2);
  if (calm.matches) { scrollTo(0, goal()); return light(id); }
  const a = table.rectOf(id), c = new Image(), from = scrollY, t0 = performance.now(), T = 1500; c.src = im.src; c.className = 'flying'; c.alt = ''; document.body.append(c);
  const go = t => {
    const p = clamp((t - t0) / T), s = p < .5 ? 4 * p ** 3 : 1 - (2 - 2 * p) ** 3 / 2; scrollTo({ top: mix(from, goal(), s), behavior: 'instant' });
    const b = im.getBoundingClientRect(), k = clamp((p - .1) / .9), q = k * k * (3 - 2 * k), lift = Math.sin(q * Math.PI);
    c.style.width = a.width + 'px'; c.style.transform = `translate(${mix(a.left, b.left, q) + lift * innerWidth * .06}px,${mix(a.top, b.top, q) - lift * 60}px) scale(${mix(1, b.width / a.width, q) * (1 + lift * .18)}) rotate(${lift * -10}deg)`;
    if (p < 1) requestAnimationFrame(go); else { light(id); setTimeout(() => c.remove(), 320); }
  }; requestAnimationFrame(go);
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
  for (const p of document.querySelectorAll('[data-close]')) p.onclick = () => {
    const id = p.dataset.close, small = $(`.pic[data-pic=${id}] img`), fx = .5, fy = .5;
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
