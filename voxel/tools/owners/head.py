"""An owner's head, reshaped from one of the base heads so that its loops round the eyes and the mouth stay as they were
drawn: the broad form first (three curves by height), then a few places moved by hand with everything between them
following smoothly, then the lids laid on a much larger eye and the lips opened into a smile. The head's own zero is
between the ears at the height of the eyes; x is the owner's left, y up, z forwards. `K` makes it larger at the end."""
import numpy as np
from sdf import *
from base import Body, triangles


def curve(x, table):
    """A smooth curve through (x, y) pairs (monotone between them)."""
    from scipy.interpolate import PchipInterpolator
    a = np.array(table, np.float64)
    a = a[np.argsort(a[:, 0])]
    return PchipInterpolator(a[:, 0], a[:, 1], extrapolate=True)(np.asarray(x, np.float64))


def follow(src, to, P, stiff=1e-6):
    """Moves P so that every place in src lands on its place in to, and what lies between goes along smoothly."""
    src, to, P = [np.asarray(a, np.float64) for a in (src, to, P)]
    src, k = np.unique(src.round(6), axis=0, return_index=True)
    to = to[k]
    n = len(src)
    D = np.sqrt(((src[:, None] - src[None]) ** 2).sum(-1))
    A = np.zeros((n + 4, n + 4))
    A[:n, :n] = D - stiff * np.eye(n)
    A[:n, n], A[:n, n + 1:] = 1, src
    A[n:, :n] = A[:n, n:].T
    w = np.linalg.solve(A, np.concatenate([to - src, np.zeros((4, 3))]))
    out = P.copy()
    for i in range(0, len(P), 4000):
        s = slice(i, i + 4000)
        d = np.sqrt(((P[s, None] - src[None]) ** 2).sum(-1))
        out[s] += d @ w[:n] + w[n] + P[s] @ w[n + 1:]
    return out


class Loops:
    """The base head's own rings: `eye[side][k]` 16 points from the socket out (0 at the inner corner, 8 at the outer, the
    upper lid between), `mouth[k]` 24 points (0 at the owner's left corner, over the upper lip to 12, back by the lower)."""
    def __init__(self, b):
        self.b, P = b, b.P
        n = len(P)
        self.near = [set() for _ in range(n)]
        for a, c in b.edges():
            self.near[a].add(int(c)); self.near[c].add(int(a))
        many = [i for i in range(n) if len(self.near[i]) == 16 and P[i, 1] > 1.5]
        self.pole = {1 if P[i, 0] > 0 else -1: i for i in many}
        self.eye = {}
        for side, i in self.pole.items():
            q = P[list(self.near[i])]
            first = [j for _, j in sorted((np.arctan2(P[j, 1] - q[:, 1].mean(), (P[j, 0] - P[i, 0]) * side), j) for j in self.near[i])]
            rings = self.spokes({i}, first, 6)
            r = rings[1]                                           # the lids' inner edge: turn it so that 0 is the inner corner
            x = np.abs(P[r, 0])
            k = int(np.argmin(x))
            rings = [np.roll(a, -k) for a in rings]
            if P[rings[2][4], 1] < P[rings[2][12], 1]:
                rings = [np.roll(a[::-1], 1) for a in rings]
            self.eye[side] = rings
        # The back of the mouth: two rows of points, one over the other, where the upper half turns into the lower.
        c = [i for i in range(n) if abs(P[i, 0]) < 1e-3 and P[i, 1] > 1.5 and .066 < P[i, 2] < .0712 and P[i, 1] < 1.64]
        c = sorted(c, key=lambda i: -P[i, 1])[:2]
        seen, row = set(c), set(c)
        while row:
            row = {j for a in row for j in self.near[a] if j not in seen and abs(P[j, 2] - P[c[0], 2]) < .0011 and abs(P[j, 1] - P[a, 1]) < .0019}
            seen |= row
        self.back = sorted(seen)
        out = {j for a in seen for j in self.near[a]} - seen
        mid = P[list(out)].mean(0)
        first = [j for _, j in sorted((np.arctan2((P[j, 1] - mid[1]) * 6, P[j, 0]), j) for j in out)]
        first = self.around(first)
        self.mouth = self.spokes(seen, first, 7)
        r = self.mouth[2]
        k = int(np.argmax(P[r, 0]))
        self.mouth = [np.roll(a, -k) for a in self.mouth]
        if P[self.mouth[2][6], 1] < P[self.mouth[2][18], 1]:
            self.mouth = [np.roll(a[::-1], 1) for a in self.mouth]

    def around(self, some):
        """The same points in the order they are joined."""
        left, out = set(some), [some[0]]
        left.discard(some[0])
        while left:
            nx = [j for j in self.near[out[-1]] if j in left]
            if not nx:
                break
            out.append(nx[0]); left.discard(nx[0])
        return out

    def spokes(self, inside, first, rounds):
        rings, done = [np.array(first)], set(inside) | set(first)
        for _ in range(rounds - 1):
            row = []
            for a in rings[-1]:
                nx = [j for j in self.near[a] if j not in done]
                if len(nx) != 1:
                    row = None
                    break
                row.append(nx[0])
            if row is None or len(set(row)) != len(row):
                break
            rings.append(np.array(row)); done |= set(row)
        return rings


# ---- the owner's own measures --------------------------------------------------------------------------------------
# Places on the two base heads that every table moves (the head's zero is already at their eyes).
MARKS = dict(
    male=dict(eye=1.697, crown=(0, .1130, -.0100), forehead=(0, .0623, .0854), brow=(0, .0228, .0944), root=(0, .0000, .0916), tip=(0, -.0401, .1152), base=(0, -.0537, .0986), wing=(.0165, -.0450, .0960),
              crease=(0, -.0876, .0846), chin=(0, -.1034, .0861), under=(0, -.1204, .0682), throat=(0, -.1180, .0341), neck=(0, -.1500, .0203), jaw=(.0580, -.0780, -.0060), cheek=(.0600, -.0300, .0450),
              temple=(.0735, .0400, -.0100), back=(0, .0250, -.1061), nape=(0, -.0450, -.0810), side=(.0560, .0620, .0500), collar=(0, -.2000, -.1500), flank=(.0600, -.1250, -.0400)),
    female=dict(eye=1.654, crown=(0, .1125, -.0111), forehead=(0, .0550, .0850), brow=(0, .0225, .0909), root=(0, .0000, .0886), tip=(0, -.0375, .1119), base=(0, -.0490, .0996), wing=(.0150, -.0425, .0930),
                crease=(0, -.0876, .0828), chin=(0, -.1018, .0830), under=(0, -.1159, .0714), throat=(0, -.1113, .0374), neck=(0, -.1500, .0003), jaw=(.0540, -.0755, -.0050), cheek=(.0590, -.0300, .0420),
                temple=(.0748, .0400, -.0200), back=(0, .0200, -.1124), nape=(0, -.0550, -.0840), side=(.0550, .0600, .0480), collar=(0, -.2000, -.1130), flank=(.0480, -.1200, -.0400)),
)


def form(H):
    """The head as plain round shapes, without its features: what the face is laid on."""
    def f(p):
        q = p.copy()
        q[:, 0] = np.abs(q[:, 0])
        d = egg(q, *H["skull"])
        for kind, *a, k in H["mass"]:
            d = smin(d, (egg if kind == "egg" else rod)(q, *a), k)
        for a, r, k in H.get("hollow", ()):
            d = smax(d, -egg(q, a, r), k)
        return smin(d, ball(q, H["eye"], H["eye_r"] * 1.07), H.get("swell", .012))
    return f


def lid_edges(H):
    """How high (degrees) the open lids' edges stand over the middle of the eye, from the inner corner to the outer."""
    a = H["lids"]

    def up(t):
        t = np.clip(t, 0, 1)
        return a["tilt"] * (t - .5) * 2 + a["up"] * np.maximum(np.sin(np.pi * t ** a["lean"]), 0) ** a.get("full", .74)

    def low(t):
        t = np.clip(t, 0, 1)
        return a["tilt"] * (t - .5) * 2 - a["low"] * np.maximum(np.sin(np.pi * t ** a["lean_low"]), 0) ** .84
    return up, low


def on_eye(H, side, t, high, r, wide=1.):
    """A spot at that share across the eye, that many degrees up, that far from the middle of the ball."""
    ex, ey, ez = H["eye"]
    a = H["lids"]
    lon, lat = np.radians(a["span"] * (2 * np.asarray(t) - 1) * wide + a["out"]), np.radians(high)
    r = np.asarray(r)
    return np.stack([side * (ex + r * np.sin(lon) * np.cos(lat)), ey + r * np.sin(lat) * np.ones_like(lon), ez + r * np.cos(lon) * np.cos(lat)], -1).astype(F)


# How each ring round the eye lies: how far off the ball's middle (or a share of the way to the face), how many degrees
# past the lids' edges above and below, and how much wider than the opening towards the nose and towards the temple.
LIDS = [(.96, 7, 6, 1.02, 1.02), (1.012, -.4, -.4, 1., 1.), (1.080, 1.6, 1.4, 1.03, 1.04), (None, 9, 8, 1.09, 1.14), (None, 20, 20, 1.17, 1.32)]


def lid_ring(H, face, side, k, close=0.):
    """Where the 16 points of the k-th ring lie, 0 at the inner corner and over the upper lid first."""
    up, low = lid_edges(H)
    off, over, under, *wide = LIDS[k]
    R = H["eye_r"]
    i = np.arange(16)
    t = np.where(i <= 8, i / 8, (16 - i) / 8)
    ends = np.sin(np.pi * t) ** .5
    wide = np.where(t < .5, wide[0], wide[1])
    u, l = up(t), low(t)
    meet = l + 2 * np.sin(np.pi * t)
    u = u + (meet - u) * close * (1. if k < 3 else .60 if k == 3 else .12)
    lat = np.where(i <= 8, u + over * ends, l - under * ends)
    if off is not None:
        return on_eye(H, side, t, lat, R * off, wide)
    q = on_eye(H, side, t, lat, R * (1.11 if k == 3 else 1.16), wide)   # out here they lie on the face, or on the way to it
    z = onto_z(face, q)
    q[:, 2] = np.maximum(q[:, 2], z) * .5 + z * .5 if k == 3 else z
    return q


def lip_lines(H):
    """How high the upper and the lower lip's edges run at a share t (0 to 1) of the way from the middle to a corner."""
    y, up, gap, bow = H["mouth_y"], H["mouth_up"], H["mouth_gap"], H.get("mouth_bow", 0)
    upper = lambda t: y + up * np.abs(t) ** 2.1 + gap * .36 * (1 - np.abs(t) ** 2.4) - bow * np.exp(-(t / .16) ** 2)
    lower = lambda t: y + up * np.abs(t) ** 2.1 - gap * .64 * (1 - np.abs(t) ** 2.2)
    return upper, lower


def mouth_z(H, face, x, y):
    """How far forward the face is at a place in front of the mouth."""
    P = np.stack([x, y, np.full(len(x), H["mouth_z"])], 1)
    return onto_z(face, P)


def onto_z(face, P):
    lo, hi = np.full(len(P), -.05, F), np.full(len(P), .05, F)
    P = P.astype(F)
    for _ in range(22):
        mid = (lo + hi) / 2
        inside = face(P + mid[:, None] * v(0, 0, 1)) < 0
        lo, hi = np.where(inside, mid, lo), np.where(inside, hi, mid)
    return P[:, 2] + lo


def mouth_ring(H, face, k, u, top):
    """Where a point of the k-th ring of the mouth lies: u its share of the way across (-1 to 1), top for the upper lip."""
    upper, lower = lip_lines(H)
    a = np.abs(u)
    full = np.sqrt(np.maximum(1 - a ** 2.4, 0))
    #                         wider, off the opening's edge above and below, forwards of the face at the middle
    wide, over, under, out = [(.965, .0030, .0030, -.0075), (1., 0, 0, -.0016), (1.012, .30 * H["lip_u"], .34 * H["lip_l"], H["lip_out"]), (1.050, H["lip_u"], H["lip_l"], 0)][k]
    x = u * H["mouth_w"] * wide
    y = np.where(top, upper(u) + over * (.12 + .88 * full), lower(u) - under * (.12 + .88 * full))
    z = mouth_z(H, face, x, y) + out * (.25 + .75 * full)
    return np.stack([x, y, z], 1)


class Head:
    """The base head's points above the collar bones, reshaped after a table H and laid on its form. `P` in head units
    (see above), `faces` their quads, all numbered as in the base."""
    def __init__(self, who, H):
        b = Body(who)
        L = Loops(b)
        M = MARKS[who]
        self.b, self.L, self.H, self.face = b, L, H, form(H)
        face = self.face
        B = b.P.astype(np.float64) - np.array([0, M["eye"], 0])
        near = B[:, 1] > -.300
        n = len(B)
        E = b.edges()
        deg = np.bincount(E.ravel(), minlength=n)[:, None]

        def mean(A):
            s = np.zeros_like(A)
            np.add.at(s, E[:, 0], A[E[:, 1]]); np.add.at(s, E[:, 1], A[E[:, 0]])
            return s / np.maximum(deg, 1)
        x, y, z = np.abs(B[:, 0]), B[:, 1], B[:, 2]
        ear = ease(.0665, .0705, x) * ease(-.066, -.058, y) * ease(.026, .018, y) * ease(.018, .010, z) * ease(-.052, -.044, z)
        nose = ease(.027, .0175, x) * ease(-.060, -.052, y) * ease(.006, -.018, y) * ease(.082, .090, z)
        # Where the mouth's points lie along it, and which of them are the upper lip's.
        self.lips = []
        for r in L.mouth[:4]:
            a = b.P[r, 0]
            i, last = int(np.argmax(a)), int(np.argmin(a))
            step = 1 if b.P[r[(i + 5) % 24], 1] > b.P[r[(i - 5) % 24], 1] else -1
            top = np.zeros(24, bool)
            while True:
                top[i] = True
                if i == last:
                    break
                i = (i + step) % 24
            self.lips.append((r, a / np.where(a > 0, a.max(), -a.min()), top))
        # First everything goes roughly to its place, smoothly.
        src, to = [], []

        def put(p, q):
            src.append(np.atleast_2d(np.asarray(p, np.float64))); to.append(np.atleast_2d(np.asarray(q, np.float64)))
        for s in (1, -1):
            put(B[L.eye[s][4]], lid_ring(H, face, s, 4))
        r, u, t = self.lips[3]
        put(B[r], mouth_ring(H, face, 3, u, t))
        for k, q in H["marks"].items():
            for s in (1, -1) if M[k][0] else (1,):
                put(np.array(M[k]) * [s, 1, 1], np.array(q) * [s, 1, 1])
        e = np.nonzero(ear > .9)[0][::9]
        for s in (1, -1):
            j = e[B[e, 0] * s > 0]
            c = np.array([.070 * s, -.018, -.016])
            put(B[j], (B[j] - c) * H["ear_k"] + c + np.array(H["ear"]) * [s, 1, 1])
        P = B.copy()
        P[near] = follow(np.concatenate(src), np.concatenate(to), B[near])
        # Then it is laid on the form, evenly; ears, nose, lids and lips keep their own drawing.
        hold = np.maximum(ear, nose)
        for s in (1, -1):
            for r in [np.array([L.pole[s]])] + L.eye[s][:5]:
                hold[r] = 1
        for r in [np.array(L.back)] + L.mouth[:4]:
            hold[r] = 1
        self.set_lids(P); self.set_lips(P)
        k = ((1 - hold) * near)
        for i in range(H.get("even", 10)):
            P = P + (k * .5)[:, None] * (mean(P) - P)
            j = np.nonzero(k > .001)[0]
            Q = settle(face, P[j].astype(F), 3, .012)
            P[j] += (Q - P[j]) * k[j, None]
        P[:, 0] = np.where(np.abs(b.P[:, 0]) < 2e-4, 0, P[:, 0])
        self.P, self.near, self.edge, self.nose, self.ear = P, near, E, nose, ear
        self.set_lids(P); self.set_lips(P)
        inside = np.zeros(n, bool)                                 # the backs of the sockets are never seen
        for s in (1, -1):
            inside[L.pole[s]] = True
            inside[L.eye[s][0]] = True
        q = b.Q
        neck = near & (b.bone("clavicle*", "upperarm*", "spine_03") < .75) & (P[:, 1] > H.get("cut", -.200)) & (np.abs(P[:, 0]) < .062 + .1 * (P[:, 1] > -.12))
        self.keep = neck[q].all(1) & ~inside[q].any(1)
        from dress import biggest
        whole = {tuple(k) for k in biggest(q[self.keep]).tolist()}
        self.keep &= np.array([tuple(k) in whole for k in q.tolist()])

    def set_lids(self, P, close=0.):
        for s in (1, -1):
            for k in range(5):
                P[self.L.eye[s][k]] = lid_ring(self.H, self.face, s, k, close)

    def set_lips(self, P):
        H = self.H
        for k, (r, u, t) in enumerate(self.lips):
            P[r] = mouth_ring(H, self.face, k, u, t)
        i = np.array(self.L.back)                                  # the back of the mouth: a dark hollow
        up = self.b.P[i, 1] > np.median(self.b.P[i, 1])
        u = np.clip(self.b.P[i, 0] / .026, -1, 1)
        upper, lower = lip_lines(H)
        x = u * H["mouth_w"] * .90
        P[i] = np.stack([x, np.where(up, upper(u) + .003, lower(u) - .003), mouth_z(H, self.face, x, lower(u)) - .024], 1)


def face_normals(h, share=.62):
    """The face's own shading: its drawing without the small bumps, leaning towards the plain form under it."""
    P = h.P.astype(F)
    T = triangles(h.b.Q[h.keep], P)
    N = mesh_normals(P, T)
    M = slope(h.face, P, .006)
    k = np.full(len(P), share, F) * (1 - .72 * h.nose) * (1 - h.ear)
    for s in (1, -1):
        for r, a in zip(h.L.eye[s][1:4], (0, .15, .5)):
            k[r] *= a
    for r, a in zip(h.L.mouth[:4], (0, 0, .2, .6)):
        k[r] *= a
    k[np.array(h.L.back)] = 0
    return unit_rows(N * (1 - k)[:, None] + M * k[:, None]).astype(F)


def lip_mask(H, q):
    """1 on the lips."""
    upper, lower = lip_lines(H)
    t = np.abs(q[:, 0]) / H["mouth_w"]
    full = np.sqrt(np.maximum(1 - np.minimum(t, 1) ** 2.4, 0))
    u, l = upper(np.minimum(t, 1.02)), lower(np.minimum(t, 1.02))
    up, low = H["lip_u"] * (.12 + .88 * full), H["lip_l"] * (.12 + .88 * full)
    on = np.where(q[:, 1] > (u + l) / 2, ease(up + .0010, up - .0006, q[:, 1] - u), ease(low + .0012, low - .0008, l - q[:, 1]))
    return on * ease(1.05, 1.0, t) * (q[:, 2] > .045)


def mouth_mask(H, face, q):
    """1 on the dark behind the lips."""
    upper, lower = lip_lines(H)
    t = np.abs(q[:, 0]) / H["mouth_w"]
    near = (t < 1.02) & (q[:, 1] < upper(np.minimum(t, 1)) + .008) & (q[:, 1] > lower(np.minimum(t, 1)) - .008) & (q[:, 2] > .03)
    out = np.zeros(len(q), F)
    if near.any():
        out[near] = ease(-.0022, -.0042, q[near, 2] - mouth_z(H, face, q[near, 0], q[near, 1]))
    return out


def teeth(H, face, cols=10):
    """One clean band of teeth behind the upper lip."""
    upper, _ = lip_lines(H)
    s, t = np.meshgrid(np.linspace(0, 1, 3), np.linspace(-1, 1, cols + 1), indexing="ij")
    s, t = s.ravel(), t.ravel()
    x = t * H["mouth_w"] * .96
    top = upper(t) + .0040
    y = top - s * (H["teeth"] * (1 - .30 * t ** 2) + .0040)
    z = mouth_z(H, face, x, np.full(len(x), H["mouth_y"])) - .0052 - .0006 * s
    P = np.stack([x, y, z], 1).astype(F)
    n = cols + 1
    i, j = np.meshgrid(np.arange(2), np.arange(cols), indexing="ij")
    a = (i * n + j).ravel()
    T = np.stack([a, a + 1, a + n + 1, a, a + n + 1, a + n], 1).reshape(-1, 3).astype(np.int32)
    N = unit_rows(np.stack([P[:, 0] * 9, np.full(len(P), .30, F), np.ones(len(P), F)], 1).astype(F))
    return P, N, face_out(P, N, T)


if __name__ == "__main__":
    for who in ("male", "female"):
        b = Body(who)
        l = Loops(b)
        print(who, "eyes", {s: [len(r) for r in e] for s, e in l.eye.items()}, "mouth back", len(l.back), [len(r) for r in l.mouth])
        for k, r in enumerate(l.eye[1]):
            print("  eye", k + 1, (b.P[r[[0, 4, 8, 12]]] * 1000).round(1).tolist())
        for k, r in enumerate(l.mouth):
            print("  mouth", k + 1, (b.P[r[[0, 6, 12, 18]]] * 1000).round(1).tolist())
