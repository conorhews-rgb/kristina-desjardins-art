"""Turns photos of the paintings into everything the site shows.

  swiftc -O tools/lift.swift -o /tmp/lift        (macOS 14+, lifts objects off their background)
  python3 tools/make_assets.py <photos> img /tmp/lift

<photos> holds bike-a.jpg, sea-a.jpg and sun-a.jpg, the full-size photos from Squarespace.
Writes <painting>.webp, <painting>-s.webp, <object>.webp, <object>-sh.webp (its shadow) and
prints the OBJ table that app.js uses.
"""
import json, os, subprocess, sys, tempfile
import cv2, numpy as np

src, out, lift = sys.argv[1:4]
tmp = tempfile.mkdtemp()

def straighten(f, pts, w, h):
    im = cv2.imread(f'{src}/{f}')
    M = cv2.getPerspectiveTransform(np.float32(pts) * 2500 / 1100, np.float32([[0, 0], [w, 0], [w, h], [0, h]]))
    return cv2.warpPerspective(im, M, (w, h), flags=cv2.INTER_CUBIC)

P = {
    'bike': straighten('bike-a.jpg', [(43, 40), (1065, 43), (1057, 1064), (40, 1054)], 2200, 2200),
    'sea': straighten('sea-a.jpg', [(146, 126), (966, 138), (955, 911), (146, 908)], 1840, 1750),
    'sun': cv2.imread(f'{src}/sun-a.jpg')[6:-6, 6:-6],
}
for k, im in P.items():
    cv2.imwrite(f'{out}/{k}.webp', im, [cv2.IMWRITE_WEBP_QUALITY, 86])
    w = 1200
    cv2.imwrite(f'{out}/{k}-s.webp', cv2.resize(im, (w, round(im.shape[0] * w / im.shape[1])), interpolation=cv2.INTER_AREA), [cv2.IMWRITE_WEBP_QUALITY, 84])

# object: painting, search box, keep polygon (or None), cut polygons, contour smoothing, longest side in px
O = {
    'basket': ('bike', (0, 380, 1240, 1760), [(318, 380), (1240, 380), (1240, 1150), (1090, 1290), (880, 1262), (720, 1385), (668, 1420), (690, 1560), (660, 1640), (560, 1700), (330, 1690), (190, 1620), (120, 1480), (100, 1300), (140, 1090), (200, 960), (222, 900), (232, 850), (228, 790), (240, 720), (262, 655), (300, 628), (298, 590), (318, 520), (318, 430)], [], 3, 1000),
    'apple': ('sun', (1440, 1240, 2180, 1920), None, [], 9, 640),
    'sunflower': ('sun', (0, 1200, 1080, 2414), None, [], 3, 1000),
    'urchin': ('sea', (1090, 620, 1720, 1200), None, [[(1080, 600), (1330, 600), (1330, 690), (1235, 745), (1178, 800), (1150, 860), (1080, 880)]], 3, 600),
    'mussel': ('sea', (790, 760, 1200, 1320), [(790, 760), (1120, 770), (1142, 792), (1143, 830), (1134, 900), (1142, 960), (1128, 1010), (1106, 1070), (1090, 1120), (1074, 1180), (1056, 1228), (1010, 1262), (790, 1320)], [], 3, 560),
    'snail': ('sea', (1010, 1240, 1290, 1480), None, [[(1080, 1400), (1110, 1412), (1150, 1423), (1190, 1423), (1222, 1406), (1250, 1366), (1262, 1330), (1290, 1480), (1080, 1480)]], 3, 280),
    'rose': ('sea', (720, 60, 1460, 840), None, [[(880, 180), (1005, 180), (995, 246), (945, 285), (880, 300)]], 3, 760),
}
table = {}
for name, (pic, (x0, y0, x1, y1), keep, cuts, sm, size) in O.items():
    im = P[pic]; crop = im[y0:y1, x0:x1]; f = f'{tmp}/{name}.png'
    cv2.imwrite(f, crop)
    subprocess.run([lift, f, f'{tmp}/{name}-m'], check=True, stdout=subprocess.DEVNULL)
    m = cv2.resize(cv2.imread(f'{tmp}/{name}-m-1.png', 0), (x1 - x0, y1 - y0))
    off = np.array([x0, y0])
    if keep:
        k = np.zeros_like(m); cv2.fillPoly(k, [np.int32(keep) - off], 255); k = (cv2.GaussianBlur(k, (0, 0), 14, borderType=cv2.BORDER_REPLICATE) > 127).astype('uint8') * 255; m = cv2.min(m, k)
    for c in cuts: cv2.fillPoly(m, [np.int32(c) - off], 0)
    # largest blob only, then smooth the outline and pull it in a touch so no background shows
    m = cv2.copyMakeBorder((m > 127).astype('uint8') * 255, 30, 30, 30, 30, cv2.BORDER_REPLICATE if name == 'sunflower' else cv2.BORDER_CONSTANT)
    n, lab, st, _ = cv2.connectedComponentsWithStats(m)
    m = (lab == 1 + np.argmax(st[1:, 4])).astype('uint8') * 255
    m = cv2.GaussianBlur(m, (0, 0), sm); m = (m > 140).astype('uint8') * 255
    m = cv2.erode(m, np.ones((3, 3)), iterations=1); m = cv2.GaussianBlur(m, (0, 0), 1.1)[30:-30, 30:-30]
    ys, xs = np.where(m > 8); a, b, c, d = xs.min(), ys.min(), xs.max() + 1, ys.max() + 1
    rgba = np.dstack([crop, m])[b:d, a:c]
    s = min(1, size / max(rgba.shape[:2])); rgba = cv2.resize(rgba, None, fx=s, fy=s, interpolation=cv2.INTER_AREA)
    cv2.imwrite(f'{out}/{name}.webp', rgba, [cv2.IMWRITE_WEBP_QUALITY, 88])
    # shadow: the outline laid down on the table, falling to the right
    al = cv2.resize(rgba[..., 3], None, fx=240 / rgba.shape[1], fy=240 / rgba.shape[1]); h, w = al.shape
    pad, sy, sh = 24, .34, .5; H, W = int(h * sy) + 2 * pad, int(w + h * sh) + 2 * pad
    M = np.float32([[1, -sh, pad + sh * h], [0, sy, pad]])
    S = cv2.GaussianBlur(cv2.warpAffine(al, M, (W, H)), (0, 0), 6)
    cv2.imwrite(f'{out}/{name}-sh.webp', np.dstack([np.full_like(S, 24), np.full_like(S, 20), np.full_like(S, 12), S]), [cv2.IMWRITE_WEBP_QUALITY, 70])
    ph, pw = im.shape[:2]; r = lambda v: round(float(v), 2)
    table[name] = dict(pic=pic, ar=r(rgba.shape[1] / rgba.shape[0]), box=[r(100 * (x0 + a) / pw), r(100 * (y0 + b) / ph), r(100 * (c - a) / pw), r(100 * (d - b) / ph)], sh=[r(100 * W / w), r(-100 * pad / w), r(-100 * pad / H)])
a = cv2.imread(f'{out}/apple.webp', -1); q = max(a.shape[:2]); t = np.zeros((q, q, 4), 'uint8'); o = (q - a.shape[0]) // 2; t[o:o + a.shape[0], :a.shape[1]] = a
cv2.imwrite(f'{out}/icon.png', cv2.resize(t, (96, 96), interpolation=cv2.INTER_AREA))
print(json.dumps(table, indent=1).replace('\n  ', ' ').replace('\n   ', ' '))
