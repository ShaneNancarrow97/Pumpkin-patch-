"""The Hollow House's own wallpaper and carpet: drawn here, and then aged on real ones.

Both are our own pattern, a moth in a frame of leaves, printed over the stains
of an old wall (Poly Haven's decrepit_wallpaper) and woven into a dirty floor
(dirty_carpet). Each comes back as its colours, its relief and its roughness.
"""
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

FINE = 3          # drawn so many times larger, then brought down: that is what makes the edges smooth


def lin(c): c = np.asarray(c, np.float32); return np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)
def srgb(x): x = np.clip(x, 0, 1); return np.where(x <= .0031308, x * 12.92, 1.055 * x ** (1 / 2.4) - .055)


def smooth_loop(points, n=14):
    """A closed curve through these points."""
    P = np.array(points, float); k = len(P); out = []
    for i in range(k):
        a, b, c, d = P[i - 1], P[i], P[(i + 1) % k], P[(i + 2) % k]
        for t in np.arange(n) / n: out.append(.5 * ((2 * b) + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    return np.array(out)


def spine(a, b, c, n=26): t = np.linspace(0, 1, n)[:, None]; return (1 - t) ** 2 * np.array(a, float) + 2 * (1 - t) * t * np.array(b, float) + t * t * np.array(c, float)


class Half:
    """One half of a figure that is the same on both sides: x from the middle, y down, both in parts of the cell."""
    def __init__(self, size): self.s = size * FINE; self.im = Image.new("L", (self.s, self.s), 0); self.d = ImageDraw.Draw(self.im)

    def put(self, P, on=1.0):
        P = np.asarray(P)
        for side in (1, -1): self.d.polygon([((.5 + side * x) * self.s, (.5 + y) * self.s) for x, y in P], fill=int(255 * on))

    def line(self, P, wide, on=1.0):
        w = max(1, int(wide * self.s)); r = w / 2
        for side in (1, -1):
            q = [((.5 + side * x) * self.s, (.5 + y) * self.s) for x, y in P]; self.d.line(q, fill=int(255 * on), width=w, joint="curve")
            for x, y in (q[0], q[-1]): self.d.ellipse((x - r, y - r, x + r, y + r), fill=int(255 * on))

    def dot(self, x, y, r, on=1.0):
        for side in (1, -1): cx, cy, R = (.5 + side * x) * self.s, (.5 + y) * self.s, r * self.s; self.d.ellipse((cx - R, cy - R, cx + R, cy + R), fill=int(255 * on))

    def leaf(self, a, b, c, wide, rib=True, on=1.0):
        S = spine(a, b, c); T = np.gradient(S, axis=0); T /= np.linalg.norm(T, axis=1, keepdims=True); N = np.c_[-T[:, 1], T[:, 0]]; t = np.linspace(0, 1, len(S)); w = wide * np.sin(np.pi * t ** .8) ** .9
        self.put(np.r_[S + N * w[:, None], (S - N * w[:, None])[::-1]], on)
        if rib: self.line(S[3:-5], .0032, 0)

    def spray(self, a, b, c, leaves, long, wide):
        """A stalk with leaves on both sides, smaller towards its end."""
        S = spine(a, b, c, 60); T = np.gradient(S, axis=0); T /= np.linalg.norm(T, axis=1, keepdims=True); self.line(S, .0055)
        for i in range(leaves):
            u = (i + 1) / (leaves + .6); k = int(u * 58); size = long * (1.1 - .72 * u); p, d = S[k], T[k]; side = 1 if i % 2 else -1; n = np.array([-d[1], d[0]]) * side
            self.leaf(p, p + d * size * .55 + n * size * .22, p + d * size * .72 + n * size * .78, wide * (1.1 - .5 * u))
        self.leaf(S[-1], S[-1] + T[-1] * long * .3, S[-1] + T[-1] * long * .55, wide * .55)

    def done(self, size): return np.asarray(self.im.resize((size, size), Image.LANCZOS), np.float32) / 255


def moth(h, y=0.0, k=1.0):
    p = lambda *q: [(x * k, y + v * k) for x, v in q]
    # wings, their veins and eyes left bare
    h.put(smooth_loop(p((.012, -.030), (.075, -.082), (.170, -.112), (.196, -.092), (.186, -.050), (.170, -.012), (.122, .010), (.060, .008), (.014, .004))))
    h.put(smooth_loop(p((.012, .004), (.060, .012), (.112, .022), (.140, .050), (.126, .088), (.094, .104), (.066, .128), (.044, .100), (.020, .056))))
    for a, b in (((.03, -.034), (.166, -.092)), ((.03, -.026), (.178, -.058)), ((.03, -.016), (.158, -.016))): h.line(p(a, b), .0034, 0)
    for a, b in (((.024, .018), (.118, .062)), ((.022, .030), (.088, .096))): h.line(p(a, b), .003, 0)
    for x, v, r in ((.118, -.056, .021), (.086, .056, .017)): h.dot(x * k, y + v * k, r * k, 0); h.dot(x * k, y + v * k, r * k * .62, 1); h.dot(x * k, y + v * k, r * k * .26, 0)
    h.line(p((.190, -.086), (.180, -.046), (.164, -.014)), .0028, 0)
    h.put(smooth_loop(p((0, -.052), (.011, -.046), (.014, -.022), (.013, .012), (.011, .052), (.004, .092), (0, .098)))); [h.line(p((0, v), (.012, v - .002)), .0026, 0) for v in (-.008, .008, .024, .040, .056)]
    A = spine((.004, -.050), (.020, -.098), (.062, -.122)) * k + [0, y]; h.line(A, .004); [h.line([A[i], A[i] + np.array([.010, .012]) * k], .0026) for i in range(5, 25, 2)]


def damask(size=512):
    """One cell, twice as fine as it looks: a moth in a pointed frame, a plume over it and a drop under it."""
    h = Half(size); t = np.linspace(-.5, .5, 90); edge = .25 + .155 * np.cos(2 * np.pi * t); h.line(np.c_[edge, t], .0075); h.line(np.c_[edge - .020, t], .0034)
    for i in range(3, 88, 7): h.dot(edge[i] - .0105, t[i], .0034)
    moth(h, .015, .92)
    # the plume
    h.leaf((0, -.120), (.004, -.20), (0, -.300), .022); h.leaf((.006, -.130), (.055, -.190), (.040, -.268), .015); h.leaf((.010, -.128), (.095, -.160), (.104, -.226), .014); h.leaf((.012, -.124), (.110, -.120), (.150, -.166), .012); h.dot(0, -.322, .010); h.dot(0, -.346, .0062); h.dot(0, -.363, .004)
    # sprays up the sides, and what hangs below
    h.spray((.020, .215), (.150, .235), (.268, .085), 8, .062, .0105); h.spray((.018, -.355), (.090, -.350), (.150, -.262), 5, .046, .008)
    h.leaf((0, .148), (.045, .205), (0, .300), .010, False); h.put(smooth_loop([(0, .160), (.024, .205), (.026, .238), (.012, .268), (0, .290)])); h.dot(0, .226, .010, 0); h.dot(0, .226, .0052, 1); h.dot(0, .312, .0075); h.dot(0, .333, .005); h.dot(0, .349, .0034)
    for x, y in ((.052, .168), (.066, .182), (.046, .186)): h.dot(x, y, .0052)
    # and in the frames that are left between them, half a step down: a pumpkin on its vine, under a new moon
    g = Half(size); rind = smooth_loop([(0, .010), (.060, .000), (.124, .014), (.158, .062), (.150, .122), (.110, .164), (.050, .176), (0, .172)]); g.put(np.r_[rind])
    for q in (.030, .078, .122): t = np.linspace(-1, 1, 30); g.line(np.c_[q * np.sqrt(np.maximum(0, 1 - (t * .96) ** 2)) + .004, .090 + t * .076], .0046, 0)
    g.put(smooth_loop([(0, .012), (.012, .006), (.014, -.026), (.030, -.046), (.016, -.054), (0, -.040)])); g.spray((.018, -.010), (.120, -.055), (.196, .030), 6, .060, .011); g.leaf((.012, -.026), (.060, -.060), (.128, -.078), .016)
    for a, b, c in (((.02, -.03), (.05, -.12), (.105, -.150)), ((.0, .19), (.060, .235), (.150, .205))): g.line(spine(a, b, c), .0044)
    g.spray((.0, .188), (.100, .235), (.222, .130), 7, .046, .0085); g.leaf((0, .190), (.012, .250), (0, .318), .013, False); g.dot(0, .334, .007); g.dot(0, .352, .0046)
    moon = np.linspace(-1.9, 1.9, 40); outer = np.c_[np.sin(moon) * .062, -.225 + np.cos(moon) * .062]; inner = np.c_[np.sin(moon) * .058, -.246 + np.cos(moon) * .050]; g.put(np.r_[outer[20:], inner[20:][::-1]]); g.dot(0, -.325, .0072); g.dot(0, -.345, .0044); g.dot(.040, -.300, .0046); g.dot(.072, -.268, .0036)
    return h.done(size), g.done(size)


def noise(size, cells, seed):
    """Soft blotches that meet at the edges."""
    r = np.random.default_rng(seed); a = r.random((cells, cells)).astype(np.float32); a = np.pad(a, 3, "wrap"); k = size // cells; im = Image.fromarray(a, "F").resize((a.shape[1] * k, a.shape[0] * k), Image.BICUBIC); return np.asarray(im)[3 * k:3 * k + size, 3 * k:3 * k + size]


def read(d, k, size): return np.asarray(Image.open(f"{d}/{k}.jpg").convert("RGB").resize((size, size), Image.LANCZOS), np.float32) / 255
def blurred(a, r): n = int(r * 4) + 1; b = np.pad(a, n, "wrap"); return np.asarray(Image.fromarray(np.uint8(np.clip(b, 0, 1) * 255)).filter(ImageFilter.GaussianBlur(r)), np.float32)[n:-n, n:-n] / 255
def slopes(a): return (np.roll(a, -1, 1) - np.roll(a, 1, 1)) * .5, (np.roll(a, -1, 0) - np.roll(a, 1, 0)) * .5


def wallpaper(tiles, size=1024, ground=(.300, .215, .262), ink=(.560, .478, .420)):
    one, other = damask(size // 2); M = np.tile(np.maximum(one, np.roll(other, (size // 4, size // 4), (0, 1))), (2, 2))
    base = read(f"{tiles}/decrepit_wallpaper", "Diffuse", size); g = base.mean(-1); g = lin(g); stain = np.clip(g / np.median(g), .12, 1.5)[..., None] ** 1.35; hue = lin(base) / np.maximum(1e-4, lin(base).mean(-1, keepdims=True))
    fade = np.clip(1.25 - .9 * noise(size, 8, 4) - .4 * noise(size, 32, 5), .25, 1); c = lin(ground) * (1 - (M * fade)[..., None]) + lin(ink) * (M * fade)[..., None]; c = c * stain * (.55 + .45 * hue)
    n = read(f"{tiles}/decrepit_wallpaper", "nor_gl", size); sx, sy = slopes(blurred(M, 1.4)); n[..., 0] = np.clip(n[..., 0] - sx * 1.5, 0, 1); n[..., 1] = np.clip(n[..., 1] + sy * 1.5, 0, 1)
    rough = np.clip(read(f"{tiles}/decrepit_wallpaper", "arm", size)[..., 1] * .92 - .22 * M * fade, .2, .9)
    return srgb(c), n, rough


def carpet(tiles, size=1024):
    """A runner: across the picture from edge to edge, and along it for ever."""
    s = size; x = (np.arange(s) + .5) / s; X, Y = np.meshgrid(x, x); oxblood, night, ochre, bone = [np.array(c, np.float32) for c in ((.060, .0070, .0085), (.0085, .0080, .0120), (.150, .082, .022), (.215, .160, .095))]
    out = np.broadcast_to(oxblood, (s, s, 3)).copy(); from_edge = np.minimum(X, 1 - X)
    def lay(mask, colour): m = np.clip(mask, 0, 1)[..., None]; out[:] = out * (1 - m) + colour * m
    band = lambda a, b: np.clip((from_edge - a) * s / 2, 0, 1) * np.clip((b - from_edge) * s / 2, 0, 1)
    # the field: the moth again, small, in rows that step sideways, with a sprig between them
    def cell(px, draw): h = Half(px); draw(h); return h.done(px)
    def small(h): moth(h, 0, 1.35)
    def sprig(h): h.leaf((0, -.02), (.01, -.16), (0, -.34), .05); h.leaf((.01, 0), (.16, -.08), (.27, -.20), .04); h.leaf((.01, .04), (.18, .06), (.30, .0), .035); h.leaf((0, .05), (.02, .18), (0, .34), .03, False); h.dot(0, 0, .055, 0); h.dot(0, 0, .03)
    px = s // 8; a, b = cell(px, small), cell(px, sprig); row = np.concatenate([np.concatenate([a, b], 1)] * 4, 1); two = np.roll(row, px, 1); field = np.concatenate([row, two] * 4, 0); inside = np.clip((from_edge - .25) * s / 2, 0, 1); lay(field * inside, ochre)
    # the border: night blue between two lines, a chain of rosettes and leaves along it
    lay(band(.030, .200), night); lay(band(.036, .046), ochre); lay(band(.056, .061), oxblood * 1.6); lay(band(.184, .194), ochre); lay(band(.172, .177), oxblood * 1.6)
    def rosette(h):
        for q in range(8): t = q / 8 * 2 * np.pi; d = np.array([np.sin(t), np.cos(t)]); n = np.array([d[1], -d[0]]); (h.leaf(d * .06, d * .17 + n * .05, d * .30, .055) if d[0] >= -1e-6 else None)
        h.dot(0, 0, .07, 0); h.dot(0, 0, .045)
    k = s // 8; w = int(.105 * s); ro = np.asarray(Image.fromarray(np.uint8(cell(256, rosette) * 255)).resize((w, k), Image.LANCZOS), np.float32) / 255; strip = np.tile(ro, (8, 1)); x0 = int(.0635 * s); m = np.zeros((s, s), np.float32); m[:, x0:x0 + w] = strip; m[:, s - x0 - w:s - x0] = strip; lay(m, bone * .8)
    # and then forty years of feet
    base = read(f"{tiles}/dirty_carpet", "Diffuse", s); g = lin(base.mean(-1)); g = np.clip(g / np.median(g), .3, 2.2); blot = .62 + .75 * noise(s, 4, 1) * .6 + .5 * noise(s, 16, 2) * .5; trod = np.exp(-((X - .5) / .17) ** 2) * (.55 + .45 * noise(s, 8, 9)); grey = out.mean(-1, keepdims=True)
    out = out * (1 - .5 * trod[..., None]) + (grey * .7 + .012) * .5 * trod[..., None]; out = out * (g ** .42)[..., None] * blot[..., None]
    r = np.random.default_rng(3); pile = r.random((s, s)).astype(np.float32); pile = blurred(pile, .7); pile = (pile - pile.mean()) / pile.std(); out *= np.clip(1 + .16 * pile, .4, 1.7)[..., None]
    n = read(f"{tiles}/dirty_carpet", "nor_gl", s); high = blurred(np.clip(field * inside + m + band(.036, .046) + band(.184, .194), 0, 1), 1.6); sx, sy = slopes(high * 1.1 + pile * .035); n[..., 0] = np.clip(.5 + (n[..., 0] - .5) * .8 - sx * 1.6, 0, 1); n[..., 1] = np.clip(.5 + (n[..., 1] - .5) * .8 + sy * 1.6, 0, 1)
    return srgb(out), n, np.full((s, s), .9, np.float32)


if __name__ == "__main__":
    import sys
    a = wallpaper(sys.argv[1]); b = carpet(sys.argv[1]); Image.fromarray(np.uint8(np.clip(np.concatenate([a[0], b[0]], 1), 0, 1) * 255)).save(sys.argv[2], quality=92); Image.fromarray(np.uint8(np.clip(np.concatenate([a[1], b[1]], 1), 0, 1) * 255)).save(sys.argv[2].replace(".jpg", "-n.jpg"), quality=92)
