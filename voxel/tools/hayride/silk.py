"""Silk, as tube web spiders lay it: three grey pictures, white where there is a thread.

  collar  four rows, each the silk round one hole laid out flat: across is once
          round it, down is from its rim outwards. A felt at the rim, an uneven
          net over that, and fans of threads that gather into the lines they lie
          in wait at. `fans` says where those leave it: the ride carries them on
          across the wall (ride-culvert.js has the same two lines). The last two
          are coarser, for holes no wider than a thumb.
  wisps   what blows about and is never swept up; it repeats both ways
  lace    the net by itself; it repeats both ways
"""
import numpy as np
from PIL import Image, ImageDraw

OVER, MANY, COARSE = 3, (11, 13, 7, 6), (1.15, 1.15, 1.9, 2.1)


def fans(row):
    """Where the lines leave the net round a hole: how far round (0 to 1), and how far out they are gathered into one (0 to 1)."""
    i = np.arange(MANY[row]); return ((i + .5 + .34 * np.sin(i * 2.4 + row * 1.7)) / MANY[row]) % 1, .52 + .16 * np.sin(i * 1.7 + row * 2.3)


class Sheet:
    """Something to draw on that closes up on itself, across and (if `both`) down."""
    def __init__(self, w, h, both=True): self.w, self.h, self.both, self.lines = w, h, both, []
    def line(self, pts, wide, tone):
        self.lines.append((float(np.mean(tone)), np.asarray(pts, float), wide, tone))
    def curve(self, pts, wide, tone, n=14):
        from scipy.interpolate import CubicSpline
        p = np.asarray(pts, float); t = np.r_[0, np.cumsum(np.maximum(1e-6, np.linalg.norm(np.diff(p, axis=0), axis=1)))]; self.line(CubicSpline(t / t[-1], p)(np.linspace(0, 1, n)) if len(p) > 2 else p, wide, tone)
    def dot(self, x, y, r, tone): self.lines.append((tone, np.array([[x, y]], float), r, tone))
    def picture(self):
        im = Image.new("L", (self.w * OVER, self.h * OVER), 0); d = ImageDraw.Draw(im)
        for _, p, wide, tone in sorted(self.lines, key=lambda l: l[0]):
            for ox in (-self.w, 0, self.w):
                if p[:, 0].max() + ox < -4 or p[:, 0].min() + ox > self.w + 4: continue
                for oy in ((-self.h, 0, self.h) if self.both else (0,)):
                    if p[:, 1].max() + oy < -4 or p[:, 1].min() + oy > self.h + 4: continue
                    q = (p + [ox, oy]) * OVER
                    if len(q) == 1: r = wide * OVER; d.ellipse([q[0, 0] - r, q[0, 1] - r, q[0, 0] + r, q[0, 1] + r], fill=int(255 * tone)); continue
                    n = len(q) - 1; w = np.broadcast_to(np.interp(np.linspace(0, 1, n), np.linspace(0, 1, np.size(wide)), np.atleast_1d(wide)), n); c = np.interp(np.linspace(0, 1, n), np.linspace(0, 1, np.size(tone)), np.atleast_1d(tone))
                    for k in range(n): d.line([tuple(q[k]), tuple(q[k + 1])], fill=int(255 * min(1, c[k])), width=max(1, int(round(w[k] * OVER))))
        return np.asarray(im.resize((self.w, self.h), Image.BOX)).astype(np.float32) / 255


def cells(r, pts, w, h, both):
    """The edges between the cells round a set of places, as if it went on for ever."""
    from scipy.spatial import Voronoi
    P = np.concatenate([pts + [i * w, j * h] for i in (-1, 0, 1) for j in ((-1, 0, 1) if both else (0,))]); v = Voronoi(P); seen = set()
    for a, b in v.ridge_vertices:
        if a < 0 or b < 0: continue
        p, q = v.vertices[a], v.vertices[b]; m = (p + q) / 2
        if not (0 <= m[0] < w and (not both or 0 <= m[1] < h)): continue
        yield p, q


def bowed(r, p, q, much): d = q - p; return [p, (p + q) / 2 + np.array([-d[1], d[0]]) * r.normal() * much, q]


def collar(row, w=1024, h=256):
    r = np.random.default_rng(40 + row); s = Sheet(w, h, False); X, Y = fans(row); X, Y = X * w, Y * h; n = len(X); k = COARSE[row]; k2 = k * k
    # the felt at the rim: short threads every way, mostly round it
    for _ in range(int(1100 / k)): x, y = r.random() * w, abs(r.normal()) * 15 * k ** .5 - 3; a = r.normal() * .75 + (np.pi if r.random() < .5 else 0); l = r.uniform(8, 34) * k; d = np.array([np.cos(a), np.sin(a) * .8]); p = np.array([x, y]); s.curve([p, p + d * l * .5 + r.normal(size=2) * 3 * k, p + d * l], .55 * k, r.uniform(.30, .75), 6)
    # the net: cells that grow, and give out, on the way outwards
    m = int(330 / k2 * 1.2); y = h * .74 * r.random(m) ** 1.75; pts = np.c_[r.random(m) * w, y]
    for p, q in cells(r, pts, w, h, False):
        l = np.hypot(*(q - p)); m = (p[1] + q[1]) / 2 / h
        if l > 90 * k or m < -.03 or m > .8 or r.random() > 1.05 - .95 * m: continue
        s.curve(bowed(r, p, q, .09), r.uniform(.85, 1.55) * (1.1 - .4 * m) * k, r.uniform(.6, 1.) * (1 - .4 * m), 7)
        if r.random() < .22: s.dot(*p, r.uniform(.8, 1.7) * k ** .7, r.uniform(.6, 1))
    # a finer one under it
    m = int(620 / k2); pts = np.c_[r.random(m) * w, h * .46 * r.random(m) ** 1.5]
    for p, q in cells(r, pts, w, h, False):
        if np.hypot(*(q - p)) < 50 * k and r.random() < .72: s.line([p, q], .5 * k, r.uniform(.22, .5))
    # the fans: threads that spring from all over the rim and come together
    ends = []
    for i in range(n):
        top = np.array([X[i], Y[i]]); many = r.integers(5, 9) if k < 1.5 else r.integers(3, 6); wide = r.uniform(26, 58) * k ** .6; feet = np.sort(r.uniform(-1, 1, many)); rows = []
        for f in feet:
            a = np.array([X[i] + f * wide, r.uniform(0, 30)]); m = top + (a - top) * np.array([.36, .52]); rows.append((a, m)); s.curve([a, a + (m - a) * .5 + r.normal(size=2) * 2.5, m, top], np.array([.9, 1.0, 1.35]) * k, r.uniform(.72, 1.), 12)
        at = lambda j, t, rows=rows, top=top: (lambda a, m: a + (m - a) * min(1, t * 2) if t < .5 else m + (top - m) * (t * 2 - 1))(*rows[j])
        for j in range(many - 1):
            for t in np.sort(r.uniform(.05, .85, r.integers(2, 5))): p, q = at(j, t), at(j + 1, t + r.normal() * .06); s.curve([p, (p + q) / 2 - [0, 3 * (1 - t)], q], .8 * k, r.uniform(.45, .85), 5)
        for j in range(r.integers(1, 4)): e = top + np.array([r.normal() * 9 * j, h - top[1] + 2]); s.curve([top - [0, 6], top + (e - top) * .5 + [r.normal() * 1.5, 0], e], np.array([1.6, 1.3, 1.1]) * (1 if j == 0 else .6) * k, np.array([1., .95, .8]) * (1 if j == 0 else .6), 10)
        s.dot(*top, 1.6 * k ** .7, .95); ends.append(at)
    # and what is slung between one and the next, sagging towards the rim
    for i in range(n):
        gap = (X[(i + 1) % n] - X[i]) % w
        for t in np.sort(r.uniform(.25, 1., r.integers(2, 5))): a = ends[i](-1, t); b = ends[(i + 1) % n](0, min(1, t * r.uniform(.8, 1.15))).copy(); b[0] = a[0] + (b[0] - a[0]) % w if gap < w / 2 else b[0]; b[0] = b[0] if b[0] - a[0] < w / 2 else b[0] - w; s.curve([a, (a + b) / 2 - [r.normal() * 4, r.uniform(8, 34)], b], r.uniform(.7, 1.2) * k, r.uniform(.42, .85), 12)
    for _ in range(int(16 / k)): x, y = r.random() * w, r.uniform(.2, .8) * h; l = r.uniform(60, 190); s.curve([[x, y], [x + l * .3, y + r.normal() * 16], [x + l * .7, y + r.normal() * 16], [x + l, y + r.normal() * 22]], .6 * k, r.uniform(.25, .6), 16)
    v = (np.arange(h) + .5) / h; return s.picture() * np.clip((1 - v) / .07, 0, 1)[:, None] ** .7


def wisps(w=1024):
    r = np.random.default_rng(9); s = Sheet(w, w); hubs = r.random((13, 2)) * w
    # old lines that ran from somewhere to somewhere, and came loose
    for _ in range(170):
        a = hubs[r.integers(len(hubs))] + r.normal(size=2) * 26 if r.random() < .72 else r.random(2) * w; t = r.random() * 2 * np.pi; l = r.uniform(120, 620) * r.random() ** .4; d = np.array([np.cos(t), np.sin(t)]); n = np.array([-d[1], d[0]]); b = r.normal() * .10
        s.curve([a, a + d * l * .3 + n * l * (b * .7 + r.normal() * .012), a + d * l * .65 + n * l * (b * .8 + r.normal() * .012), a + d * l], np.array([1.0, .8, .6]) * r.uniform(.55, 1.15), r.uniform(.20, .85), 26)
    for _ in range(520): a = r.random(2) * w; t = r.random() * 2 * np.pi; l = r.uniform(30, 190); d = np.array([np.cos(t), np.sin(t)]); n = np.array([-d[1], d[0]]); b = r.normal() * .16; s.curve([a, a + d * l * .5 + n * l * b, a + d * l], .45, r.uniform(.14, .42), 10)
    # bits that have balled up
    for _ in range(44):
        c = hubs[r.integers(len(hubs))] + r.normal(size=2) * 60 if r.random() < .5 else r.random(2) * w; big = r.uniform(3, 13)
        for _ in range(r.integers(9, 26)): p = c + r.normal(size=(4, 2)) * big * [1, .7]; s.curve(p, .6, r.uniform(.4, 1.), 10)
    return s.picture()


def lace(w=1024):
    r = np.random.default_rng(17); s = Sheet(w, w)
    for many, wide, tone, keep, most in ((300, (.9, 1.6), (.65, 1.), .90, 160), (1300, (.45, .8), (.25, .6), .66, 60)):
        for p, q in cells(r, r.random((many, 2)) * w, w, w, True):
            if np.hypot(*(q - p)) > most or r.random() > keep: continue
            s.curve(bowed(r, p, q, .10), r.uniform(*wide), r.uniform(*tone), 7)
            if many < 999 and r.random() < .3: s.dot(*p, r.uniform(.8, 1.8), r.uniform(.6, 1.))
    for _ in range(90): a = r.random(2) * w; t = r.random() * 2 * np.pi; l = r.uniform(90, 420); d = np.array([np.cos(t), np.sin(t)]); n = np.array([-d[1], d[0]]); s.curve([a, a + d * l * .35 + n * r.normal() * 14, a + d * l * .7 + n * r.normal() * 14, a + d * l], r.uniform(.5, 1.1), r.uniform(.3, .8), 18)
    return s.picture()


def pictures():
    """The three of them side by side, as ride-pictures.pack keeps them: nothing in the third may be whiter than .92 (ride-pack.js)."""
    a = [np.concatenate([collar(k) for k in range(4)]), wisps(), lace() * .90]; return (np.concatenate(a, 1).clip(0, 1) * 255 + .5).astype(np.uint8)


if __name__ == "__main__":
    import sys; Image.fromarray(pictures()).save(sys.argv[1])
