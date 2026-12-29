"""One picture for a whole owner: every piece is unwrapped into it, and every spot of it painted by where on the body
it lies."""
import numpy as np
from sdf import *


def unwrap(pieces, size, pad=5):
    """pieces: dicts with position, normal, index and share (how much finer than the rest). Splits their corners at the
    seams and gives each a uv."""
    import xatlas
    atlas = xatlas.Atlas()
    for p in pieces:
        atlas.add_mesh(np.ascontiguousarray(p["position"] * p.get("share", 1.), np.float32), np.ascontiguousarray(p["index"], np.uint32), np.ascontiguousarray(p["normal"], np.float32))
    c, k = xatlas.ChartOptions(), xatlas.PackOptions()
    c.max_cost = 4.0
    c.normal_deviation_weight = 1.2
    k.resolution, k.padding, k.bilinear, k.create_image = size, pad, True, False
    k.rotate_charts = True
    # Find how fine the picture can be with everything on one sheet.
    lo, hi, best = size * .06, size * 2., None
    atlas.generate(c, k)
    for _ in range(9):
        k.texels_per_unit = float(np.sqrt(lo * hi))
        atlas = xatlas.Atlas()
        for p in pieces:
            atlas.add_mesh(np.ascontiguousarray(p["position"] * p.get("share", 1.), np.float32), np.ascontiguousarray(p["index"], np.uint32), np.ascontiguousarray(p["normal"], np.float32))
        atlas.generate(c, k)
        if atlas.atlas_count <= 1 and max(atlas.width, atlas.height) <= size:
            lo, best = k.texels_per_unit, (atlas, k.texels_per_unit)
        else:
            hi = k.texels_per_unit
    atlas, fine = best
    out = []
    w, h = atlas.width, atlas.height
    for i, p in enumerate(pieces):
        m, t, uv = atlas[i]
        q = dict(p)
        for key in ("position", "normal"):
            q[key] = p[key][m]
        for key, a in p.items():
            if isinstance(a, np.ndarray) and key not in ("position", "normal", "index") and len(a) == len(p["position"]):
                q[key] = a[m]
        q["index"], q["uv"], q["from"] = t.astype(np.int32), uv.astype(F) * np.array([w / size, h / size], F), m
        out.append(q)
    return out, fine


def spots(p, size):
    """Every texel a piece covers: its row and column, and the triangle and shares of its corners."""
    uv, T = p["uv"] * size - .5, p["index"]
    rows, cols, tri, wts = [], [], [], []
    a, b, c = uv[T[:, 0]], uv[T[:, 1]], uv[T[:, 2]]
    lo = np.floor(np.minimum(np.minimum(a, b), c)).astype(int)
    hi = np.ceil(np.maximum(np.maximum(a, b), c)).astype(int)
    det = (b[:, 0] - a[:, 0]) * (c[:, 1] - a[:, 1]) - (c[:, 0] - a[:, 0]) * (b[:, 1] - a[:, 1])
    for i in range(len(T)):
        if abs(det[i]) < 1e-9:
            continue
        x, y = np.meshgrid(np.arange(lo[i, 0], hi[i, 0] + 1), np.arange(lo[i, 1], hi[i, 1] + 1))
        x, y = x.ravel(), y.ravel()
        u = ((x - a[i, 0]) * (c[i, 1] - a[i, 1]) - (c[i, 0] - a[i, 0]) * (y - a[i, 1])) / det[i]
        v_ = ((b[i, 0] - a[i, 0]) * (y - a[i, 1]) - (x - a[i, 0]) * (b[i, 1] - a[i, 1])) / det[i]
        w = 1 - u - v_
        ok = (u > -.02) & (v_ > -.02) & (w > -.02) & (x >= 0) & (y >= 0) & (x < size) & (y < size)
        if ok.any():
            rows.append(y[ok]); cols.append(x[ok]); tri.append(np.full(ok.sum(), i)); wts.append(np.stack([w[ok], u[ok], v_[ok]], 1))
    if not rows:
        return [np.zeros(0, int)] * 3 + [np.zeros((0, 3))]
    return np.concatenate(rows), np.concatenate(cols), np.concatenate(tri), np.concatenate(wts).astype(F)


def blend(a, T, tri, w):
    return a[T[tri, 0]] * w[:, :1] + a[T[tri, 1]] * w[:, 1:2] + a[T[tri, 2]] * w[:, 2:]


def paint_one(job):
    """(piece, painter, size) -> where, and what colour."""
    p, painter, size = job
    r, c, tri, w = spots(p, size)
    if not len(r):
        return r, c, np.zeros((0, 3), F)
    P, N = blend(p["position"], p["index"], tri, w), blend(p["normal"], p["index"], tri, w)
    out = np.empty((len(r), 3), F)
    for i in range(0, len(r), 150000):
        s = slice(i, i + 150000)
        out[s] = painter(P[s], unit_rows(N[s]))
    if p.get("shade") is not None:
        k = blend(p["shade"][:, None], p["index"], tri, w)
        out = out * (np.array([.40, .30, .46], F) * (1 - k) + k)              # what little light gets in is violet
    return r, c, np.clip(out, 0, 1)


def grow(img, done, rounds=6):
    """Lets the paint run a little past every edge, so that the seams don't show when the picture is made smaller."""
    for _ in range(rounds):
        total, n = np.zeros_like(img), np.zeros(done.shape, F)
        for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0), (1, 1), (1, -1), (-1, 1), (-1, -1)):
            k = np.roll(done, (dy, dx), (0, 1)).astype(F)
            total += np.roll(img, (dy, dx), (0, 1)) * k[..., None]
            n += k
        new = ~done & (n > 0)
        img[new] = total[new] / n[new][:, None]
        done = done | new
    return img, done
