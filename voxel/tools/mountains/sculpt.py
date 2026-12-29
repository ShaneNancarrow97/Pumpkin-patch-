"""The range round Mothlight Valley, sculpted the way real ones are: land lifted along a few chosen summits, then cut
down by its own streams until ridges, spurs and gullies branch as they do in nature, its steepest faces let slide to an
even pitch. Lengths are the village's design units (x east, z north, y up); one cell of the field is one unit."""
import numpy as np
from numba import njit, prange
from scipy.ndimage import gaussian_filter as blur, maximum_filter, zoom

REALM = (-145., -37., 231., 213.)                       # just inside the edge of the village's own ground (GROUND_SPREAD in src/village-world.js)
RIM = 12.                                               # how high that edge stands: it rises to about 14 all round
X0, Z0, NX, NZ = -400, -214, 868, 684                   # the field: its south-west corner and size
F = np.float64

# Summits: x, z, height, reach. Two great horns stand either side of the way north, with a farther one between them.
PEAKS = [
    (-20, 356, 92, 100), (140, 366, 82, 96), (62, 440, 84, 96), (-108, 350, 60, 90), (230, 338, 66, 94), (-196, 302, 58, 94), (312, 280, 54, 90),
    (-274, 212, 60, 94), (-306, 112, 52, 90), (-284, 6, 44, 84), (374, 178, 50, 90), (384, 78, 46, 88), (352, -34, 36, 80), (-214, -110, 30, 76), (268, -122, 30, 76),
    (28, 284, 24, 58), (106, 292, 22, 56), (-62, 278, 23, 58), (182, 276, 25, 58), (-200, 222, 24, 56), (-226, 134, 22, 54), (-226, 44, 20, 52), (280, 208, 22, 56), (302, 120, 21, 54), (300, 34, 18, 50),
]


@njit(cache=True)
def rnd(i, j, k):
    h = (i * 374761393 + j * 668265263 + k * 1274126177) & 0xFFFFFFFF
    h = ((h ^ (h >> 13)) * 1103515245) & 0xFFFFFFFF
    return ((h ^ (h >> 16)) & 0xFFFFFFFF) / 4294967296.


@njit(cache=True, parallel=True)
def noise(x, z, k):
    out = np.empty(x.shape)
    for j in prange(x.shape[0]):
        for i in range(x.shape[1]):
            u, v = x[j, i], z[j, i]
            a, b = int(np.floor(u)), int(np.floor(v))
            u -= a
            v -= b
            u, v = u * u * u * (u * (u * 6 - 15) + 10), v * v * v * (v * (v * 6 - 15) + 10)
            n0 = rnd(a, b, k) * (1 - u) + rnd(a + 1, b, k) * u
            n1 = rnd(a, b + 1, k) * (1 - u) + rnd(a + 1, b + 1, k) * u
            out[j, i] = (n0 * (1 - v) + n1 * v) * 2 - 1
    return out


def fbm(x, z, size, octaves, k, gain=.5):
    s, a, t = 0, 1., 0.
    for o in range(octaves):
        c, d = np.cos(.7 * o + .3), np.sin(.7 * o + .3)
        s = s + a * noise((x * c - z * d) / size * 2 ** o + 13.7 * o, (x * d + z * c) / size * 2 ** o - 7.3 * o, k + o)
        t += a
        a *= gain
    return s / t


def grid(cell=1.):
    return np.meshgrid(X0 + np.arange(int(NX / cell), dtype=F) * cell, Z0 + np.arange(int(NZ / cell), dtype=F) * cell)


def ease(a, b, v):
    t = np.clip((v - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def beyond(x, z):
    """How far outside the valley a spot lies."""
    return np.hypot(np.maximum(np.maximum(REALM[0] - x, 0), x - REALM[2]), np.maximum(np.maximum(REALM[1] - z, 0), z - REALM[3]))


@njit(cache=True)
def carve(h, lift, rate, m, dt, steps, fixed, talus, soft, cell):
    """Streams cut the land while it lifts (the implicit stream-power law of Braun and Willett), then faces slide."""
    nz, nx = h.shape
    n = nx * nz
    H = h.ravel().copy()
    U = lift.ravel()
    K = rate.ravel()
    fix = fixed.ravel()
    dj = np.array([-1, -1, -1, 0, 0, 1, 1, 1])
    di = np.array([-1, 0, 1, -1, 1, -1, 0, 1])
    dl = np.sqrt((dj * dj + di * di).astype(np.float64)) * cell
    rec = np.empty(n, np.int64)
    length = np.ones(n)
    for step in range(steps):
        for j in range(nz):
            for i in range(nx):
                k = j * nx + i
                rec[k] = k
                if fix[k]:
                    continue
                best = 0.
                for q in range(8):
                    a, b = j + dj[q], i + di[q]
                    if a < 0 or b < 0 or a >= nz or b >= nx:
                        continue
                    s = (H[k] - H[a * nx + b]) / dl[q]
                    if s > best:
                        best = s
                        rec[k] = a * nx + b
                        length[k] = dl[q]
        # Every spot after the one it drains to.
        count = np.zeros(n + 1, np.int64)
        for k in range(n):
            count[rec[k] + 1] += 1
        for k in range(n):
            count[k + 1] += count[k]
        give = np.empty(n, np.int64)
        at = count[:-1].copy()
        for k in range(n):
            give[at[rec[k]]] = k
            at[rec[k]] += 1
        order = np.empty(n, np.int64)
        top = 0
        pile = np.empty(n, np.int64)
        for k in range(n):
            if rec[k] != k:
                continue
            p = 1
            pile[0] = k
            while p:
                p -= 1
                c = pile[p]
                order[top] = c
                top += 1
                for g in range(count[c], count[c + 1]):
                    if give[g] != c:
                        pile[p] = give[g]
                        p += 1
        area = np.full(n, cell * cell)
        for o in range(top - 1, -1, -1):
            k = order[o]
            if rec[k] != k:
                area[rec[k]] += area[k]
        for o in range(top):
            k = order[o]
            r = rec[k]
            if fix[k]:
                continue
            H[k] += U[k] * dt
            if r == k:
                continue
            f = K[k] * dt * area[k] ** m / length[k]
            H[k] = (H[k] + f * H[r]) / (1 + f)
        # Loose faces slide, and everything softens a little.
        for turn in range(2):
            new = H.copy()
            for j in range(1, nz - 1):
                for i in range(1, nx - 1):
                    k = j * nx + i
                    if fix[k]:
                        continue
                    move = 0.
                    lap = 0.
                    for q in range(8):
                        o = (j + dj[q]) * nx + i + di[q]
                        d = H[o] - H[k]
                        t = talus * dl[q]
                        if d > t:
                            move += (d - t) * .14
                        elif d < -t:
                            move += (d + t) * .14
                        lap += d / (dl[q] / cell) ** 2
                    new[k] = H[k] + move + soft * lap
            H = new
    return H.reshape(nz, nx)


def summits(x, z):
    """The shape asked for: every summit a cone pushed about by broad noise, on shoulders that join it to the next."""
    wx = x + 24 * fbm(x, z, 90, 2, 11) + 7 * fbm(x, z, 26, 2, 13)
    wz = z + 24 * fbm(x, z, 90, 2, 21) + 7 * fbm(x, z, 26, 2, 23)
    top = np.zeros_like(x)
    for px, pz, high, reach in PEAKS:
        q = np.hypot(wx - px, wz - pz) / reach
        top = np.maximum(top, high * np.clip(1 - q, 0, 1) ** 1.25)
    d = beyond(x, z)
    north = ease(-.4, .9, (z - 76) / (np.hypot(x - 33, z - 76) + 1))
    ridge = 1 - np.abs(fbm(x, z, 74, 3, 31)) * 2.1
    shoulder = ease(40, 120, d) * (13 + 16 * north) * np.clip(ridge, 0, 1) ** 1.3 * ease(330, 240, d)
    return np.maximum(top, shoulder) + .35 * np.minimum(top, shoulder)


def crags(h, x, z, d, cell=1.):
    """Teeth along the crests, and beds of harder rock standing out as ledges across the high faces."""
    high = ease(10, 32, h)
    bump = np.clip((h - blur(h, 6 / cell)) / 3.2, 0, 1)
    teeth = 1 - np.abs(fbm(x, z, 11, 3, 91, .6)) * 2.4
    h = h + high * bump * 4.6 * teeth + high * 1.5 * fbm(x, z, 5, 3, 95)
    bed = 7.4
    t = (h + .16 * x + .10 * z + 5 * fbm(x, z, 52, 2, 101)) / bed
    f = t - np.floor(t)
    ledge = np.floor(t) + ease(.42, 1, f)
    return h + high * .40 * ease(-.3, .4, fbm(x, z, 34, 2, 103)) * (ledge - t) * bed


def sculpt(steps=60, cell=1.):
    x, z = grid(cell)
    d = beyond(x, z)
    want = summits(x, z) * ease(8, 44, d)
    hills = ease(12, 46, d) * (6 + 5 * fbm(x, z, 46, 3, 41) + 2.6 * fbm(x, z, 17, 2, 43)) * ease(250, 110, d)
    fixed = d <= 0
    fixed[0] = fixed[-1] = True
    fixed[:, 0] = fixed[:, -1] = True
    start = np.where(fixed, 0, want * .50 + hills * .7 + ease(4, 34, want) * (8 * fbm(x, z, 24, 3, 55) + 5 * np.abs(fbm(x, z, 12, 2, 57))) + 1.4 * fbm(x, z, 9, 3, 51) + .7 * fbm(x, z, 2.7, 2, 53) + 3)
    rate = .021 * (1 + .6 * fbm(x, z, 50, 2, 61) + .7 * fbm(x, z, 11, 2, 63))
    lift = want * .0125 + hills * .008
    h = carve(start, lift, np.clip(rate, .004, 1), .47, 1., steps, fixed, 1.75, .004, cell)
    # Every summit to the height it was given, its valleys with it.
    top = lambda v, r: blur(maximum_filter(v[::2, ::2], int(2 * r / cell / 2) | 1), r * .8 / cell / 2)
    k = zoom(np.clip(top(want + hills, 34) / np.maximum(top(h, 34), 4), .35, 1.25), 2, order=1)[:h.shape[0], :h.shape[1]]
    h = np.where(fixed, 0, h * np.pad(k, ((0, h.shape[0] - k.shape[0]), (0, h.shape[1] - k.shape[1])), mode="edge"))
    return x, z, d, RIM + np.where(fixed, 0, crags(h, x, z, d, cell))
