"""Pieces both owners are built from: hands, cloth that creases, flaps and patches laid on a surface, laces, buttons."""
import numpy as np
from sdf import *


class Piece:
    """One thing they wear or are: its clay, the box it lies in, how finely it is cut, and how it is painted and hung."""

    def __init__(self, name, sdf, lo, hi, cell, target, paint=None, skin=None, **more):
        self.name, self.sdf, self.lo, self.hi, self.cell, self.target = name, sdf, lo, hi, cell, target
        self.paint, self.skin, self.more = paint, skin, more

    def mesh(self, share=1.):
        if self.more.get("made"):                                  # already a mesh: eyes, lash lines, ribbons
            return self.more["made"]()
        if self.more.get("quads"):                                 # clean loops: cloth, hands and whatever bends
            import retopo
            P, T = retopo.whole(*extract(self.sdf, self.lo, self.hi, self.cell))
            V, Q = retopo.quads(P, T, self.target * share / 2, self.more.get("same", False))
            P, N, T = retopo.lay_on(self.sdf, V, Q, self.more.get("soft", .002))
        else:
            P, N, T = sculpt(self.sdf, self.lo, self.hi, self.cell, max(80, self.target * share), self.more.get("soft", .002))
        return (P, self.more["normals"](P), T) if self.more.get("normals") else (P, N, T)


def mirror(sdf):
    """The same thing on the other side."""
    return lambda p: sdf(p * np.array([-1, 1, 1], F))


def onto(sdf, pts, way=(0, 0, 1), out=0., reach=.09):
    """Points moved along `way` until they lie on a surface, `out` metres off it."""
    P, way = np.asarray(pts, F).copy(), unit(way)
    lo, hi = np.full(len(P), -reach, F), np.full(len(P), reach, F)
    for _ in range(22):
        mid = (lo + hi) / 2
        inside = sdf(P + mid[:, None] * way) < out
        lo, hi = np.where(inside, mid, lo), np.where(inside, hi, mid)
    return P + lo[:, None] * way


def poly(x, y, pts):
    """How far each spot lies outside a polygon in the plane (negative inside)."""
    P = np.asarray(pts, F)
    n = len(P)
    d, s = np.full(len(x), 1e9, F), np.ones(len(x), F)
    for i in range(n):
        a, b = P[i], P[i - 1]
        e, w = b - a, np.stack([x - a[0], y - a[1]], 1)
        t = np.clip((w @ e) / float(e @ e), 0, 1)
        q = w - t[:, None] * e
        d = np.minimum(d, (q * q).sum(1))
        c1, c2, c3 = y >= a[1], y < b[1], e[0] * w[:, 1] > e[1] * w[:, 0]
        flip = (c1 & c2 & c3) | (~c1 & ~c2 & ~c3)
        s = np.where(flip, -s, s)
    return s * np.sqrt(d)


def laid(base, out, thick, mask, k=.004):
    """A flap or patch lying on another surface: from `out` to `out + thick` off it, wherever `mask` is negative."""
    return smax(np.abs(base - (out + thick / 2)) - thick / 2, mask, k)


def creases(s, a, list_):
    """Folds round a limb: each (where along, how wide, which side, how deep, how far it runs round, how it slants)."""
    out = 0
    for at, wide, side, deep, reach, slant in list_:
        t = np.angle(np.exp(1j * (a - side)))
        x = (s - at - slant * t) / wide
        out = out + deep * np.exp(-(t / reach) ** 2) * (np.exp(-x * x) - .72 * np.exp(-((x - 1.55) / .9) ** 2))
    return out


# ---- a hand, at the end of an arm that hangs: the wrist is its zero, fingers down -y, the palm faces -x (inwards) ------
def hand_plan(k=1., fat=1., nails=0.):
    """Joints of the left hand's fingers in its own frame (y runs from the wrist to the fingertips, x towards the thumb,
    z out of the back of the hand)."""
    names = ("index", "middle", "ring", "little")
    xs, ys, ls = (.0270, .0090, -.0090, -.0262), (.0800, .0840, .0800, .0715), (.0640, .0690, .0640, .0520)
    out = {}
    for n, x, y, l in zip(names, xs, ys, ls):
        spread = x * .16
        a = np.array([x, y, .002]); b = a + np.array([spread * .5, l * .47, -.005]); c = b + np.array([spread * .4, l * .53, -.0150])
        out[n] = [(a * k).astype(F), (b * k).astype(F), (c * k).astype(F)]
    out["thumb"] = [(np.array(q) * k).astype(F) for q in ((.0230, .0170, -.0050), (.0500, .0430, -.0130), (.0600, .0760, -.0190))]
    r = {n: (.0118 * fat * k, .0112 * fat * k, .0098 * fat * k) for n in names}
    r["little"] = tuple(np.array(r["little"]) * .88)
    r["thumb"] = (.0150 * fat * k, .0136 * fat * k, .0114 * fat * k)
    return out, r


def hand(k=1., fat=1.):
    J, R = hand_plan(k, fat)

    def f(p):
        q = p / F(k)
        palm = box(q, (0, .0440, 0), (.0395, .0430, .0165 * fat), .015)
        palm = smin(palm, egg(q, (.021, .034, -.0080), (.021, .030, .016)), .012)       # the ball of the thumb
        palm = smin(palm, egg(q, (-.024, .036, -.0070), (.016, .030, .013)), .012)
        palm = smin(palm, rod(q, (0, -.040, 0), (0, .012, 0), .0250 * fat, .0265 * fat), .018)
        d = palm * F(k)
        for n, (a, b, c) in J.items():
            ra, rb, rc = R[n]
            g = smin(rod(p, a, b, ra, rb), rod(p, b, c, rb, rc), .003 * k)
            d = smin(d, g, (.012 if n == "thumb" else .0065) * k)
        return d
    return f


def nail_mask(p, k=1., fat=1.):
    """1 where a nail is."""
    J, R = hand_plan(k, fat)
    out = np.zeros(len(p), F)
    for n, (a, b, c) in J.items():
        d = unit(c - b)
        side = unit(np.cross(d, v(0, 0, 1))) if n != "thumb" else unit(np.cross(d, v(-.55, 0, .84)))
        up = np.cross(side, d)
        q = p - (c - d * R[n][2] * .15)
        x, y, z = q @ side, q @ d, q @ up
        out = np.maximum(out, ease(1.05, .92, np.hypot(x / (R[n][2] * .70), (y - .001) / (R[n][2] * .95))) * (z > R[n][2] * .30))
    return out


# ---- paint: colours are as they look on a screen (sRGB), 0 to 1 ----------------------------------------------------
def hexa(s):
    return np.array([int(s[i:i + 2], 16) / 255 for i in (1, 3, 5)], F)


def coat(n, colour):
    return np.tile(np.asarray(colour, F), (n, 1))


def lay(c, colour, a):
    """Paint laid over what is there, `a` of it (0 to 1, per point)."""
    a = np.clip(a, 0, 1)[:, None]
    return c * (1 - a) + np.asarray(colour, F) * a


def times(c, k):
    return c * np.asarray(k, F).reshape(len(c), -1)


def line(d, wide, soft=.0004):
    """1 on a line `wide` across whose middle is where d is nought."""
    return ease(wide / 2 + soft, wide / 2 - soft, np.abs(d))


def stitch(d, along, wide=.0016, long=.0085, gap=.36):
    """A row of stitches: d across it, `along` the metres along it."""
    m = np.mod(along / long, 1)
    return line(d, wide, .0005) * ease(gap - .06, gap + .06, np.minimum(m, 1 - m) * 2 + 0)


def denim(p, c, seed=0):
    """Worn cloth: broad lighter and darker places, and the twill's own fine slant."""
    n = fbm(p, .060, seed, 3)
    m = fbm(p * np.array([1, .35, 1], F), .010, seed + 3, 2)
    return times(c, 1 + .10 * n + .06 * m)


def hairs(q, along, across, scale=.0022, long=.05, seed=0):
    """Fine strands: noise drawn out along one way. Both are unit directions, or arrays of them."""
    a = (q * along).sum(1) if np.ndim(along) > 1 else q @ along
    b = (q * across).sum(1) if np.ndim(across) > 1 else q @ across
    return fbm(np.stack([b / scale * .01, a / long * .01, np.full(len(q), seed * .37, F)], 1), .01, seed, 2)


def height_shade(p, lo, hi, a, b):
    """A slow change from a at the bottom to b at the top."""
    return a + (b - a) * ease(lo, hi, p[:, 1])
