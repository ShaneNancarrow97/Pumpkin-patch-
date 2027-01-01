"""A head from the neck up, as the owners share it: skull, cheeks, jaw, nose, lips, ears, and lids that are part of the
skin and can close over the eyes. The measures come from each owner's own table. The head's own zero is between the
ears at the height of the eyes; x is the owner's left, y up, z forwards. Both halves are worked out as one."""
import numpy as np
from sdf import *

LID = 1.085                                                        # how far the lids stand off the middle of the eye


# ---- the mouth -----------------------------------------------------------------------------------------------------
def lip_lines(H):
    """How high the upper and the lower lip's edges run at a distance x from the middle, and how wide the mouth is."""
    w, y, up, gap, bow = H["mouth_w"], H["mouth_y"], H["mouth_up"], H["mouth_gap"], H["mouth_bow"]

    def upper(x):
        t = np.clip(x / w, 0, 1)
        return y + up * t ** 2.2 + gap * .42 * (1 - t ** 2.6) - bow * np.exp(-(x / .0065) ** 2)

    def lower(x):
        t = np.clip(x / w, 0, 1)
        return y + up * t ** 2.2 - gap * .58 * (1 - t ** 2.4)
    return upper, lower, w


def lips(H):
    """Two rolls that follow the mouth's edges and thin out into its corners."""
    upper, lower, mw = lip_lines(H)
    xs = np.linspace(0, mw * 1.02, 13)
    t = xs / (mw * 1.02)
    zs = H["mouth_z"] - (xs / mw) ** 2 * H["mouth_wrap"]
    full = np.sqrt(np.maximum(1 - t ** 2.2, 0))
    u = np.stack([xs, upper(xs) + H["lip_u"] * (.35 + .5 * full), zs - .001, H["lip_u"] * (.30 + .70 * full)], 1).astype(F)
    l = np.stack([xs, lower(xs) - H["lip_l"] * (.30 + .55 * full), zs - .0015, H["lip_l"] * (.24 + .76 * full)], 1).astype(F)
    return u, l


def lip_part(H, P):
    """1 on the lips, 0 off them (for the paint)."""
    q = P.copy()
    q[:, 0] = np.abs(q[:, 0])
    u, l = lips(H)
    return np.maximum(ease(.0022, -.0004, tube(q, u) - .0006), ease(.0026, -.0004, tube(q, l) - .0008))


# ---- the eyes ------------------------------------------------------------------------------------------------------
def lid_edges(H):
    """How high (degrees) the open lids' edges stand over the middle of the eye, from the inner corner to the outer."""
    a = H["lids"]

    def up(t):
        t = np.clip(t, 0, 1)
        return a["tilt"] * (t - .5) * 2 + a["up"] * np.maximum(np.sin(np.pi * t ** a["lean"]), 0) ** .74

    def low(t):
        t = np.clip(t, 0, 1)
        return a["tilt"] * (t - .5) * 2 - a["low"] * np.maximum(np.sin(np.pi * t ** a["lean_low"]), 0) ** .84
    return up, low


def round_eye(H, q):
    """For points on the left half: how far from the middle of the eye, how far across the opening (0 inner corner,
    1 outer) and how many degrees above its middle."""
    ex, ey, ez = H["eye"]
    a = H["lids"]
    x, y, z = q[:, 0] - F(ex), q[:, 1] - F(ey), q[:, 2] - F(ez)
    r = np.sqrt(np.maximum(x * x + y * y + z * z, 1e-12))
    lon = np.degrees(np.arctan2(x, z))
    lat = np.degrees(np.arcsin(np.clip(y / r, -1, 1)))
    return r, ((lon - a["out"]) / a["span"] + 1) / 2, lat


def on_eye(H, side, t, high, r):
    """The other way round: a spot at that share across, that many degrees up, that far from the middle of the eye."""
    ex, ey, ez = H["eye"]
    a = H["lids"]
    lon, lat = np.radians(a["span"] * (2 * np.asarray(t) - 1) + a["out"]), np.radians(high)
    r = np.asarray(r)
    return np.stack([side * (ex + r * np.sin(lon) * np.cos(lat)), ey + r * np.sin(lat) * np.ones_like(lon), ez + r * np.cos(lon) * np.cos(lat)], -1).astype(F)


def eye_gap(H, q):
    """Negative inside the opening between the lids, in metres along the ball."""
    r, t, lat = round_eye(H, q)
    up, low = lid_edges(H)
    ends = (np.abs(t - .5) - .5) * 2 * H["lids"]["span"]
    return np.radians(np.maximum(np.maximum(lat - up(t), low(t) - lat), ends)).astype(F) * r, r


def shut(H, P):
    """Where every point goes when the eyes close: the upper lid slides down over the ball to the lower one."""
    P = P.copy()
    up, low = lid_edges(H)
    side = np.where(P[:, 0] < 0, -1, 1)
    q = P.copy()
    q[:, 0] = np.abs(q[:, 0])
    r, t, lat = round_eye(H, q)
    R = H["eye_r"]
    near = (r < R * 1.6) & (q[:, 2] > H["eye"][2] - R * .2) & (t > -.35) & (t < 1.35)
    u, l = up(t), low(t)
    meet = l + 2.5 * np.sin(np.pi * np.clip(t, 0, 1))
    mid = (u + l) / 2
    over = lat >= mid
    fade = ease(1.6, 1.16, r / R) * ease(-.30, .0, t) * ease(1.30, 1., t)
    move = np.where(over, (meet - u) * ease(50, 0, lat - u), (meet - 1 - l) * ease(24, 0, l - lat)) * fade
    new = on_eye(H, 1, t, lat + move, np.where(np.abs(move) > .3, np.maximum(r, R * 1.03), r))
    new[:, 0] *= side
    P[near] = new[near]
    return P


def open_jaw(H, P, deg=8.):
    """Where every point goes when the mouth opens to speak: the jaw drops about the joint below the ears."""
    pivot = np.array([0, -.035, -.005], F)
    q = P - pivot
    y0 = H["mouth_y"] - H["mouth_gap"] * .1
    x = np.abs(P[:, 0])
    t = np.clip(x / H["mouth_w"], 0, 1.6)
    seam = y0 + H["mouth_up"] * np.minimum(t, 1) ** 2.2
    soft = .004 + .030 * ease(.7, 1.6, t) + .02 * ease(.03, -.03, P[:, 2] - .06)
    k = ease(soft, -soft, P[:, 1] - seam) * ease(-.02, .05, P[:, 2]) * ease(-.215, -.185, P[:, 1])
    a = np.radians(deg) * k
    y, z = q[:, 1] * np.cos(a) - q[:, 2] * np.sin(a), q[:, 1] * np.sin(a) + q[:, 2] * np.cos(a)
    return np.stack([P[:, 0] * (1 - .05 * k), y + pivot[1], z + pivot[2]], 1).astype(F)


# ---- the head ------------------------------------------------------------------------------------------------------
def head(H, holes=True):
    ex, ey, ez = H["eye"]
    R = H["eye_r"]
    upper, lower, mw = lip_lines(H)
    mz = H["mouth_z"]
    ear = turn(0, 24, -8)
    lu, ll = lips(H)
    crease = spline(np.array(H["crease"][0]), 6)

    def skin(p):
        q = p.copy()
        q[:, 0] = np.abs(q[:, 0])
        d = egg(q, H["skull"][0], H["skull"][1])
        d = smin(d, egg(q, H["face"][0], H["face"][1]), .05)
        for a, b, ra, rb, k in H["bones"]:
            d = smin(d, rod(q, a, b, ra, rb), k)
        for c, r, k in H["flesh"]:
            d = smin(d, egg(q, c, r), k)
        # A shallow place for each eye, under the brow; the lids then swell out of it over the ball.
        s = H["socket"]
        d = smax(d, -egg(q, s[0], s[1]), s[2])
        d = smin(d, rod(q, *H["brow"][0]), H["brow"][1])
        d = smin(d, ball(q, (ex, ey, ez), R * LID), H["lid_k"])
        # Nose: a bridge that widens to a tip, with its wings.
        n = H["nose"]
        nose = rod(q, n["top"], n["tip"], n["r"][0], n["r"][1])
        nose = smin(nose, egg(q, n["ball"][0], n["ball"][1]), .014)
        nose = smin(nose, egg(q, n["wing"][0], n["wing"][1], turn(0, 18, 0)), .010)
        d = smin(d, nose, n["k"])
        d = smax(d, -egg(q, n["nostril"][0], n["nostril"][1], turn(-30, 14, 0)), .003)
        # Mouth: the mound it sits on, the lips, and the way in between them.
        d = smin(d, egg(q, *H["muzzle"][0]), H["muzzle"][1])
        d = smin(smin(d, tube(q, lu), .007), tube(q, ll), .007)
        if holes:
            mouth = np.maximum(np.maximum(q[:, 1] - upper(q[:, 0]), lower(q[:, 0]) - q[:, 1]), np.maximum(q[:, 0] - mw, (mz - .046) - q[:, 2]))
            d = smax(d, -mouth, .0030)
        # A soft crease from the wing of the nose round to the corner of the mouth.
        d = d + H["crease"][2] * np.exp(-(nearest(q, crease)[0] / H["crease"][1]) ** 2)
        # Ears: a shell with a hollow and a lobe.
        e = H["ear"]
        o = egg(q, e, H["ear_r"], ear)
        o = smax(o, -egg(q, (e[0] + .010, e[1] + .004, e[2] + .008), (.011, H["ear_r"][1] * .62, H["ear_r"][2] * .56), ear), .005)
        o = smin(o, egg(q, (e[0] - .001, e[1] - H["ear_r"][1] * .80, e[2] + .006), (.009, .011, .010)), .008)
        d = smin(d, o, .010)
        d = smin(d, rod(q, *H["neck"]), H["neck_k"])
        if holes:
            gap, r = eye_gap(H, q)
            front = q[:, 2] > ez
            d = np.where(front, smax(d, -np.maximum(gap, R * .80 - r), .0016), d)
        return d
    return skin


def soft_normals(H, sdf, P, share=.74):
    """The face's own shading: its form without the small bumps, leaning towards a plain round head."""
    N = slope(sdf, P, .0045)
    c = np.array([0, H["face"][0][1] * .4, -.03], F)
    round_ = unit_rows((P - c) / np.array(H["skull"][1], F) ** 2)
    nose = np.exp(-(((P - np.array(H["nose"]["ball"][0], F)) / np.array([.030, .034, .030], F)) ** 2).sum(1))
    ears = ease(H["ear"][0] - .012, H["ear"][0] + .002, np.abs(P[:, 0]))
    k = share * ease(-.21, -.14, P[:, 1]) * (1 - .55 * nose) * (1 - .8 * ears)
    return unit_rows(N * (1 - k)[:, None] + round_ * k[:, None])


def inside_mouth(H, q):
    """1 on the dark behind the lips."""
    x = np.abs(q[:, 0])
    return ((q[:, 2] < H["mouth_z"] - .0085 - (x / H["mouth_w"]) ** 2 * H["mouth_wrap"]) & (x < H["mouth_w"] * 1.01) & (np.abs(q[:, 1] - H["mouth_y"] - .004) < .020) & (q[:, 2] > H["mouth_z"] - .060)) * 1.


def teeth(H, gaps=True):
    upper, lower, mw = lip_lines(H)
    mz = H["mouth_z"]

    def f(p):
        x = np.abs(p[:, 0])
        front = p[:, 2] - (mz - .0085 - (x / mw) ** 2 * (H["mouth_wrap"] + .004))
        top = p[:, 1] - (upper(x) + .004)
        low = (upper(x) - H["teeth"] * (1 - .25 * (x / mw) ** 2)) - p[:, 1]
        m = np.mod(x + 1e-5, .0088)
        gap = (.0008 if gaps else 0) * np.exp(-(np.minimum(m, .0088 - m) / .0009) ** 2)
        return np.maximum(np.maximum(front + gap, -front - .006), np.maximum(np.maximum(top, low), x - mw * .97))
    return f


def tongue(H):
    return lambda p: egg(p, (0, H["mouth_y"] - H["mouth_gap"] * .58 - .004, H["mouth_z"] - .026), (H["mouth_w"] * .62, .0085, .018))


# ---- what goes on the eyes -----------------------------------------------------------------------------------------
def patch(rows, cols, at):
    """A sheet of quads: at(i/rows, j/cols) -> points."""
    s, t = np.meshgrid(np.linspace(0, 1, rows + 1), np.linspace(0, 1, cols + 1), indexing="ij")
    P = at(s.ravel(), t.ravel()).astype(F)
    n = cols + 1
    i, j = np.meshgrid(np.arange(rows), np.arange(cols), indexing="ij")
    a = (i * n + j).ravel()
    q = np.stack([a, a + 1, a + n + 1, a, a + n + 1, a + n], 1).reshape(-1, 3)
    return P, q.astype(np.int32), s.ravel(), t.ravel()


def outwards(H, side, P):
    ex, ey, ez = H["eye"]
    return unit_rows(P - np.array([side * ex, ey, ez], F))


def lash_line(H, side, thick=(1.5, 4.5), wing=.10, lift=6., low=False, close=0.):
    """The dark line along a lid's edge, thicker towards the outer corner and drawn out past it."""
    up, lo = lid_edges(H)
    R = H["eye_r"]
    edge = lo if low else up

    def at(a, t):
        s = np.clip(t, 0, 1) * (1 + (wing if not low else 0)) + .0
        k = np.minimum(s, 1)
        e = edge(k) + (lo(k) + 2 * np.sin(np.pi * k) - edge(k)) * close + np.maximum(s - 1, 0) / max(wing, 1e-6) * lift * (1 - .6 * close)
        w = (thick[0] + (thick[1] - thick[0]) * np.minimum(s, 1) ** 1.6) * np.clip((1 + wing - s) / max(wing, 1e-6), 0, 1) ** .7 * ease(0, .10, t)
        if low:
            w = thick[0] * ease(0, .2, t) * ease(1.02, .9, t)
        d = (-1 if low else 1)
        rows = np.array([1.004, LID + .008, LID + .012, LID + .004])
        r = np.interp(a, [0, .34, .67, 1], rows) * R
        h = np.interp(a, [0, .34, .67, 1], [-.2, -.6, .5, 1.]) * w
        return on_eye(H, side, s, e + d * h, r)
    P, T, s, t = patch(3, 18, at)
    N = outwards(H, side, P)
    return P, N, face_out(P, N, T)


def lashes(H, side, long, wing, n=9, first=.20, wide=.028):
    """A fan of lashes along the upper lid, longest at its outer corner. Seen from both sides."""
    R = H["eye_r"]
    up, _ = lid_edges(H)
    pts, faces, nor = [], [], []
    for i in range(n):
        t = first + (1.04 - first) * i / (n - 1)
        l = long * (.40 + .80 * t ** 1.4) * (1.2 if i == n - 1 else 1)
        lean = .02 + wing * t ** 2
        e = float(up(np.array([min(t, 1)]))[0]) + max(t - 1, 0) * 30
        base = len(pts)
        for tt, out, h in ((t - wide, LID + .006, .5), (t + wide, LID + .006, .5), (t + lean, LID + l * .55, 9), (t + lean * 1.7, LID + l, 21)):
            pts.append(on_eye(H, side, np.array([tt]), e + h, R * out)[0])
        faces += [[base, base + 1, base + 2], [base, base + 2, base + 3], [base + 1, base + 3, base + 2]]
    P, T = np.array(pts, F), np.array(faces, np.int32)
    N = outwards(H, side, P)
    return np.concatenate([P, P]), np.concatenate([N, N]), np.concatenate([T, T[:, ::-1] + len(P)])


def eyeball(H, side, rows=10, cols=20):
    ex, ey, ez = H["eye"]
    R = H["eye_r"]

    def at(a, t):
        # A cap that faces forwards, with rings about the way the eye looks: closer together over the iris.
        th, ph = np.radians(68) * (a * .6 + a * a * .4), 2 * np.pi * t
        return np.stack([side * ex + R * np.sin(th) * np.cos(ph), ey + R * np.sin(th) * np.sin(ph), ez + R * np.cos(th)], -1)
    P, T, a, t = patch(rows, cols, at)
    N = outwards(H, side, P)
    return P, N, face_out(P, N, T)


def paint_eye(H, P, side, iris):
    """The eye's own colours, by where a point lies about the way it looks: a plain iris, deep above and bright below."""
    ex, ey, ez = H["eye"]
    R = H["eye_r"]
    x, y = (P[:, 0] - side * ex) / R, (P[:, 1] - ey) / R
    r, big = np.hypot(x, y), H["iris"]
    c = np.array([.985, .965, .97]) * (1 - .26 * ease(.16, .54, y))[:, None]  # the upper lid's shadow on the white
    deep, mid, light = [np.array(k) for k in iris]
    k = r / big
    tone = mid + (light - mid) * ease(.0, .80, -y / big)[:, None]
    tone = tone + (deep - tone) * (.80 * ease(-.10, .80, y / big))[:, None]
    tone = deep + (tone - deep) * ease(1.00, .82, k)[:, None]
    inside = ease(1.03, .97, k)[:, None]
    c = c * (1 - inside) + tone * inside
    pupil = ease(.50, .43, k)[:, None]
    c = c * (1 - pupil) + np.array([.055, .032, .050]) * pupil
    for gx, gy, gr, s in ((-.30, .34, .27, 1.), (.30, -.36, .13, .75)):      # two lights caught in it
        g = ease(gr * 1.10, gr * .88, np.hypot(x / big - gx, y / big - gy))[:, None] * s
        c = c * (1 - g) + g
    return np.clip(c, 0, 1)


def teeth_net(H, cols=10):
    """One clean band of teeth behind the upper lip."""
    upper, lower, mw = lip_lines(H)

    def at(s, t):
        x = (t * 2 - 1) * mw * .97
        k = np.abs(x) / mw
        y = upper(np.abs(x)) + .005 - s * (H["teeth"] * (1 - .22 * k ** 2) + .005)
        return np.stack([x, y, H["mouth_z"] - .0078 - k ** 2 * (H["mouth_wrap"] + .003) - .0010 * s], 1)
    P, T, s, t = patch(2, cols, at)
    N = unit_rows(np.stack([P[:, 0] * 6, np.full(len(P), .30, F), np.ones(len(P), F)], 1).astype(F))
    return P, N, face_out(P, N, T)
