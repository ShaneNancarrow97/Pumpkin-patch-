"""Writes the range for the game: `python export.py [folder]` makes range.bin (its shape, its firs) and range.webp (its
paint: red crosses one half where moonlight ends, green where snow does, blue where ice, or below the snow the woods, do)."""
import json, os, sys, time
import numpy as np
import fast_simplification
from numba import njit, prange
from PIL import Image
from scipy.ndimage import binary_dilation, distance_transform_edt, gaussian_filter as blur, label, map_coordinates, zoom
import paint as P
import sculpt as S

HERE = os.path.dirname(os.path.abspath(__file__))
CELL, TEXEL, SPREAD, SECTORS = .5, .56, 2.4, 8
EYE = (33., 72.)                                         # the middle of where people walk


@njit(cache=True)
def seen(h, x0, z0, cell, views, turns):
    """Marks every spot some viewer in the valley can see."""
    nz, nx = h.shape
    out = np.zeros(h.shape, np.uint8)
    for v in range(len(views)):
        ex, ey, ez = views[v]
        for t in range(turns):
            a = t * 2 * np.pi / turns
            dx, dz = np.sin(a), np.cos(a)
            top, s = -9., 8.
            while s < 640:
                i, j = int((ex + dx * s - x0) / cell + .5), int((ez + dz * s - z0) / cell + .5)
                if i < 0 or j < 0 or i >= nx or j >= nz:
                    break
                e = (h[j, i] - ey) / s
                if e > top - .003:
                    out[j, i] = 1
                    top = max(top, e)
                s += cell * .9
    return out


def mesh(h, keep, cell, triangles):
    """Two triangles a cell, folded along its ridge or gully, then as few as look the same from the valley."""
    nz, nx = h.shape
    c = keep[:-1, :-1] | keep[1:, :-1] | keep[:-1, 1:] | keep[1:, 1:]
    j, i = np.nonzero(c)
    a, b, p, q = j * nx + i, j * nx + i + 1, (j + 1) * nx + i, (j + 1) * nx + i + 1
    H = h.ravel()
    fold = np.abs(H[a] - H[q]) <= np.abs(H[b] - H[p])
    one = np.where(fold[:, None], np.stack([a, q, b], 1), np.stack([a, p, b], 1))
    two = np.where(fold[:, None], np.stack([a, p, q], 1), np.stack([b, p, q], 1))
    f = np.concatenate([one, two])
    x, z = S.X0 + (np.arange(nx * nz) % nx) * cell, S.Z0 + (np.arange(nx * nz) // nx) * cell
    turn = np.arctan2(x - EYE[0], z - EYE[1])
    # The seam lies due south; both edges run on a little past it, so no gap can open.
    t = turn[f]
    over = np.ptp(t, 1) > np.pi
    t = np.where(over[:, None] & (t < 0), t + 2 * np.pi, t)
    again = (t < -np.pi + .02).all(1)
    f, t = np.concatenate([f, f[again]]), np.concatenate([t, t[again] + 2 * np.pi])
    r = np.hypot(x - EYE[0], z - EYE[1])[f]
    R, W = 300., .42
    P3 = np.stack([t * R, H[f] / r * R, np.log(r / R) * R * W], -1).reshape(-1, 3)
    pts, back = np.unique(np.round(P3, 5), axis=0, return_inverse=True)
    print("cells", len(j), "triangles", len(f), "points", len(pts))
    v, g = pts.astype(np.float32), back.reshape(-1, 3).astype(np.int32)
    for hard in (3, 4, 5, 6, 7, 7):
        if len(g) > triangles * 1.02:
            v, g = fast_simplification.simplify(v, g, target_count=triangles, agg=hard)
    r = R * np.exp(v[:, 2].astype(np.float64) / R / W)
    a = v[:, 0] / R
    out = np.stack([EYE[0] + np.sin(a) * r, v[:, 1] * r / R, EYE[1] + np.cos(a) * r], 1)
    # Wound to be seen from above.
    n = np.cross(out[g[:, 1]] - out[g[:, 0]], out[g[:, 2]] - out[g[:, 0]])
    g = np.where((n[:, 1] < 0)[:, None], g[:, ::-1], g)
    return out, g[np.linalg.norm(n, axis=1) > 1e-7]


def edges(v, least, cell):
    """Signed distance to where a field crosses one half, its smallest islands and holes dropped, as 0 to 1."""
    big = zoom(v, 2, order=1) > .5
    for on in (True, False):
        parts, n = label(big == on)
        size = np.bincount(parts.ravel())
        big = np.where((size < least / (cell / 2) ** 2)[parts] & (parts > 0), not on, big)
    d = np.where(big, distance_transform_edt(big), -distance_transform_edt(~big)) * cell / 2
    return blur(d, 1.2)


def firs(h, wood, steep, keep, cell, seed=5):
    """Where firs stand on the wooded slopes: close together near the valley, sparser and smaller beyond."""
    r = np.random.default_rng(seed)
    nz, nx = h.shape
    out = []
    for near, far, gap, big in ((13, 58, 3.5, 4.6), (58, 104, 4.4, 4.2), (104, 170, 5.6, 4.0)):
        n = int(nx * cell / gap), int(nz * cell / gap)
        x, z = np.meshgrid(np.arange(n[0]) * gap, np.arange(n[1]) * gap)
        x, z = (x + r.uniform(0, gap, x.shape)).ravel(), (z + r.uniform(0, gap, z.shape)).ravel()
        i, j = np.minimum((x / cell).astype(int), nx - 1), np.minimum((z / cell).astype(int), nz - 1)
        d = S.beyond(S.X0 + x, S.Z0 + z)
        grove = S.fbm((S.X0 + x)[None], (S.Z0 + z)[None], 26, 2, 121)[0]
        ok = (d >= near) & (d < far) & (keep[j, i] > 0) & (wood[j, i] + r.uniform(-.14, .06, len(x)) > .5) & (steep[j, i] < 1.15) & (grove + r.uniform(-.55, .55, len(x)) > -.18)
        size = big * r.uniform(.62, 1.18, len(x)) * (1 + .25 * grove)
        out.append(np.stack([S.X0 + x, h[j, i] - .3, S.Z0 + z, size], 1)[ok])
        print("firs", near, far, ok.sum())
    return np.concatenate(out)


def main(folder):
    t0 = time.time()
    say = lambda *a: print("%.0f s" % (time.time() - t0), *a, flush=True)
    kept = os.environ.get("HEIGHTS")
    if kept and os.path.exists(kept):
        h = np.load(kept).astype(np.float64)
    else:
        h = S.sculpt(int(os.environ.get("STEPS", 60)), CELL)[3]
        if kept:
            np.save(kept, h.astype(np.float32))
    say("sculpted", h.shape, "highest %.0f" % h.max())
    x, z = S.grid(CELL)
    d = S.beyond(x, z)
    inside = np.minimum(np.minimum(x - S.REALM[0], S.REALM[2] - x), np.minimum(z - S.REALM[1], S.REALM[3] - z))
    land = np.where(d > 0, h, np.where(inside < 8, 10., 0.))
    views = np.array([(u, y, v) for y in (4.5, 20.) for u in np.linspace(-120, 200, 9) for v in np.linspace(-20, 190, 7)])
    keep = seen(land, S.X0, S.Z0, CELL, views, 2600) > 0
    keep = binary_dilation(keep, iterations=2) & (d > 0)
    say("seen")
    f = P.fields(h, CELL)
    v, g = mesh(h, keep, CELL, int(os.environ.get("TRIANGLES", 42000)))
    say("mesh", len(v), len(g))
    snow = edges(f["snow"], 9, CELL)
    light = edges(f["light"], 11, CELL)
    ice, wood = edges(f["ice"], 12, CELL), edges(f["wood"], 16, CELL)
    blue = np.where(snow > -1.2, np.minimum(ice, snow - .8), np.minimum(wood, -1.2 - snow))
    # The paint covers what the mesh does and no more.
    low, high = v.min(0) - .5, v.max(0) + .5
    W, H = int(np.ceil((high[0] - low[0]) / TEXEL / 4)) * 4, int(np.ceil((high[2] - low[2]) / TEXEL / 4)) * 4
    tx, tz = (high[0] - low[0]) / W, (high[2] - low[2]) / H
    u, w = np.meshgrid(low[0] + (np.arange(W) + .5) * tx, high[2] - (np.arange(H) + .5) * tz)
    at = [((w - S.Z0) / CELL * 2 + .5).ravel(), ((u - S.X0) / CELL * 2 + .5).ravel()]
    coded = lambda q: (np.clip(map_coordinates(q, at, order=1, mode="nearest").reshape(H, W) / SPREAD / 2 + .5, 0, 1) * 255 + .5).astype(np.uint8)
    # Nothing is asked where no one sees: left even, it costs nothing.
    near = zoom(binary_dilation(keep, iterations=5).astype(np.float32), 2, order=0)
    shown = map_coordinates(near, at, order=0, mode="nearest").reshape(H, W) > .5
    Image.fromarray(np.stack([np.where(shown, coded(q), 0) for q in (light, snow, blue)], -1)).save(os.path.join(folder, "range.webp"), lossless=True, quality=100, method=6, exact=True)
    say("paint", W, H, os.path.getsize(os.path.join(folder, "range.webp")) // 1024, "KB")
    ink = map_coordinates(f["ink"], [(v[:, 2] - S.Z0) / CELL, (v[:, 0] - S.X0) / CELL], order=1, mode="nearest")
    blob, at = [], [0]

    def put(a, kind):
        b = np.ascontiguousarray(a, dtype=kind).tobytes()
        here = [at[0], int(np.size(a))]
        blob.append(b + b"\0" * ((4 - len(b) % 4) % 4))
        at[0] += len(blob[-1])
        return here
    whole = lambda p: np.round((p - low) / (high - low) * 65535).clip(0, 65535)
    mid = v[g].mean(1)
    sector = np.minimum(((np.arctan2(mid[:, 0] - EYE[0], mid[:, 2] - EYE[1]) / (2 * np.pi) + .5) % 1 * SECTORS).astype(int), SECTORS - 1)
    parts = []
    for s in range(SECTORS):
        q = g[sector == s]
        q = q[np.argsort(np.hypot(mid[sector == s][:, 0] - EYE[0], mid[sector == s][:, 2] - EYE[1]))]
        used, new = np.unique(q, return_inverse=True)
        order = np.full(len(used), len(q) * 3)
        np.minimum.at(order, new.ravel(), np.arange(len(q) * 3))
        rank = np.argsort(np.argsort(order))
        used = used[np.argsort(order)]
        parts.append(dict(points=put(whole(v[used]), "<u2"), ink=put(np.round(ink[used] * 255), "u1"), index=put(rank[new].reshape(-1), "<u2")))
    trees = firs(h, f["wood"], f["steep"], keep, CELL)
    trees = trees[np.argsort(((np.arctan2(trees[:, 0] - EYE[0], trees[:, 2] - EYE[1]) / (2 * np.pi) + .5) % 1 * SECTORS).astype(int), kind="stable")]
    head = dict(low=[round(float(q), 3) for q in low], high=[round(float(q), 3) for q in high], spread=SPREAD, eye=EYE, sectors=parts, triangles=int(len(g)),
                firs=put(np.concatenate([whole(trees[:, :3]), np.round(trees[:, 3:] / 8 * 65535)], 1), "<u2"))
    text = json.dumps(head, separators=(",", ":")).encode()
    with open(os.path.join(folder, "range.bin"), "wb") as out:
        out.write(np.uint32(len(text) + (4 - len(text) % 4) % 4).tobytes() + text + b" " * ((4 - len(text) % 4) % 4))
        for b in blob:
            out.write(b)
    say("done:", len(g), "triangles,", len(trees), "firs,", os.path.getsize(os.path.join(folder, "range.bin")) // 1024, "KB")


if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, "../../assets/mountains"))
