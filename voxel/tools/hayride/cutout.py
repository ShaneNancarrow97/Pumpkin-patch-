"""How a figure's picture is shared out: every piece of it laid flat, each as sharp as it has to be, and packed.

For figures whose pieces know how they would lie flat (a cloth, a length off a lathe). What does not know is cut
open by xatlas at its true size, and only then made larger or smaller: a shape must never be stretched first.
"""
import numpy as np


def tube(v, n, wide):
    """A tube of rings at `v` along it, n points round, laid flat: for two lots of triangles, as tubes() and turned() make them."""
    m = len(v); i, j = np.meshgrid(np.arange(m - 1), np.arange(n), indexing="ij"); i, j = i.ravel(), j.ravel(); at = lambda i, j: np.c_[j / n * wide, v[i]]; return np.concatenate([np.stack([at(i, j), at(i, j + 1), at(i + 1, j + 1)], 1), np.stack([at(i, j), at(i + 1, j + 1), at(i + 1, j)], 1)])


def lid(v, n, wide, r, first):
    """Its end, as a row of points beyond it."""
    e = np.arange(n); a, b, c = np.c_[e / n * wide, np.full(n, v)], np.c_[(e + 1) / n * wide, np.full(n, v)], np.c_[(e + .5) / n * wide, np.full(n, v + (-r if first else r))]; return np.stack([c, b, a] if first else [c, a, b], 1)


def cloth(u, v, flip=False):
    """A cloth of threads at `u` (one more than it has, if it goes all the way round) and `v`, for spread()'s triangles."""
    n, m = len(u), len(v); i, j = np.meshgrid(np.arange(n - 1), np.arange(m - 1), indexing="ij"); i, j = i.ravel(), j.ravel(); at = lambda i, j: np.c_[u[i], v[j]]; a, b, c, d = at(i, j), at(i, j + 1), at(i + 1, j + 1), at(i + 1, j); f = np.concatenate([np.stack([a, b, c], 1), np.stack([a, c, d], 1)]); return f[:, ::-1] if flip else f


def opened(P, F, N):
    """What xatlas makes of it: where the corners of each triangle lie, and which piece each is in."""
    import xatlas
    from scipy.sparse import csr_matrix
    from scipy.sparse.csgraph import connected_components
    atlas = xatlas.Atlas(); atlas.add_mesh(P.astype(np.float32), F.astype(np.uint32), N.astype(np.float32)); co = xatlas.ChartOptions(); co.max_iterations = 4; co.normal_deviation_weight = .9; co.roundness_weight = .02; co.max_cost = 6.0; po = xatlas.PackOptions(); po.create_image = False; atlas.generate(co, po); m, f, uv = atlas[0]; f = f.astype(np.int64); assert (m[f] == F).all()
    e = np.concatenate([f[:, [0, 1]], f[:, [1, 2]]]); own = connected_components(csr_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), (len(m), len(m))), directed=False)[1][f[:, 0]]; return (uv * [atlas.width, atlas.height])[f], np.unique(own, return_inverse=True)[1]


def packed(wh, size):
    """Rectangles, tallest first, each as low down as it goes; None if they do not fit."""
    sky = [(0, 0, size)]; out = np.empty((len(wh), 2), int)
    for k in np.argsort(-wh[:, 1] * 10000 - wh[:, 0]):
        w, h = wh[k]; best = None
        for s in range(len(sky)):
            x = sky[s][0]; y = 0; left = w; q = s
            if x + w > size: break
            while left > 0: y = max(y, sky[q][1]); left -= sky[q][2] - (0 if q > s else 0); q += 1
            if y + h <= size and (best is None or (y + h, x) < best[:2]): best = (y + h, x, y)
        if best is None: return None
        top, x, y = best; out[k] = x, y; new = []
        for a, b, c in sky:
            if a + c <= x or a >= x + w: new.append((a, b, c)); continue
            if a < x: new.append((a, b, x - a))
            if a + c > x + w: new.append((x + w, b, a + c - x - w))
        new.append((x, top, w)); new.sort(); sky = []
        for a in new: sky = sky[:-1] + [(sky[-1][0], a[1], sky[-1][2] + a[2])] if sky and sky[-1][1] == a[1] else sky + [a]
    return out


def shared(P, F, corners, piece, dense, size, pad=4):
    """One picture for all of them: (point of origin, triangles, uv, pixels to a centimetre at dense 1)."""
    n = piece.max() + 1; e1, e2 = P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]]; real = np.linalg.norm(np.cross(e1, e2), axis=1) / 2; d1, d2 = corners[:, 1] - corners[:, 0], corners[:, 2] - corners[:, 0]; flat = (d1[:, 0] * d2[:, 1] - d1[:, 1] * d2[:, 0]) / 2; sumof = lambda x: np.bincount(piece, x, n)
    c = corners.copy(); c[..., 0] *= np.where(sumof(flat) < 0, -1, 1)[piece][:, None]; k = np.sqrt(sumof(real) / np.maximum(sumof(np.abs(flat)), 1e-12)) * sumof(real * dense[F].mean(1)) / np.maximum(sumof(real), 1e-12); c *= k[piece][:, None, None]
    lo, hi = np.full((n, 2), 1e9), np.full((n, 2), -1e9)
    for a in range(3): np.minimum.at(lo, piece, c[:, a]); np.maximum.at(hi, piece, c[:, a])
    c -= lo[piece][:, None]; wh = hi - lo; turn = wh[:, 1] > wh[:, 0]; c[turn[piece]] = np.stack([c[turn[piece]][..., 1], wh[piece][turn[piece]][:, None, 0] - c[turn[piece]][..., 0]], -1); wh[turn] = wh[turn][:, ::-1]; b = size / np.sqrt((wh[:, 0] * wh[:, 1]).sum()); a = b * .3; best = None
    for _ in range(9):
        s = (a * b) ** .5; spot = packed(np.ceil(wh * s).astype(int) + pad + 1, size)
        if spot is None: b = s
        else: a = s; best = (s, spot)
    s, spot = best; c = (c * s + spot[piece][:, None] + pad / 2 + .5) / size; key = np.c_[F.ravel(), np.round(c.reshape(-1, 2) * size * 64).astype(np.int64)]; _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); return F.ravel()[first], inv.reshape(-1, 3), c.reshape(-1, 2)[first], s / 100
