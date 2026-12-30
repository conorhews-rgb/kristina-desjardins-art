// What each painting does when you play with it. Uses the helpers at the top of app.js.
// Left alone, every canvas shows the painting exactly as she painted it.

const VS = `in vec2 a;out vec2 q;void main(){q=vec2(a.x,1.-a.y);gl_Position=vec4(a*2.-1.,0,1);}`;
const HEAD = `in vec2 q;out vec4 o;uniform sampler2D C,M;uniform vec2 V,P;uniform float t,Z;
  // look around: near things slide further than far ones. Z crops a hair off the edges so no gap shows.
  vec2 around(vec2 p){p=(p-.5)*(1.-Z*.05)+.5;vec2 b=p;for(int i=0;i<6;i++)p=b-V*(texture(M,p).r-.5)*.045;return p;}`;

async function painting(id, frag, extra, setup) {
  const pic = $(`.pic[data-pic=${id}]`), fig = pic.closest('figure'), c = document.createElement('canvas'), g = GL.open(c);
  const s = { pic, g, c, x: .5, y: .5, dx: 0, dy: 0, over: false, down: false, dark: 0, v: [0, 0], z: 0, t: 0, frame() {}, uniforms() {} };
  const put = e => { const r = pic.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height; s.dx = x - s.x; s.dy = y - s.y; s.x = x; s.y = y; };
  pic.addEventListener('pointerenter', e => { put(e); s.dx = s.dy = 0; s.over = true; });
  pic.addEventListener('pointerleave', () => { s.over = false; s.dx = s.dy = 0; });
  pic.addEventListener('pointermove', e => { put(e); s.move?.(e); });
  pic.addEventListener('pointerdown', e => { put(e); s.dx = s.dy = 0; s.down = true; s.over = true; s.press?.(e); });
  for (const k of ['pointerup', 'pointercancel']) addEventListener(k, e => { if (s.down) { s.down = false; s.release?.(e); if (e.pointerType !== 'mouse') s.over = false; } });

  // The frame leans toward you as you look around it, and swings flat as it scrolls into view.
  let lx = 0, ly = 0; const side = pic.closest('.flip') ? -1 : 1;
  const lean = dt => {
    const r = fig.parentElement.getBoundingClientRect(), off = calm.matches ? 0 : clamp((r.top + r.height / 2 - innerHeight / 2) / innerHeight, -1, 1), far = Math.sign(off) * Math.max(0, Math.abs(off) - .12);
    const on = s.over && !calm.matches; lx = mix(lx, on ? (s.x - .5) * 7 : 0, ease(6, dt)); ly = mix(ly, on ? (s.y - .5) * -6 : 0, ease(6, dt));
    fig.style.transform = `perspective(1500px) rotateX(${(ly + far * -7).toFixed(2)}deg) rotateY(${(lx + far * 15 * side).toFixed(2)}deg)`;
    fig.style.boxShadow = `${(14 - lx * 2.4).toFixed(1)}px ${(18 + ly * 2.4).toFixed(1)}px 34px -8px #14211f4d,2px 3px 6px #14211f33`;
  };
  if (!g) { whileSeen(fig, lean); return; }
  const names = [`${id}-s`, `${id}-m`, ...extra], im = await Promise.all(names.map(n => loadImg(`img/${n}.webp`)));
  const p = GL.prog(g, VS, HEAD + frag); GL.quad(g); g.useProgram(p.p); s.u = p.u;
  // Upload everything before assigning slots, because uploading takes over the current slot.
  im.map((m, n) => GL.tex(g, m, n === 0)).forEach((t, n) => GL.use(g, n, t)); g.uniform1i(p.u.C, 0); g.uniform1i(p.u.M, 1); if (p.u.W) g.uniform1i(p.u.W, 2);
  setup(s); c.className = 'live'; $('img', pic).after(c);
  c.addEventListener('webglcontextlost', () => c.remove());
  whileSeen(fig, dt => {
    s.t += dt; lean(dt);
    // hold still while an object is lit up, so the highlight lines up
    const still = pic.classList.contains('lit') || calm.matches, k = ease(5, dt), idle = still ? 0 : .3;
    s.v[0] = mix(s.v[0], still ? 0 : s.over ? (s.x - .5) * 2 : Math.sin(s.t * .45) * idle, k); s.v[1] = mix(s.v[1], still ? 0 : s.over ? (s.y - .5) * 1.6 : Math.cos(s.t * .37) * idle * .6, k);
    s.z = Math.max(Math.abs(s.v[0]), Math.abs(s.v[1])); s.still = still;
    s.frame(dt); GL.fit(c, g, 1.75); g.useProgram(p.p);
    g.uniform2f(p.u.V, s.v[0], s.v[1]); g.uniform1f(p.u.Z, s.z); if (p.u.t) g.uniform1f(p.u.t, s.t); if (p.u.P) g.uniform2f(p.u.P, s.x, s.y);
    s.uniforms(); g.drawArrays(g.TRIANGLE_STRIP, 0, 4); s.dx *= .6; s.dy *= .6;
  });
}
const failed = e => console.warn('Painting without motion:', e);

/* ---------- Whimsical Blooms: the wheel spins, the flowers rustle ---------- */
painting('bike', `uniform sampler2D W;uniform float w,B,S,A;
  float spokes(vec2 e,float r,float g){float th=atan(e.y,e.x)-g,s=asin(min(1.,.055/r))-.055,m=0.;   // each spoke leaves the side of the hub, so it is a straight line that just misses the middle
   
    for(int i=0;i<2;i++){float k=(th+(i==0?s:-s))*2.5465+(i==0?.0:.5);m=max(m,smoothstep(.0125,.006,abs(fract(k)-.5)/2.5465*r));}return m;}
  void main(){vec2 p=around(q);float m=texture(M,p).g;vec2 d=p-P;
    p+=m*(.0022+.006*w)*vec2(sin(t*1.5+p.y*19.+p.x*13.),.6*sin(t*1.9+p.x*23.));p+=m*w*.02*normalize(d+1e-4)*exp(-dot(d,d)*60.);
    vec4 c=texture(C,p);vec2 e=(p*2200.-vec2(1380.,1955.))/vec2(475.,515.);float r=length(e);
    float k=S*smoothstep(.968,.955,r)*smoothstep(.06,.075,r)*(1.-texture(M,p).b);
    if(k>.001){vec3 n=texture(W,(p*2200.-vec2(880.,1420.))/vec2(1000.,780.)).rgb;float h=0.;for(int i=0;i<8;i++)h+=spokes(e,r,A-B*float(i)/8.);h/=8.;
      c.rgb=mix(c.rgb,mix(n,mix(vec3(.86,.83,.78),vec3(.58,.54,.5),smoothstep(-.4,.6,e.y)),h*.92),k);}
    o=vec4(c.rgb,1);}`, ['wheel'], s => {
  let ang = 0, speed = 0, show = 0, wind = 0, last = scrollY, grip = null;
  const angle = () => Math.atan2((s.y * 2200 - 1955) / 515, (s.x * 2200 - 1380) / 475), inside = () => Math.hypot((s.x * 2200 - 1380) / 610, (s.y * 2200 - 1955) / 660) < 1;
  const spin = v => { speed = clamp(speed + v, -26, 26); };
  s.press = () => { if (inside()) { grip = { a: angle(), t: performance.now(), go: 0 }; } };
  s.move = () => { s.pic.style.cursor = inside() ? 'grab' : ''; if (grip) { let d = angle() - grip.a; d = Math.atan2(Math.sin(d), Math.cos(d)); const n = performance.now(), v = d / Math.max((n - grip.t) / 1000, .008); grip.go += Math.abs(d); ang += d; speed = mix(speed, clamp(v, -26, 26), .4); show = Math.max(show, .9); grip.a = angle(); grip.t = n; } };
  s.release = e => { if (grip && grip.go < .05 && e.type === 'pointerup') spin(11); grip = null; };
  $('[data-play=bike]').onclick = () => { spin(15); wind = 1; };
  s.frame = dt => {
    const dy = scrollY - last; last = scrollY; if (!calm.matches && !s.still) speed = clamp(speed + clamp(dy, -60, 60) * .018, -26, 26);   // it rolls as you scroll past
    if (!grip) { speed *= Math.exp(-.42 * dt); if (Math.abs(speed) < .25) speed *= Math.exp(-4 * dt); ang += speed * dt; }
    show = mix(show, s.still ? 0 : grip || Math.abs(speed) > .3 ? 1 : 0, ease(s.still ? 9 : 3.5, dt)); s.blur = speed * Math.max(dt, .012) * .9;
    wind = mix(wind, clamp(Math.hypot(s.dx, s.dy) * 38), ease(wind > .3 ? 1.6 : 6, dt));
  };
  s.uniforms = () => { const { g, u } = s; g.uniform1f(u.w, s.still ? 0 : wind); g.uniform1f(u.B, s.blur); g.uniform1f(u.S, show < .004 ? 0 : show); g.uniform1f(u.A, ang); };
}).catch(failed);

/* ---------- Vibrant Sunflower and Apple: the flowers turn to follow you, and you carry the light ---------- */
painting('sun', `uniform vec2 F[3];uniform float D,Q;
  float l(vec2 p){return dot(textureLod(C,p,1.2).rgb,vec3(.33));}
  void main(){vec2 p=around(q);float sh=0.;vec3 f[3]=vec3[3](vec3(.122,.775,.34),vec3(.50,.137,.185),vec3(.865,.157,.215));
    for(int i=0;i<3;i++){vec2 d=(p-f[i].xy)/f[i].z;float w=max(0.,1.-dot(d,d));w*=w;p-=F[i]*w*f[i].z*.21*Q;sh+=dot(d,F[i])*w*1.5*Q;}
    vec3 c=texture(C,p).rgb;c*=1.+clamp(sh,-.3,.42);
    if(D>.001){vec2 a=vec2(.0022,0);vec2 n=vec2(l(p-a.xy)-l(p+a.xy),l(p-a.yx)-l(p+a.yx));vec2 d=P-q;float r=dot(d,d),z=exp(-r*7.5),e=dot(n,normalize(d+1e-4));
      vec3 lit=c*(vec3(.23,.25,.34)+z*vec3(1.22,1.0,.74))*(1.+clamp(e*5.,-.3,.6)*z)+vec3(1.,.8,.45)*pow(clamp(e*2.6,0.,1.),2.)*z*.35;c=mix(c,lit,D);}
    o=vec4(c,1);}`, [], s => {
  const heads = [[.122, .775], [.5, .137], [.865, .157]], turn = heads.map(() => [0, 0]); let auto = 0, dark = 0, q = 0, fresh = 0; const flat = new Float32Array(6);
  $('[data-play=sun]').onclick = () => { auto = 7; };
  s.move = () => { fresh = 2.4; };
  s.frame = dt => {
    fresh -= dt; if (auto > 0 && !s.over) { auto -= dt; const a = (7 - auto) * 1.15 - 2.4; s.x = .5 + Math.cos(a) * .42; s.y = .48 + Math.sin(a * 1.3) * .36; }
    const lamp = !s.still && (s.over || auto > 0); dark = mix(dark, lamp ? .86 : 0, ease(lamp ? 4 : 2.4, dt)); q = mix(q, s.still ? 0 : 1, ease(6, dt));
    heads.forEach(([hx, hy], n) => {
      let x = s.x - hx, y = s.y - hy; if (!lamp) { x = Math.sin(s.t * .6 + n * 1.1) * .4 + look.x * .35; y = Math.cos(s.t * .47 + n) * .22 + look.y * .2; }
      const l = Math.max(1, Math.hypot(x, y) / .55) * .55; turn[n][0] = mix(turn[n][0], x / l, ease(3 - n * .5, dt)); turn[n][1] = mix(turn[n][1], y / l, ease(3 - n * .5, dt)); flat.set(turn[n], n * 2);
    });
  };
  s.uniforms = () => { s.g.uniform2fv(s.u.F, flat); s.g.uniform1f(s.u.D, dark < .004 ? 0 : dark); s.g.uniform1f(s.u.Q, q); };
}).catch(failed);

/* ---------- Sea Side Finds: a layer of clear water that ripples, and waves that wash over ---------- */
painting('sea', `uniform sampler2D W;uniform float F,G,Q;
  float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}
  float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
  float web(vec2 p){float a=0.;for(int i=0;i<3;i++){p+=vec2(sin(p.y*1.7+t*.5),cos(p.x*1.5-t*.42))*.7;a+=1./(1.+22.*abs(sin(p.x+cos(p.y*1.3))));p=p*1.35+3.1;}return a/3.;}
  void main(){vec2 w=texture(W,q).rg;w/=1.+length(w)*1.4;float s=(q.x+(1.-q.y))*.5+(n(vec2((q.x-q.y)*4.,t*.12))-.5)*.13+(n(q*17.+t*.2)-.5)*.022;
    float wet=smoothstep(F,F-.05,s),ahead=F-s;
    vec2 p=around(q)+(w*.075+wet*G*.006*vec2(sin(q.y*30.+t*2.6),cos(q.x*26.+t*2.2)))*Q;vec3 c=texture(C,p).rgb;
    float up=dot(w,vec2(-.6,-.8));c+=vec3(.82,.95,1.)*(smoothstep(.03,.4,up)*.5-smoothstep(.03,.4,-up)*.2)*Q;
    float u=web(q*8.+w*3.);c+=vec3(.6,.85,.9)*u*u*(.05+wet*G*.55)*Q;
    c=mix(c,c*vec3(.74,.96,1.)+vec3(.0,.035,.05),wet*G*.8*Q);
    vec2 z=q*15.+w*5.+vec2(n(q*9.+t*.25),n(q*9.+7.-t*.2))*1.6;float f1=n(z),f2=n(z*2.1+4.),lace=max(smoothstep(.84,.97,1.-abs(2.*f1-1.)),.75*smoothstep(.86,.98,1.-abs(2.*f2-1.)));
    float edge=smoothstep(-.003,.004,ahead)*smoothstep(.034+.03*f2,.006,ahead),tail=smoothstep(0.,.02,ahead)*exp(-max(ahead,0.)*6.)*lace;
    c=mix(c,vec3(.97,1.,.99),clamp(edge*(.62+.3*f1)+tail*.8,0.,.93)*G*Q);
    o=vec4(c,1);}`, [], s => {
  const X = 150, Y = 143, { g } = s; let a = new Float32Array(X * Y), b = new Float32Array(X * Y), next = 2.5, wave = -1, q = 0; const nrm = new Float32Array(X * Y * 2);
  const wt = g.createTexture(); g.activeTexture(g.TEXTURE2); g.bindTexture(g.TEXTURE_2D, wt);
  for (const [k, v] of [[g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE], [g.TEXTURE_MIN_FILTER, g.LINEAR], [g.TEXTURE_MAG_FILTER, g.LINEAR]]) g.texParameteri(g.TEXTURE_2D, k, v);
  g.texImage2D(g.TEXTURE_2D, 0, g.RG16F, X, Y, 0, g.RG, g.FLOAT, nrm);
  const poke = (x, y, r, f) => { const cx = x * X, cy = y * Y; for (let j = Math.max(1, cy - r | 0); j < Math.min(Y - 1, cy + r + 1); j++) for (let i = Math.max(1, cx - r | 0); i < Math.min(X - 1, cx + r + 1); i++) { const d = Math.hypot(i - cx, j - cy) / r; if (d < 1) a[j * X + i] -= f * (1 - d * d); } };
  s.move = () => { const d = Math.hypot(s.dx, s.dy), n = clamp(Math.ceil(d * 60), 1, 12), f = clamp(d * 12, .05, .42); for (let k = 0; k < n; k++) poke(s.x - s.dx * k / n, s.y - s.dy * k / n, 4, f / Math.sqrt(n)); };
  s.press = () => poke(s.x, s.y, 6, .8);
  $('[data-play=sea]').onclick = () => { wave = 0; };
  let due = 0, sleep = 3.5, front = -.3, amount = 0;
  s.frame = dt => {
    q = mix(q, s.still ? 0 : 1, ease(6, dt));
    if (!calm.matches) { if ((next -= dt) < 0) { next = mix(1.6, 4, Math.random()); poke(Math.random(), Math.random(), 4, .45); } if (wave < 0 && (sleep -= dt) < 0) { wave = 0; } }
    if (wave >= 0) {                                     // in fast, a pause, then it drains away
      wave += dt; const inn = clamp(wave / 2.6), out = clamp((wave - 3.2) / 4.6); front = -.12 + (1 - (1 - inn) ** 2.4) * 1.0 - out * out * (3 - 2 * out) * 1.05; amount = clamp(wave * 3) * clamp((7.9 - wave) * 1.4);
      if (inn < 1) for (let k = 0; k < 3; k++) { const m = Math.random() * 2 - 1, x = front + m * .5, y = 1 - front + m * .5; if (x > 0 && x < 1 && y > 0 && y < 1) poke(x, y, 5, .16); }
      if (wave > 7.9) { wave = -1; sleep = 9; amount = 0; front = -.3; }
    }
    due = Math.min(due + dt * 120, 5); for (; due >= 1; due--) { for (let j = 1; j < Y - 1; j++) for (let i = 1, n = j * X + 1; i < X - 1; i++, n++) b[n] = ((a[n - 1] + a[n + 1] + a[n - X] + a[n + X]) * .5 - b[n]) * .985; [a, b] = [b, a]; }
    for (let j = 1; j < Y - 1; j++) for (let i = 1, n = j * X + 1; i < X - 1; i++, n++) { nrm[n * 2] = a[n + 1] - a[n - 1]; nrm[n * 2 + 1] = a[n + X] - a[n - X]; }
    g.activeTexture(g.TEXTURE2); g.bindTexture(g.TEXTURE_2D, wt); g.texSubImage2D(g.TEXTURE_2D, 0, 0, 0, X, Y, g.RG, g.FLOAT, nrm);
  };
  s.uniforms = () => { g.uniform1i(s.u.W, 2); g.uniform1f(s.u.F, front); g.uniform1f(s.u.G, amount); g.uniform1f(s.u.Q, q); };
}).catch(failed);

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
