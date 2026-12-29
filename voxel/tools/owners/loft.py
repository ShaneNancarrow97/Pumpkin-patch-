"""Simple, clean meshes drawn straight away instead of carved: bands along a curve, pads that lie on a face, rings round
a head, plates sewn to cloth. A few even quads each, and snug by construction, because every point is measured out from
the surface under it. All of them give (points, normals, triangles)."""
import numpy as np
from sdf import *


def net(rows, cols, wrap=False):
    """The triangles between rows of points, each `cols` long; wrap joins every row's end to its beginning."""
    i, j = np.meshgrid(np.arange(rows - 1), np.arange(cols if wrap else cols - 1), indexing="ij")
    a, b = (i * cols + j).ravel(), (i * cols + (j + 1) % cols).ravel()
    return np.stack([a, b, b + cols, a, b + cols, a + cols], 1).reshape(-1, 3).astype(np.int32)


def fan(ring, tip):
    ring = np.asarray(ring)
    return np.stack([ring, np.roll(ring, -1), np.full(len(ring), tip)], 1).astype(np.int32)


def finish(P, T, out):
    """Soft normals, and every face turned to look the way `out` does (one way a point)."""
    P = np.asarray(P, F)
    N = mesh_normals(P, T)
    if (N * out).sum() < 0:
        N, T = -N, T[:, ::-1]
    return P, N.astype(F), T


def together(*parts):
    """Several meshes as one."""
    P, N, T, at = [], [], [], 0
    for p, n, t in parts:
        P.append(p); N.append(n); T.append(t + at)
        at += len(p)
    return np.concatenate(P), np.concatenate(N), np.concatenate(T)


def twice(mesh):
    """The same thing on the other side as well."""
    P, N, T = mesh
    k = np.array([-1, 1, 1], F)
    return together(mesh, (P * k, N * k, T[:, ::-1]))


def other(mesh):
    P, N, T = mesh
    k = np.array([-1, 1, 1], F)
    return P * k, N * k, T[:, ::-1]


def to_surface(base, P, way, out, reach=.12):
    """Points moved along their own ways until they lie `out` off a surface (each its own)."""
    P, way = np.asarray(P, F), np.broadcast_to(np.asarray(way, F), np.shape(P))
    way = unit_rows(way)
    out = np.broadcast_to(np.asarray(out, F), len(P))
    lo, hi = np.full(len(P), -reach, F), np.full(len(P), reach, F)
    for _ in range(20):
        mid = (lo + hi) / 2
        inside = base(P + mid[:, None] * way) < out
        lo, hi = np.where(inside, mid, lo), np.where(inside, hi, mid)
    return P + lo[:, None] * way


def even(points, n, extra=None):
    """A smooth curve through the points, cut into n equal lengths (any columns past the third go along)."""
    L = spline(points, 14)
    s = np.concatenate([[0], np.cumsum(np.sqrt((np.diff(L[:, :3], axis=0) ** 2).sum(1)))])
    t = np.linspace(0, 1, n + 1)
    return np.stack([np.interp(t, s / s[-1], L[:, k]) for k in range(L.shape[1])], 1).astype(F), t


def size(k, t):
    """A number, or a pair of lists (how far along, how big)."""
    return np.full(len(t), k, F) if np.ndim(k) == 0 else np.interp(t, *k).astype(F)


def band(points, up, wide, thick, rings=8, sides=8, round_=(1, 1), square=0.):
    """A strand along a curve: `up` is the way its flat side faces (one, or one a point), wide and thick its half sizes."""
    P = np.asarray(points, np.float64)
    U = np.broadcast_to(np.asarray(up, np.float64), P.shape) if np.ndim(up) == 1 else np.asarray(up, np.float64)
    L, t = even(np.concatenate([P, U], 1), rings)
    C = L[:, :3]
    d, a, b = frames(C, L[:, 3:])
    w, h = size(wide, t), size(thick, t)
    f = np.linspace(0, 2 * np.pi, sides, endpoint=False)
    c, s = np.cos(f), np.sin(f)
    if square:
        k = (np.abs(c) ** (2 + 4 * square) + np.abs(s) ** (2 + 4 * square)) ** (-1 / (2 + 4 * square))
        c, s = c * k, s * k
    hoop = lambda i, k=1.: C[i] + k * (c[:, None] * h[i] * a[i] + s[:, None] * w[i] * b[i])
    out = [hoop(i) for i in range(len(C))]
    tips = [C[0].copy(), C[-1].copy()]
    for e, i, sign in ((0, 0, -1), (1, len(C) - 1, 1)):
        far = min(w[i], h[i]) * round_[e]
        if far > 2e-4:                                             # a rounded end
            extra = hoop(i, .74) + sign * d[i] * far * .62
            out = [extra] + out if e == 0 else out + [extra]
            tips[e] = C[i] + sign * d[i] * far * .95
    rows = len(out)
    V = np.concatenate([np.concatenate(out), [tips[0]], [tips[1]]]).astype(F)
    T = np.concatenate([net(rows, sides, True), fan(np.arange(sides)[::-1], rows * sides), fan(np.arange(sides) + (rows - 1) * sides, rows * sides + 1)])
    mids = np.concatenate([np.repeat(np.concatenate([[C[0]]] * (rows > len(C)) * (round_[0] > 0) + [C] + [[C[-1]]] * (rows > len(C)) * (round_[1] > 0))[:rows], sides, 0), [C[0] + d[0] * .01], [C[-1] - d[-1] * .01]])
    return finish(V, T, V - mids.astype(F))


def pad(base, rows, cols, at, way, high, edge=-.0012, lift=.5):
    """Something that lies on a surface and is thin at its edges: at(s, t) gives a spot near it for every share across
    (s) and along (t); high(s, t) how thick it is there. `lift` says how full it is towards its edges."""
    s, t = np.meshgrid(np.linspace(0, 1, rows + 1), np.linspace(0, 1, cols + 1), indexing="ij")
    s, t = s.ravel().astype(F), t.ravel().astype(F)
    P0 = np.asarray(at(s, t), F)
    W = np.asarray(way(s, t) if callable(way) else way, F)
    rim = (s <= 0) | (s >= 1) | (t <= 0) | (t >= 1)
    k = np.minimum(1, np.maximum(4 * s * (1 - s), 0)) ** lift * np.minimum(1, np.maximum(4 * t * (1 - t), 0) * 2.2) ** (lift * .8)
    P = to_surface(base, P0, W, np.where(rim, edge, high(s, t) * k))
    return finish(P, net(rows + 1, cols + 1), np.broadcast_to(W, P.shape))


def rounds(base, centre, R, turns, rows, top=None, start=0.):
    """Rings round a head, each (how high its middle is, how steeply it looks up in degrees, how far off the surface).
    With `top` the last ring closes in a point that far off."""
    a = np.linspace(0, 2 * np.pi, turns, endpoint=False) + start
    P, W = [], []
    for h, e, o in rows:
        e = np.radians(e)
        w = np.stack([np.cos(e) * np.sin(a), np.full(turns, np.sin(e)), np.cos(e) * np.cos(a)], 1) @ np.asarray(R).T
        c = np.asarray(centre) + np.asarray(R) @ np.array([0, h, 0])
        P.append(to_surface(base, c + w * .12, w, o, .118)); W.append(w)
    P, W = np.concatenate(P), np.concatenate(W)
    T = net(len(rows), turns, True)
    if top is not None:
        up = np.asarray(R) @ np.array([0, 1., 0])
        P = np.concatenate([P, to_surface(base, (np.asarray(centre) + up * .12)[None], up, top, .118)])
        W = np.concatenate([W, [up]])
        T = np.concatenate([T, fan(np.arange(turns) + (len(rows) - 1) * turns, len(P) - 1)])
    return P.astype(F), W.astype(F), T


def rounded(shape, r, n=3):
    """A polygon with its corners rounded off."""
    S = np.asarray(shape, np.float64)
    out = []
    for i in range(len(S)):
        a, b, c = S[i - 1], S[i], S[(i + 1) % len(S)]
        p, q = b + (a - b) / max(np.hypot(*(a - b)), 1e-9) * min(r, np.hypot(*(a - b)) * .45), b + (c - b) / max(np.hypot(*(c - b)), 1e-9) * min(r, np.hypot(*(c - b)) * .45)
        for t in np.linspace(0, 1, n):
            out.append((1 - t) ** 2 * p + 2 * t * (1 - t) * b + t * t * q)
    return np.array(out)


def plate(base, shape, spot, way, thick, soft=.004, off=0., corner=.010, n=3, sink=.004, inner=2):
    """A flap, pocket or patch sewn on: an outline in the plane, laid on a surface, with a soft raised edge.
    spot(x, y) -> a place near the surface for a spot of the plane."""
    S = rounded(shape, corner, n)
    mid = S.mean(0)
    far = np.hypot(*(S - mid).T)[:, None]
    ins = lambda d: mid + (S - mid) * (1 - d / far)
    hoops = [(S, off - sink), (S, off + thick * .55), (ins(soft), off + thick)] + [(mid + (ins(soft) - mid) * k, off + thick) for k in np.linspace(1, 0, inner + 1)[1:-1]]
    P = np.concatenate([spot(*h.T) for h, _ in hoops] + [spot(*mid[None].T)])
    o = np.concatenate([np.full(len(S), k) for _, k in hoops] + [[off + thick]])
    W = np.broadcast_to(np.asarray(way, F), P.shape)
    V = to_surface(base, P, W, o)
    T = np.concatenate([net(len(hoops), len(S), True), fan(np.arange(len(S)) + (len(hoops) - 1) * len(S), len(V) - 1)])
    return finish(V, T, W)


def dome(c, way, r, high, sides=10):
    """A button."""
    way = unit(way)
    a = unit(np.cross(way, v(0, 1, .2) if abs(way[1]) < .9 else v(1, 0, 0)))
    b = np.cross(way, a)
    f = np.linspace(0, 2 * np.pi, sides, endpoint=False)
    ring_ = np.cos(f)[:, None] * a + np.sin(f)[:, None] * b
    P = np.concatenate([c + ring_ * r - way * high * .6, c + ring_ * r * .98 + way * high * .45, c + ring_ * r * .62 + way * high * .92, [c + way * high]]).astype(F)
    T = np.concatenate([net(3, sides, True), fan(np.arange(sides) + 2 * sides, 3 * sides)])
    return finish(P, T, P - (np.asarray(c, F) - way * r))


def oval(c, r, rows=6, cols=10):
    """A plain egg."""
    e = np.radians(np.linspace(-90, 90, rows + 1)[1:-1])
    a = np.linspace(0, 2 * np.pi, cols, endpoint=False)
    U = np.concatenate([np.stack([np.cos(k) * np.sin(a), np.full(cols, np.sin(k)), np.cos(k) * np.cos(a)], 1) for k in e] + [[[0, -1, 0]], [[0, 1, 0]]])
    T = np.concatenate([net(rows - 1, cols, True), fan(np.arange(cols)[::-1], (rows - 1) * cols), fan(np.arange(cols) + (rows - 2) * cols, (rows - 1) * cols + 1)])
    r = np.asarray(r)
    return finish(np.asarray(c) + U * r, T, U.astype(F))


def slab(line, rows, middle=True):
    """A sole or a buckle: a closed outline (x, z), swept through rows of (how high, how far in)."""
    S = np.asarray(line, np.float64)
    mid = S.mean(0)
    d = np.roll(S, -1, 0) - np.roll(S, 1, 0)
    n = np.stack([d[:, 1], -d[:, 0]], 1) / np.maximum(np.hypot(*d.T), 1e-9)[:, None]
    if ((S - mid) * n).sum() < 0:
        n = -n
    P = np.concatenate([np.stack([q[:, 0], np.full(len(S), y), q[:, 1]], 1) for y, k in rows for q in [S - n * k]] + [[[mid[0], rows[0][0], mid[1]]], [[mid[0], rows[-1][0], mid[1]]]])
    m = len(S)
    T = np.concatenate([net(len(rows), m, True), fan(np.arange(m)[::-1], len(rows) * m), fan(np.arange(m) + (len(rows) - 1) * m, len(rows) * m + 1)])
    return finish(P, T, P - np.array([mid[0], (rows[0][0] + rows[-1][0]) / 2, mid[1]]))


def hoop(points, up, wide, thick, rings=24, sides=6, square=0.):
    """A closed strand: a rim, a belt, a neckband. `up` is the way its flat side faces: one, one a point, or f(points)."""
    L = spline(points, 14, True)
    L = np.concatenate([L, L[:1]])
    s = np.concatenate([[0], np.cumsum(np.sqrt((np.diff(L[:, :3], axis=0) ** 2).sum(1)))])
    t = np.linspace(0, 1, rings, endpoint=False)
    C = np.stack([np.interp(t, s / s[-1], L[:, k]) for k in range(3)], 1)
    U = up(C) if callable(up) else np.broadcast_to(np.asarray(up, np.float64), C.shape)
    d = np.roll(C, -1, 0) - np.roll(C, 1, 0)
    d /= np.linalg.norm(d, axis=1, keepdims=True)
    a = U - (U * d).sum(1, keepdims=True) * d
    a /= np.linalg.norm(a, axis=1, keepdims=True)
    b = np.cross(d, a)
    w, h = size(wide, t), size(thick, t)
    f = np.linspace(0, 2 * np.pi, sides, endpoint=False) + (np.pi / sides if square else 0)
    c, s_ = np.cos(f), np.sin(f)
    if square:
        k = np.maximum(np.abs(c), np.abs(s_)) ** -square
        c, s_ = c * k, s_ * k
    P = C[:, None] + c[None, :, None] * h[:, None, None] * a[:, None] + s_[None, :, None] * w[:, None, None] * b[:, None]
    T = np.concatenate([net(rings, sides, True), np.stack([(i := np.arange(sides)) + (rings - 1) * sides, (j := (i + 1) % sides) + (rings - 1) * sides, j, i + (rings - 1) * sides, j, i], 1).reshape(-1, 3).astype(np.int32)])
    P = P.reshape(-1, 3).astype(F)
    return finish(P, T, P - np.repeat(C, sides, 0).astype(F))


def barrel(a, b, rows, sides=12, up=(0, 0, 1), flat=1.):
    """Rings about the line from a to b, each (how far along it in metres, how wide); flat: how much narrower they are
    across than towards `up`. An open pipe: a cuff, a boot's shaft, a hem that is turned up."""
    a, b = np.asarray(a, np.float64), np.asarray(b, np.float64)
    d = (b - a) / np.linalg.norm(b - a)
    u = np.asarray(up, np.float64)
    u = u - (u @ d) * d
    u /= np.linalg.norm(u)
    w = np.cross(d, u)
    f = np.linspace(0, 2 * np.pi, sides, endpoint=False)
    ring_ = np.cos(f)[:, None] * u + np.sin(f)[:, None] * w * flat
    P = np.concatenate([a + d * h + ring_ * r for h, r in rows]).astype(F)
    # Which way is out changes where the rows turn back inside: told by the way they run.
    T = net(len(rows), sides, True)
    N = mesh_normals(P, T)
    if (N[:sides] * ring_).sum() < 0:
        N, T = -N, T[:, ::-1]
    return P, N.astype(F), T
