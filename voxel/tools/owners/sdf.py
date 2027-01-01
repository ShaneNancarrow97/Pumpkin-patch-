"""Clay for the owners' models: shapes as distances (negative inside), smooth joins between them, and a mesh of the
surface at the end. Everything takes points as an (N, 3) float32 array in metres and works on them all at once."""
import numpy as np

F = np.float32


def v(*a):
    return np.array(a, dtype=F)


def norm(a, axis=-1):
    return np.sqrt(np.maximum((a * a).sum(axis), 1e-18))


def unit(a):
    a = np.asarray(a, dtype=F)
    return a / max(float(np.sqrt((a * a).sum())), 1e-9)


def unit_rows(a):
    return a / norm(a)[:, None]


def ease(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def turn(rx=0, ry=0, rz=0):
    """A rotation from degrees about x, then y, then z."""
    rx, ry, rz = np.radians([rx, ry, rz])
    cx, sx, cy, sy, cz, sz = np.cos(rx), np.sin(rx), np.cos(ry), np.sin(ry), np.cos(rz), np.sin(rz)
    x = np.array([[1, 0, 0], [0, cx, -sx], [0, sx, cx]])
    y = np.array([[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]])
    z = np.array([[cz, -sz, 0], [sz, cz, 0], [0, 0, 1]])
    return (z @ y @ x).astype(F)


def local(p, c, R=None):
    q = p - np.asarray(c, dtype=F)
    return q if R is None else q @ np.asarray(R, dtype=F)          # rows times R is R's transpose applied


# ---- joins ---------------------------------------------------------------------------------------------------------
def smin(a, b, k):
    h = np.maximum(k - np.abs(a - b), 0) / k
    return np.minimum(a, b) - h * h * k * .25


def smax(a, b, k):
    return -smin(-a, -b, k)


def join(k, *ds):
    d = ds[0]
    for e in ds[1:]:
        d = smin(d, e, k)
    return d


def cut(a, b, k=.004):
    """a with b taken out of it."""
    return smax(a, -b, k)


# ---- shapes --------------------------------------------------------------------------------------------------------
def ball(p, c, r):
    return norm(p - np.asarray(c, dtype=F)) - F(r)


def egg(p, c, r, R=None):
    q, r = local(p, c, R), np.asarray(r, dtype=F)
    k0, k1 = norm(q / r), norm(q / (r * r))
    return k0 * (k0 - 1) / np.maximum(k1, 1e-9)


def rod(p, a, b, ra, rb=None):
    """A stick with round ends, thicker or thinner towards b."""
    a, b = np.asarray(a, dtype=F), np.asarray(b, dtype=F)
    ab, rb = b - a, ra if rb is None else rb
    t = np.clip(((p - a) @ ab) / max(float(ab @ ab), 1e-12), 0, 1)
    return norm(p - a - t[:, None] * ab) - (F(ra) + (F(rb) - F(ra)) * t)


def box(p, c, half, r=0., R=None):
    q = np.abs(local(p, c, R)) - (np.asarray(half, dtype=F) - F(r))
    return norm(np.maximum(q, 0)) + np.minimum(q.max(axis=1), 0) - F(r)


def ring(p, c, big, small, R=None):
    """A torus lying in its own x-z plane."""
    q = local(p, c, R)
    d = np.hypot(q[:, 0], q[:, 2]) - F(big)
    return np.hypot(d, q[:, 1]) - F(small)


def spline(points, n=24, closed=False):
    """Points along a smooth curve through the ones given (rows may carry radii as extra columns)."""
    P = np.asarray(points, dtype=np.float64)
    m = len(P)
    out, segs = [], m if closed else m - 1
    at = (lambda i: P[i % m]) if closed else (lambda i: P[min(max(i, 0), m - 1)])
    for s in range(segs):
        a, b, c, d = at(s - 1), at(s), at(s + 1), at(s + 2)
        for t in np.linspace(0, 1, n, endpoint=False):
            out.append(.5 * ((2 * b) + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (-a + 3 * b - 3 * c + d) * t ** 3))
    if not closed:
        out.append(P[-1])
    return np.array(out, dtype=F)


def nearest(p, line):
    """Where on a polyline each point is nearest: (distance, how far along 0..1, the point on it, its index and share)."""
    a, b = line[:-1, :3], line[1:, :3]
    ab = b - a
    long = np.sqrt((ab * ab).sum(1))
    along = np.concatenate([[0], np.cumsum(long)])
    best = np.full(len(p), 1e9, F)
    t_best, seg = np.zeros(len(p), F), np.zeros(len(p), np.int32)
    for i in range(len(a)):
        t = np.clip(((p - a[i]) @ ab[i]) / max(float(ab[i] @ ab[i]), 1e-12), 0, 1)
        d = p - a[i] - t[:, None] * ab[i]
        d = (d * d).sum(1)
        hit = d < best
        best[hit], t_best[hit], seg[hit] = d[hit], t[hit], i
    s = (along[seg] + t_best * long[seg]) / along[-1]
    return np.sqrt(best), s.astype(F), a[seg] + t_best[:, None] * ab[seg], seg, t_best


def tube(p, line):
    """A round tube along a polyline whose rows are x, y, z, radius."""
    d, _, _, seg, t = nearest(p, line)
    r = line[seg, 3] * (1 - t) + line[seg + 1, 3] * t
    return d - r


def frames(line, up=(0, 0, 1)):
    """A frame at each point of a polyline: along it, and two ways across, the first as near `up` as it can be."""
    P = line[:, :3]
    d = np.gradient(P, axis=0)
    d /= np.maximum(np.sqrt((d * d).sum(1, keepdims=True)), 1e-9)
    u = np.asarray(up, dtype=F) if np.ndim(up) == 1 else np.asarray(up, dtype=F)
    u = np.broadcast_to(u, P.shape)
    a = u - (u * d).sum(1, keepdims=True) * d
    a /= np.maximum(np.sqrt((a * a).sum(1, keepdims=True)), 1e-9)
    return d.astype(F), a.astype(F), np.cross(d, a).astype(F)


def sleeve(p, line, up=(0, 0, 1), square=0.):
    """An oval tube: rows are x, y, z, how wide it is towards `up` and how wide across. Returns the distance, how far
    along each point is, and the angle round it (0 towards `up`). square: how far the oval is a rounded rectangle."""
    d, s, at, seg, t = nearest(p, line)
    D, A, B = frames(line, up)
    mix = lambda a: a[seg] * (1 - t)[:, None] + a[seg + 1] * t[:, None]
    q = p - at
    a, b = (q * mix(A)).sum(1), (q * mix(B)).sum(1)
    r = line[seg, 3:5] * (1 - t)[:, None] + line[seg + 1, 3:5] * t[:, None]
    past = np.where(s <= 1e-6, -(q * D[0]).sum(1), np.where(s >= 1 - 1e-6, (q * D[-1]).sum(1), -1.))      # beyond either end
    u, w = a / r[:, 0], b / r[:, 1]
    if square > 0:
        n = 2 + square * 4
        k = (np.abs(u) ** n + np.abs(w) ** n) ** (1 / n)
    else:
        k = np.hypot(u, w)
    small = np.minimum(r[:, 0], r[:, 1])
    grad = np.hypot(u / r[:, 0], w / r[:, 1]) / np.maximum(np.hypot(u, w), 1e-6)
    dist = np.where(k > 1e-3, (k - 1) / np.maximum(grad, 1 / (4 * small)), -small)
    out = np.hypot(np.maximum(dist, 0), past)
    dist = np.where(past > 0, np.where(dist > 0, out, past), dist)
    return dist.astype(F), s, np.arctan2(b, a).astype(F)


def fbm(p, scale, seed=0, octaves=3):
    """Smooth noise, about -1 to 1."""
    out, amp, total = np.zeros(len(p), F), 1., 0.
    q = p / F(scale) + F(seed * 7.31)
    for _ in range(octaves):
        i = np.floor(q)
        f = q - i
        f = f * f * (3 - 2 * f)
        h = 0
        for c in range(8):
            o = np.array([c & 1, c >> 1 & 1, c >> 2 & 1], F)
            k = i + o
            n = np.sin(k[:, 0] * 127.1 + k[:, 1] * 311.7 + k[:, 2] * 74.7 + seed * 13.7) * 43758.5453
            n = n - np.floor(n)
            w = np.abs(1 - o - f)
            h = h + n * w[:, 0] * w[:, 1] * w[:, 2]
        out += amp * (h * 2 - 1).astype(F)
        total += amp
        amp *= .5
        q = q * F(2.03) + F(11.7)
    return out / F(total)


# ---- from clay to mesh ---------------------------------------------------------------------------------------------
def extract(sdf, lo, hi, cell, chunk=400000):
    """The surface as triangles. Only blocks the surface can pass through are looked at closely."""
    from skimage.measure import marching_cubes
    lo, hi, B = np.asarray(lo, F), np.asarray(hi, F), 8
    n = np.ceil((hi - lo) / cell / B).astype(int)
    grid = np.meshgrid(*[np.arange(k) for k in n], indexing="ij")
    blocks = np.stack([g.ravel() for g in grid], 1)
    mid = lo + (blocks + .5).astype(F) * B * cell
    d = np.concatenate([sdf(mid[i:i + chunk]) for i in range(0, len(mid), chunk)])
    near = np.abs(d) < B * cell * .87 * 1.55 + cell
    size = n * B + 1
    vol = np.empty(size, F)
    coarse = np.where(d < 0, -1, 1).astype(F).reshape(n)
    big = np.repeat(np.repeat(np.repeat(coarse, B, 0), B, 1), B, 2)
    vol[:-1, :-1, :-1] = big
    vol[-1], vol[:, -1], vol[:, :, -1] = 1, 1, 1
    o = np.stack(np.meshgrid(*[np.arange(B + 1)] * 3, indexing="ij"), -1).reshape(-1, 3)
    hot = blocks[near]
    step = max(1, chunk // len(o))
    for i in range(0, len(hot), step):
        at = (hot[i:i + step, None] * B + o[None]).reshape(-1, 3)
        vol[at[:, 0], at[:, 1], at[:, 2]] = sdf(lo + at.astype(F) * cell)
    verts, faces, _, _ = marching_cubes(vol, 0)
    return lo + verts.astype(F) * cell, faces[:, ::-1].astype(np.int32)


def slope(sdf, p, e=.0008):
    """Which way the surface faces at each point."""
    g = np.empty_like(p)
    for k in range(3):
        o = np.zeros(3, F)
        o[k] = e
        g[:, k] = sdf(p + o) - sdf(p - o)
    return g / norm(g)[:, None]


def settle(sdf, p, rounds=3, limit=.003):
    """Moves points onto the surface."""
    for _ in range(rounds):
        d = sdf(p)
        p = p - np.clip(d, -limit, limit)[:, None] * slope(sdf, p)
    return p


def face_out(P, N, T):
    """Turns every triangle to face the way its corners' normals do."""
    g = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]])
    back = (g * (N[T[:, 0]] + N[T[:, 1]] + N[T[:, 2]])).sum(1) < 0
    T = T.copy()
    T[back] = T[back][:, ::-1]
    return T


def mesh_normals(P, T):
    """Soft normals for a mesh that has no clay behind it."""
    n = np.zeros_like(P)
    f = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]])
    for k in range(3):
        np.add.at(n, T[:, k], f)
    return n / norm(n)[:, None]


def sculpt(sdf, lo, hi, cell, target, soft=.002):
    """Clay to a light mesh: positions on the surface, its own soft normals, and triangles."""
    import fast_simplification as fs
    P, T = extract(sdf, lo, hi, cell)
    if len(T) > target:
        P, T = fs.simplify(P, T, target_count=int(target))
    P = settle(sdf, np.asarray(P, F))
    N = slope(sdf, P, soft)
    return P, N, face_out(P, N, np.asarray(T, np.int32))
