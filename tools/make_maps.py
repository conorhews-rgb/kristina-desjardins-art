"""Extra maps that light the objects on the table and spin the bicycle wheel. Run after make_assets.py.

  python3 tools/make_maps.py img

<object>-n.webp   surface of each cut-out: slope left/right, slope up/down, height
bike-m.webp       what sits in front of the wheel (blue; red and green are unused)
wheel.webp        the inside of the yellow bicycle's wheel with the spokes painted out
petals.webp       four loose petals cut from her flowers
"""
import sys
import cv2, numpy as np

D = sys.argv[1]
load = lambda n: cv2.imread(f'{D}/{n}.webp', cv2.IMREAD_UNCHANGED)
save = lambda n, im, q=90: cv2.imwrite(f'{D}/{n}.webp', im, [cv2.IMWRITE_WEBP_QUALITY, q])
poly = lambda shape, *ps: cv2.fillPoly(np.zeros(shape[:2], 'float32'), [np.int32(p) for p in ps], 1.0)

# ---- cut-outs: puff each outline up like a cushion, then add the painted detail on top ----
detail = dict(basket=.3, apple=.1, sunflower=.32, urchin=.42, mussel=.25, snail=.4, rose=.26)
for n, k in detail.items():
    im = load(n); s = 256 / max(im.shape[:2])
    a = cv2.resize(im[..., 3], None, fx=s, fy=s, interpolation=cv2.INTER_AREA) / 255.
    a = np.pad(a, 1, mode='edge' if n == 'sunflower' else 'constant'); inside = a > .5
    h = np.zeros_like(a, 'float32'); c = 1 / 256
    for _ in range(2600):                                # relax to a dome
        p = np.pad(h, 1, mode='edge')
        h = np.where(inside, (p[:-2, 1:-1] + p[2:, 1:-1] + p[1:-1, :-2] + p[1:-1, 2:]) / 4 + c, 0)
    h = np.sqrt(np.clip(h, 0, None)); h = (h / h.max())[1:-1, 1:-1].astype('float32')
    H, W = im.shape[0] // 2, im.shape[1] // 2
    h = cv2.GaussianBlur(cv2.resize(h, (W, H), interpolation=cv2.INTER_CUBIC), (0, 0), 3)
    L = cv2.cvtColor(cv2.resize(im[..., :3], (W, H), interpolation=cv2.INTER_AREA), cv2.COLOR_BGR2GRAY).astype('float32') / 255
    d = cv2.GaussianBlur(L, (0, 0), 1.6) - cv2.GaussianBlur(L, (0, 0), 12)
    f = h * max(W, H) * .30 + d * k * 34
    nx, ny = -cv2.Sobel(f, cv2.CV_32F, 1, 0, ksize=3) / 8, -cv2.Sobel(f, cv2.CV_32F, 0, 1, ksize=3) / 8
    z = 1 / np.sqrt(nx * nx + ny * ny + 1)
    e = lambda v: np.clip(127.5 + 127.5 * v, 0, 255)
    save(n + '-n', np.dstack([np.clip(h * 255, 0, 255), e(ny * z), e(nx * z)]).astype('uint8'), 88)

# ---- paintings ----
def maps(n, depth, sway=None, front=None):
    h, w = depth.shape; z = lambda m, s: cv2.GaussianBlur(np.zeros_like(depth) if m is None else m, (0, 0), s)
    m = np.dstack([z(front, 1.5), z(sway, 26), z(depth, 38)]) * 255
    s = 1100 / w; save(n + '-m', cv2.resize(np.clip(m, 0, 255).astype('uint8'), None, fx=s, fy=s, interpolation=cv2.INTER_AREA), 90)
def lay(d, m, v): return d * (1 - m) + v * m

bike = load('bike')[..., :3]; sh = bike.shape; Y = np.linspace(0, 1, sh[0], dtype='float32')[:, None] * np.ones(sh[1], 'float32')
flowersL = [(0, 520), (240, 440), (560, 450), (700, 560), (900, 620), (1090, 800), (1190, 1120), (1080, 1290), (800, 1370), (690, 1390), (620, 1180), (520, 960), (300, 900), (0, 900)]
flowersC = [(950, 520), (1100, 400), (1350, 330), (1560, 380), (1680, 560), (1780, 800), (1700, 960), (1560, 980), (1500, 760), (1400, 680), (1250, 700), (1050, 780), (930, 700)]
flowersR = [(1640, 480), (1800, 260), (2100, 250), (2199, 500), (2199, 720), (2050, 640), (1830, 640), (1700, 700)]
d = np.clip((Y - .45) * .9, 0, .5) + .08
d = lay(d, poly(sh, [(1500, 900), (2199, 1050), (2199, 2199), (1500, 2199)]), .42)
d = lay(d, poly(sh, flowersR, [(1780, 580), (2199, 600), (2199, 1040), (1900, 1030)]), .38)
d = lay(d, poly(sh, flowersC, [(1130, 680), (1500, 660), (1640, 1050), (1480, 1270), (1160, 1200)]), .55)
wheel = np.zeros(sh[:2], 'float32'); cv2.ellipse(wheel, (1380, 1955), (610, 660), 0, 0, 360, 1.0, -1); d = lay(d, wheel, .72)
d = lay(d, poly(sh, flowersL, [(0, 880), (300, 880), (560, 980), (690, 1300), (660, 1640), (400, 1700), (0, 1600)]), 1.)
d = lay(d, poly(sh, [(0, 1560), (560, 1800), (840, 2199), (0, 2199)]), .95)
fork = [(1225, 1300), (1252, 1418), (1284, 1536), (1321, 1643), (1364, 1782), (1402, 1905), (1463, 1889), (1441, 1793), (1388, 1664), (1334, 1546), (1313, 1429), (1291, 1300)]
front = poly(sh, fork, [(1338, 1896), (1475, 1886), (1475, 2010), (1338, 2006), (1300, 1985), (1210, 1935), (1214, 1915)], [(850, 1735), (1345, 1886), (1345, 1965), (1210, 1935), (930, 1816), (850, 1775)])
sway = np.clip(poly(sh, flowersL) + poly(sh, flowersC) + poly(sh, flowersR), 0, 1); sway = np.maximum(sway, .45 * (Y < .2))
maps('bike', d, sway, front)

# paint the spokes out of the wheel
rim = np.zeros(sh[:2], 'uint8'); cv2.ellipse(rim, (1380, 1955), (462, 502), 0, 0, 360, 255, -1); rim[front > .5] = 0
g = cv2.cvtColor(bike, cv2.COLOR_BGR2GRAY)
hat = cv2.morphologyEx(g, cv2.MORPH_TOPHAT, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (21, 21)))
m = ((hat > 22) & (rim > 0)).astype('uint8') * 255
lines = np.zeros_like(m)                                 # keep only long thin marks, at any angle
for a in range(0, 180, 6):
    k = np.zeros((41, 41), 'uint8'); t = np.deg2rad(a); q = np.int32([20 * np.cos(t), 20 * np.sin(t)])
    cv2.line(k, tuple(int(v) for v in 20 - q), tuple(int(v) for v in 20 + q), 1, 1); lines |= cv2.morphologyEx(m, cv2.MORPH_OPEN, k)
m = cv2.dilate(lines, np.ones((9, 9))) & rim
x0, y0, x1, y1 = 880, 1420, 1880, 2200
clean = cv2.inpaint(bike[y0:y1, x0:x1], m[y0:y1, x0:x1], 7, cv2.INPAINT_TELEA)
save('wheel', clean, 84)


# ---- petals ----
sea = load('sea')[..., :3]
spots = [(sea, 1000, 560, 110, -8), (sea, 1222, 560, 104, 10), (bike, 600, 900, 130, 0), (bike, 640, 1000, 130, 30)]
atlas = np.zeros((128, 512, 4), 'uint8')
for i, (im, x, y, s, turn) in enumerate(spots):
    c = cv2.resize(im[y:y + s, x:x + s], (128, 128), interpolation=cv2.INTER_AREA)
    t = np.linspace(0, 2 * np.pi, 80); w = 44 * (1 + .28 * np.sin(t)); p = np.stack([64 + w * np.cos(t) * (1 - .1 * i), 66 - 54 * np.sin(t) + 7 * np.cos(2 * t)], 1)
    p[:, 1] += np.where(np.abs(t - np.pi / 2) < .35, 9 * np.cos((t - np.pi / 2) * 4.4), 0)
    M = cv2.getRotationMatrix2D((64, 64), turn, 1); a = cv2.GaussianBlur(poly((128, 128), p) * 255, (0, 0), 1.2)
    atlas[:, i * 128:(i + 1) * 128] = np.dstack([c, cv2.warpAffine(a, M, (128, 128))])
save('petals', atlas)
