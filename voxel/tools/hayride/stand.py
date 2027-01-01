"""The one that is a coat stand. Read into people.py after household.py, whose names it uses; its coat has been hung up by drape.py.

Everything here is made twice: as fine as it would be in the hand, for what is painted from it (its edges, its
hollows, its folds), and as plain as its outline allows, for the game. What is plain knows how it lies flat."""
import cutout


# ---- made fine, and made plain ----
def curving(P, F, N, *spreads):
    """How far each point stands out from what is round it (+ an edge, - a hollow), evened out over so many steps; each about -1 to 1."""
    e = np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]); A = csr_matrix((np.ones(len(e) * 2), (np.r_[e[:, 0], e[:, 1]], np.r_[e[:, 1], e[:, 0]])), (len(P), len(P))); s = np.maximum(np.asarray(A.sum(1)).ravel(), 1); out = []
    for times in spreads:
        Q = P
        for _ in range(times): Q = (A @ Q) / s[:, None]
        h = ((P - Q) * N).sum(1); out.append(np.clip(h / (np.percentile(np.abs(h), 94) + 1e-9), -1.5, 1.5))
    return np.stack(out, 1)


class Told:
    """What is known of the fine points, asked of anywhere near them."""
    def __init__(self, P, *cols): self.tree = cKDTree(P); self.cols = np.concatenate([c.reshape(len(P), -1).astype(float) for c in cols], 1)
    def __call__(self, P, k=3): d, i = self.tree.query(P, k, workers=int(os.environ.get("THREADS", "4"))); w = 1 / (d + 1e-5) ** 2; return (self.cols[i] * (w / w.sum(1, keepdims=True))[..., None]).sum(1).T


def chiselled(field, lo, hi, step, soft=.5, rough=4):
    """Like skinned(), but only looked at closely where the surface is."""
    from scipy.ndimage import map_coordinates
    lo = np.array(lo, float); n = [int(np.ceil((b - a) / step / rough)) * rough + 1 for a, b in zip(lo, hi)]; grid_ = lambda s, m: np.stack(np.meshgrid(*[lo[i] + np.arange(m[i]) * s for i in range(3)], indexing="ij"), -1); m = [(k - 1) // rough + 1 for k in n]; C = grid_(step * rough, m); D = np.concatenate([field(q) for q in np.array_split(C.reshape(-1, 3), 8)]).reshape(m)
    at = np.stack(np.meshgrid(*[np.arange(k) / rough for k in n], indexing="ij")); E = map_coordinates(D, at.reshape(3, -1), order=1).reshape(n); on = np.abs(E) < step * rough * 1.6; E[on] = np.concatenate([field(q) for q in np.array_split(lo + np.argwhere(on) * step, 16)]); E = gaussian_filter(E, soft) if soft else E; v, f, _, _ = marching_cubes(E, 0, gradient_direction="descent"); return v * step + lo, f.astype(np.int64)


def bends(x, r, tol):
    """Which of these points a line has to go through to stay within `tol` of them all."""
    keep = {0, len(x) - 1}; todo = [(0, len(x) - 1)]
    while todo:
        a, c = todo.pop()
        if c - a < 2: continue
        q = r[a] + (r[c] - r[a]) * (x[a:c + 1] - x[a]) / max(1e-9, x[c] - x[a]); d = np.abs(r[a:c + 1] - q); k = a + int(np.argmax(d))
        if d.max() > tol: keep.add(k); todo += [(a, k), (k, c)]
    return np.array(sorted(keep))


class Made:
    """Parts put together: fine points and plain ones, whose bone each belongs to, and what else is known of the fine ones."""
    def __init__(self, names): self.names, self.fine, self.plain, self.flat, self.told = names, [], [], [], []
    def weigh(self, n, who):
        w = np.zeros((n, len(self.names)))
        for m, s in who: w[:, self.names.index(m)] = s
        return w
    def put(self, fine, plain, *who, told=None, **at):
        at_ = max([k.max() + 1 for _, k in self.flat] + [0]); self.flat.append((plain[2], np.full(len(plain[1]), at_)))
        for to, (P, F), i in ((self.fine, fine, 0), (self.plain, plain[:2], 1)): to.append((P, F, self.weigh(len(P), [(m, s[i] if isinstance(s, tuple) else s) for m, s in who]) if who else at["W"][i]))
        self.told.append(np.zeros((len(fine[0]), 1)) if told is None else told)
    def whole(self, which):
        at = np.cumsum([0] + [len(p[0]) for p in which]); return np.concatenate([p[0] for p in which]), np.concatenate([p[1] + a for p, a in zip(which, at)]), np.concatenate([p[2] for p in which])
    def layer(self, name, work, dense, **more): P, Q, W = self.whole(self.fine); return {"name": name, "tris": True, "P": P, "Q": Q, "W": W, "low": self.whole(self.plain), "uv": tuple(np.concatenate(x) for x in zip(*self.flat)), "work": work, "dense": dense, "snap": False, **more}


def turned(a, c, outline, sides=12, tol=.0005, twist=None, rings=170, even=0):
    """A length off the lathe, fine and plain; `outline` is its radius for 0 … 1 of the way. Returns both, and how far along each point is."""
    ax = norm(c - a); u = norm(np.cross(ax, [.13, .2, 1.])); v = np.cross(ax, u); L_ = np.linalg.norm(c - a)
    def ring(x, r, n):
        q = np.arange(n) / n * 2 * np.pi; r = r[:, None] * (1 + (0 if twist is None else twist(x[:, None], q[None]))); P = a + x[:, None, None] * (c - a) + np.broadcast_to(r, (len(x), n))[..., None] * (np.cos(q)[None, :, None] * u + np.sin(q)[None, :, None] * v); P = np.concatenate([P.reshape(-1, 3), [a + ax * x[0] * L_, a + ax * x[-1] * L_]]); m = len(x)
        i, j = np.meshgrid(np.arange(m - 1), np.arange(n), indexing="ij"); i, j = i.ravel(), j.ravel(); k = (j + 1) % n; at = lambda i, j: i * n + j; e = np.arange(n); g = (e + 1) % n; z = m * n; return P, np.concatenate([np.c_[at(i, j), at(i, k), at(i + 1, k)], np.c_[at(i, j), at(i + 1, k), at(i + 1, j)], np.c_[np.full(n, z), g, e], np.c_[np.full(n, z + 1), at(m - 1, e), at(m - 1, g)]]), np.r_[np.repeat(x, n), x[0], x[-1]], x, r[:, 0]
    x = np.linspace(0, 1, rings); r = outline(x); keep = np.linspace(0, rings - 1, even).astype(int) if even else bends(x * L_, r, tol); f, p = ring(x, r, 30), ring(x[keep], r[keep], sides); rr = p[4]; v = np.r_[0, np.cumsum(np.hypot(np.diff(p[3]) * L_, np.diff(rr)))]; wide = 2 * np.pi * np.percentile(r, 70); flat = np.concatenate([cutout.tube(v, sides, wide), cutout.lid(0, sides, wide, rr[0], True), cutout.lid(v[-1], sides, wide, rr[-1], False)]); return f[:2], (*p[:2], flat), (f[2], p[2])


def spread(P, n, m, round_=False, flip=False):
    """Triangles for a cloth of n by m points."""
    i, j = np.meshgrid(np.arange(n if round_ else n - 1), np.arange(m - 1), indexing="ij"); i, j = i.ravel(), j.ravel(); k = (i + 1) % n; a, b, c, d = i * m + j, i * m + j + 1, k * m + j + 1, k * m + j; F = np.concatenate([np.c_[a, b, c], np.c_[a, c, d]]); return F[:, ::-1] if flip else F


class Hung:
    """A cloth that has hung: asked for any place on it, between its threads too."""
    def __init__(self, G, round_=False):
        from scipy.interpolate import RectBivariateSpline
        self.n, self.m = G.shape[:2]; self.round_ = round_; e = 4 if round_ else 0; G = np.concatenate([G[-e:], G, G[:e]]) if round_ else G; self.s = [RectBivariateSpline(np.arange(-e, self.n + e), np.arange(self.m), G[..., k], kx=3, ky=3, s=0) for k in range(3)]
    def __call__(self, i, j):
        i = np.mod(i, self.n) if self.round_ else np.clip(i, 0, self.n - 1); j = np.clip(j, 0, self.m - 1); g = lambda **k: np.stack([s.ev(i, j, **k) for s in self.s], -1); return g(), norm(np.cross(g(dy=1), g(dx=1)))


def threads(G, n, m, round_=False):
    """Which of a cloth's threads to keep, so many round and so many down: more of them where it folds."""
    def pick(G, n, even, loop):
        t = norm(np.diff(G, axis=0)); turn = np.r_[0, np.arccos(np.clip((t[1:] * t[:-1]).sum(-1), -1, 1)).mean(1), 0]; w = np.cumsum(even * turn.mean() + gaussian_filter(turn, 1.0)); w = (w - w[0]) / (w[-1] - w[0]); return np.unique(np.searchsorted(w, np.linspace(0, 1, n)).clip(0, len(G) - 1))
    return pick(G, n, .8, round_), pick(G.transpose(1, 0, 2), m, 1.5, False)


def sheeted(u, v, thick, round_=False, ends=True):
    """How doubled()'s outside lies flat: the cloth, and its edges turned out beyond it."""
    n, m, q = len(u) - round_, len(v), thick / 2; out = [cutout.cloth(u, v)]; sg = np.sign(v[-1] - v[0]); su = np.sign(u[-1] - u[0])
    def strip(line, step):
        for o in (0, 1): a, b, c, d = (line[:-1] + step * o * q, line[:-1] + step * (o + 1) * q, line[1:] + step * (o + 1) * q, line[1:] + step * o * q); yield np.stack([a, b, c], 1); yield np.stack([a, c, d], 1)
    bottom, top = np.c_[u, np.full(len(u), v[-1])], np.c_[u, np.full(len(u), v[0])]; out += strip(bottom, np.array([0, sg]))
    if ends: t = top[:-1][::-1] if round_ else top[::-1]; t = np.r_[t, [t[-1] * 2 - t[-2]]] if round_ else t; out += strip(t, np.array([0, -sg]))
    if not round_: out += [*strip(np.c_[np.full(m, u[0]), v], np.array([-su, 0])), *strip(np.c_[np.full(m, u[-1]), v][::-1], np.array([su, 0]))]
    return np.concatenate(out)


def doubled(P, N, n, m, thick, round_=False, ends=True):
    """A cloth with a thickness: its outside with the edges turned in, and its lining."""
    F = spread(P, n, m, round_); inner = P - N * thick; k = np.arange(n * m).reshape(n, m); rim = [(k[:, -1], round_)] + ([(k[:, 0][::-1], round_)] if ends else []) + ([] if round_ else [(k[0], False), (k[-1][::-1], False)]); Q = [F]; X = [P]; at = len(P)
    for line, closed in rim: a = P[line]; b_ = inner[line]; h = (a + b_) / 2 + norm(a - P[line]) * 0; q = len(line); X += [a, h, b_]; e = np.arange(q if closed else q - 1); g = (e + 1) % q; Q += [np.concatenate([np.c_[at + o + e, at + o + q + e, at + o + q + g], np.c_[at + o + e, at + o + q + g, at + o + g]]) for o in (0, q)]; at += 3 * q
    return np.concatenate(X), np.concatenate(Q), inner, F[:, ::-1]


@figure
def caller(out):
    """Somebody's hat and coat, on a stand in the hall. It has been there for as long as anyone remembers; and it has come to see you."""
    gaunt = {f"{part}/{s}-{k}": v for s in "lr" for part, k, v in (("cheek", "cheek-inner-decr", 1), ("cheek", "cheek-bones-incr", 1), ("eyes", "eye-push2-in", 1), ("ears", "ear-scale-decr", 1), ("ears", "ear-wing-decr", 1))}
    b = Body({**THIN, **LONG, **gaunt, "macrodetails/universal-male-old-minmuscle-minweight": 1.15, "head/head-oval": 1, "head/head-scale-vert-incr": 1, "head/head-scale-horiz-decr": 1, "chin/chin-height-incr": 1, "chin/chin-width-decr": 1, "nose/nose-scale-vert-incr": 1, "nose/nose-scale-horiz-decr": .9, "nose/nose-volume-decr": .5, "mouth/mouth-upperlip-volume-decr": 1, "mouth/mouth-lowerlip-volume-decr": 1, "mouth/mouth-scale-horiz-incr": .5, "caucasian/eyebrows-left-inner-up": 1, "caucasian/eyebrows-right-inner-up": 1, "caucasian/eye-left-opened-up": 1, "caucasian/eye-right-opened-up": 1})
    lip, throat = maw(b, spread=8, reach=(.075, .050)); sink(b, .0110, .0125, .0070); head0 = b.J["head"][1].copy()
    drawn(b, {"pelvis": (1.2, .75, .75, .1), "spine": (1.28, .74, .74, .1), "clavicle": (.72, .8, .8, .1), "neck": (2.9, .62, .80, .03), "head": (1.10, 1.0, 1.0, .1), "upperarm": (3.0, .50, .72, .045), "lowerarm": (2.95, .58, .88, .040), "hand": (1.42, .95, .95, .1), "thumb": (2.0, .80, .92, .012), **{f: (2.35, .74, .92, .012) for f in ("index", "middle", "ring", "pinky")}, "thigh": (1.95, .42, .62, .05), "calf": (1.75, .42, .70, .05), "foot": (1, .8, .8, .1), "ball": (2.3, .8, .8, .1)}); nails_long(b, .022)
    J = b.J; lift = -b.V[:13380, 1].min(); b.V[:, 1] += lift; b.eyes = [e + [0, lift, 0] for e in b.eyes]; b.face = b.face + [0, lift, 0]
    for j in J.values():
        for i in (1, 2): j[i] = None if j[i] is None else j[i] + [0, lift, 0]
    to = lambda p: J["head"][1] + (p - head0) * [1.0, 1.10, 1.0]; lip, throat = to(lip), to(throat); nk = J["neck_01"][1]; mid = np.array([0, 0, nk[2] - .012]); hem = nk[1] - 1.30; waist = nk[1] - .56
    extra = {"eye_l": ["head", b.eyes[0]], "eye_r": ["head", b.eyes[1]], **{k: [("spine_01" if v[0] == "pelvis" else v[0]), v[1]] for k, v in hem_bones(mid, waist, hem, .23).items()}}; shoulder = {s: np.array([x * .142, nk[1] - .105, mid[2]]) for s, x in (("l", 1), ("r", -1))}; cuff = {s: np.array([x * .172, nk[1] - .90, mid[2] + .030]) for s, x in (("l", 1), ("r", -1))}; elbow = {s: np.array([x * .186, nk[1] - .50, mid[2] - .004]) for s, x in (("l", 1), ("r", -1))}
    for s in "lr":
        for i, q in enumerate((shoulder[s] - [0, .02, 0], (shoulder[s] + elbow[s]) / 2 - [0, .07, 0], (elbow[s] + cuff[s]) / 2)): extra[f"hair_{s}{i + 1}"] = ["spine_03" if i == 0 else f"hair_{s}{i}", q]
    names = b.names + list(extra); n = len(names); made = tailored(out, b, names, nk, mid, waist, hem) + joinery(b, names, nk); head, eye = carving(b, names, lip, throat); J["jaw"][1] = lip - [0, .004, .175]
    build("caller", b, made + head, out, size=2048, extra=extra, far=2400)


# ---- its coat ----
def quarters(P, c):
    """Whose each thread of the skirt is: nearly all of the front goes with the front, so that a knee lifts all of it and does not come through beside it."""
    a = np.abs(np.arctan2(P[:, 0] - c[0], P[:, 2] - c[2])); f, h = 1 - smooth(.95, 1.45, a), smooth(1.75, 2.25, a); side = 1 - f - h; return [f, side * (P[:, 0] > c[0]), h, side * (P[:, 0] <= c[0])]


def tailored(out, b, names, nk, mid, waist, hem):
    """An overcoat of somebody's: herringbone gone green, a velvet collar, a striped lining. Nothing has been in it for years."""
    from scipy.ndimage import gaussian_filter1d
    d = np.load(os.environ.get("COAT") or os.path.join(out, "..", "coat.npz")); set_ = np.array([0, nk[1], mid[2]]); cut, body = d["cut"].astype(float), d["body"].astype(float) + set_; A_, D_ = body.shape[:2]; coat = Hung(gaussian_filter(body, (.55, .55, 0))); n = len(names); BAN = HAND + ("upperarm", "lowerarm", "thigh", "calf", "foot", "ball", "head", "jaw", "neck")
    along = np.concatenate([np.zeros((1, D_)), np.cumsum(np.linalg.norm(np.diff(cut, axis=0), axis=2), 0)]); round_ = along[-1]; row = lambda y: (-.018 - y) / 1.30 * (D_ - 1); down = lambda j: -.018 - j / (D_ - 1) * 1.30
    def col(j, u):   # the thread that is `u` metres from the left front edge; less than nothing counts from the right one
        j, u = np.broadcast_arrays(np.asarray(j, float), np.asarray(u, float)); out_ = np.empty(j.shape); k = np.clip(np.round(j).astype(int), 0, D_ - 1)
        for r in np.unique(k): m = k == r; out_[m] = np.interp(np.where(u[m] < 0, round_[r] + u[m], u[m]), along[:, r], np.arange(A_))
        return out_
    # the cloth itself, twice as fine as it hung, and its thickness
    i, j = np.meshgrid(np.linspace(0, A_ - 1, 2 * A_ - 1), np.linspace(0, D_ - 1, 2 * D_ - 1), indexing="ij"); nn_, mm_ = i.shape; P, N = coat(i.ravel(), j.ravel()); i, j = i.ravel(), j.ravel(); from scipy.ndimage import map_coordinates; u = map_coordinates(along, [i, j], order=1); y = down(j); whole_ = np.interp(y, down(np.arange(D_))[::-1], round_[::-1]); bent = curving(P, spread(P, nn_, mm_), N, 3, 14)
    def weights(P, F, y, sleeve=None):
        W = follow(b, P, F, n, ban=BAN)
        if sleeve: return hung(names, P, W * 0 + np.eye(n)[names.index("spine_03")], {f"hair_{sleeve}": (np.ones(len(P)), [.0, .36, .68])}, np.clip((-.13 - y) / .86, 0, 1), .0, .06)
        return hung(names, P, W, {k: (l, [.08, .52]) for k, l in zip(SIDES, quarters(P, mid))}, (waist - nk[1] - y) / (waist - hem), .02, .25)
    W = weights(P, spread(P, nn_, mm_), y); layers = []
    hole = lambda u, y, w: np.min([np.hypot((u - f * w) / .050, (y + .165) / .066) for f in (.262, .738)], 0) - 1
    def rotten(q, y, seed, edge=None):   # moths, and a hem that has been trodden on
        gone = fbm(q, .045, seed + 21, 3) * .5 + .5 + .03 * noise(q, .006, seed + 25); g = gone > .955
        return (g | torn(q, edge, .085, .06, seed + 11) if edge is not None else g), smooth(.90, .95, gone)
    def wool(C0, u, y, N, bent, q, seed):   # the weave, where it has been rubbed, and where it has lain in folds
        zig = np.abs((u / .022) % 1 - .5) * 2; twill = np.sin(2 * np.pi * (y / .0052 + 2.1 * zig)); nap = fbm(q, .012, seed); far = fbm(q, .14, seed + 1); edge, fold = np.clip(bent[0], 0, 1.5), np.clip(-bent[1], 0, 1.5); ridge = np.clip(bent[1], 0, 1.5)
        C = np.array(C0) * (1 + .20 * twill + .16 * nap + .30 * far)[:, None]; C = C * (1 - .66 * np.minimum(1, fold))[:, None]; rub = np.clip(.75 * ridge + .35 * edge - .25 + .35 * nap, 0, 1); C = C + np.array([.062, .054, .038]) * rub[:, None]
        dust = smooth(.25, .95, N[:, 1] + .25 * nap) * (.6 + .4 * noise(q, .012, 36)); C = C * (1 - .7 * dust)[:, None] + np.array([.120, .108, .088]) * .7 * dust[:, None]; return .00028 * twill + .00035 * nap, C, np.clip(.90 - .10 * rub, .2, .93)
    def stitched(C, H, e, t, at=.0065, every=.0070):   # a line of stitches `e` from its edge, `t` along it
        line = np.exp(-((e - at) / .0011) ** 2); st = smooth(.18, .30, np.abs((t / every) % 1 - .5)) * line; rim = np.exp(-(e / .0022) ** 2); C = C * (1 - .55 * np.exp(-((e - at) / .0024) ** 2) * (1 - st))[:, None] + np.array([.085, .074, .050]) * (.75 * st + .55 * rim)[:, None]; return C, H - .0009 * line * (1 - st) + .0003 * st
    GREEN = (.034, .038, .031)
    def work(told, seed, lining=False, arm=False):
        def f(P, N, c, W, nm):
            u, y, w, b1, b2 = told(P); q = np.c_[u, y, 0 * u + seed]; off_ = np.minimum(u, w - u); edge = y + 1.318 if not arm else y + 1.03
            if arm: gone, pale = rotten(q, y, seed, np.where(y < -.95, edge, np.where(y > -.30, (-.135 - y) * 1.0 + .03, 9)))
            else: gone, pale = rotten(q, y, seed, np.where(y < -1.05, edge, 9)); h_ = hole(u, y, w); gone |= h_ + .20 * noise(q * [1, .4, 1], .009, 91) + .10 * noise(q, .003, 92) < 0
            if lining:   # striped once, like the inside of somebody's good coat
                s = (u / .017) % 1; stripe = smooth(.06, .10, s) * smooth(.52, .48, s); thin_ = smooth(.70, .74, s) * smooth(.80, .76, s); C = np.array([.062, .011, .014])[None] * (1 - stripe - thin_)[:, None] + np.array([.020, .016, .017]) * stripe[:, None] + np.array([.150, .115, .060]) * thin_[:, None]; old = fbm(q, .05, seed); C = C * (.72 + .45 * old)[:, None]; return .0002 * noise(q * [1, .2, 1], .003, 5), C, np.clip(.46 + .25 * old, .3, .9), gone
            H, C, R = wool(GREEN, u, y, N, (b1, b2), q, seed)
            if not arm:
                C, H = stitched(C, H, off_, y); back = np.abs(u - w / 2); side_ = np.min([np.abs(u - f_ * w) for f_ in (.30, .70)], 0); seam = np.exp(-(np.minimum(back, side_) / .0016) ** 2); C = C * (1 - .7 * seam)[:, None]; H = H - .0012 * seam; fray = smooth(.42, .04, h_)
            else: seam = np.exp(-(np.abs(u - w * .5) / .0016) ** 2); C = C * (1 - .7 * seam)[:, None]; H = H - .0010 * seam; fray = smooth(-.20, -.145, y) * .8; C, H = stitched(C, H, np.where(y < -.8, np.abs(y + .965), 9), u)
            # it has stood in the wet: a tide, with a pale line where it stopped; and the ends of it are all threads
            wet = -.98 if not arm else -.86; tide = y - wet - .05 * fbm(q, .10, seed + 4) - .012 * noise(q, .012, seed + 5); damp = smooth(.0, -.02, tide) * (.55 + .45 * smooth(0, -.25, tide)); C = C * (1 - .62 * damp)[:, None] + np.array([.030, .024, .013]) * .5 * damp[:, None] + np.array([.042, .038, .028]) * (np.exp(-((tide - .004) / .010) ** 2) * (.4 + .6 * smooth(-.3, .5, fbm(q, .05, seed + 6))))[:, None]; fray = np.maximum(fray, smooth(.075, .0, edge)); C = C + np.array([.085, .076, .055]) * (fray * (.35 + .65 * smooth(.0, .7, noise(q * [1, .1, 1], .0016, 7))) + .55 * pale)[:, None]
            return H + .0006 * fray * noise(q * [1, .1, 1], .0016, 8), np.clip(C, 0, 1), np.clip(R - .30 * damp, .3, .93), gone
        return f
    solid_ = lambda name, P, F, W, work, count, dense, **more: {"name": name, "tris": True, "P": P, "Q": F, "W": W, "work": work, "count": count, "dense": dense, **more}
    def sheet(name, P, N, nn_, mm_, u, y, w, bent, W, round_, seed, count, arm=False):
        across = .37 if arm else 1.30; X, F, inner, FI = doubled(P, N, nn_, mm_, .0050, round_); ka, kc = threads(P.reshape(nn_, mm_, 3), *count, round_); few = (ka[:, None] * mm_ + kc[None]).ravel(); Xp, Fp, innerp, FIp = doubled(P[few], N[few], len(ka), len(kc), .0050, round_); ua = np.r_[ka, nn_][:len(ka) + round_] / (nn_ if round_ else nn_ - 1) * across; va = kc / (mm_ - 1) * (-.89 if arm else -1.30); kp = np.arange(len(few)).reshape(len(ka), len(kc)); rimp = [kp[:, -1], kp[:, 0][::-1]] + ([] if round_ else [kp[0], kp[-1][::-1]]); allp = np.concatenate([np.arange(len(few))] + [np.tile(q, 3) for q in rimp]); k = np.arange(nn_ * mm_).reshape(nn_, mm_); rim = [k[:, -1], k[:, 0][::-1]] + ([] if round_ else [k[0], k[-1][::-1]]); all_ = np.concatenate([np.arange(len(P))] + [np.tile(r, 3) for r in rim]); cols = np.c_[u, y, w, bent]; layers.append(solid_(name, X, F, W[all_], work(Told(X, cols[all_]), seed, False, arm), None, .80, low=(Xp, Fp, W[few][allp]), uv=(sheeted(ua, va, .0050, round_), np.zeros(len(Fp), int)), snap=False)); layers.append(solid_(f"{name} lining", inner, FI, W, work(Told(inner, cols), seed, True, arm), None, .28, low=(innerp, FIp, W[few]), uv=(cutout.cloth(ua, va, True), np.zeros(len(FIp), int)), snap=False))
    sheet("coat", P, N, nn_, mm_, u, y, whole_, bent, W, False, 33, (74, 34))
    for s in "lr":
        G = d[f"sleeve_{s}"].astype(float) + set_; G = np.concatenate([G[-6:], G, G[:6]]); G = gaussian_filter(G, (1.0, 1.1, 0))[6:-6]; G = G if s == "l" else G[::-1]; n_, m_ = G.shape[:2]; arm = Hung(G, True); i2, j2 = np.meshgrid(np.arange(2 * n_) / 2, np.linspace(0, m_ - 1, 2 * m_ - 1), indexing="ij"); shape = i2.shape; i2, j2 = i2.ravel(), j2.ravel(); SP, SN = arm(i2, j2); F_ = spread(SP, *shape, True)
        if (SN * (SP - SP.reshape(*shape, 3).mean(0)[np.tile(np.arange(shape[1]), shape[0])])).sum(1).mean() < 0: G = G[::-1]; arm = Hung(G, True); SP, SN = arm(i2, j2)
        y2 = -.150 - .89 * j2 / (m_ - 1); u2 = i2 / n_ * .37; sheet(f"sleeve {s}", SP, SN, *shape, u2, y2, 0 * u2 + .37, curving(SP, F_, SN, 3, 12), weights(SP, F_, y2, s), True, 51 + ord(s), (22, 24), True)
        for k in range(3): yb = -.90 - .026 * k; at, N_ = arm(np.array([n_ * .5]), np.array([(-.150 - yb) / .89 * (m_ - 1)])); buttons.append((at[0], N_[0], .0078, s, k)) if k != 1 or s == "l" else None
    # what is sewn on to it
    near_ = cKDTree(P); parts = Made(names); velvet = Made(names)
    def sewn(to, i, j, thick, lift, u, y, hump=8):   # `i`, `j`: n by m threads of the coat; laid on, and its edges turned under
        nn_, mm_ = i.shape; Q, N = coat(i.ravel(), j.ravel()); a, c = np.meshgrid(np.linspace(-1, 1, nn_), np.linspace(-1, 1, mm_), indexing="ij"); top = (1 - np.abs(a) ** hump) * (1 - np.abs(c) ** hump); Q = Q + N * (lift * np.minimum(1, top * 1.6) + thick * top - .0025).ravel()[:, None]; G = Q.reshape(nn_, mm_, 3); la = np.linalg.norm(np.diff(G, axis=0), axis=2).sum(0).mean(); lc = np.linalg.norm(np.diff(G, axis=1), axis=2).sum(1).mean(); e = np.minimum((1 - np.abs(a)) * la / 2, (1 - np.abs(c)) * lc / 2).ravel(); t = np.where((1 - np.abs(a)) * la < (1 - np.abs(c)) * lc, c * lc / 2, a * la / 2).ravel()
        F = spread(Q, nn_, mm_); F = F if (normals(Q, F) * N).sum() > 0 else F[:, ::-1]; Wp = W[near_.query(Q)[1]]; ka, kc = np.unique(np.r_[0, 1, np.linspace(1, nn_ - 2, max(4, nn_ // 5)).astype(int), nn_ - 1]), np.unique(np.r_[0, 1, np.linspace(1, mm_ - 2, max(4, mm_ // 5)).astype(int), mm_ - 1]); pick = (ka[:, None] * mm_ + kc[None]).ravel(); Fp = spread(Q[pick], len(ka), len(kc)); Fp = Fp if (normals(Q[pick], Fp) * N[pick]).sum() > 0 else Fp[:, ::-1]
        flat = cutout.cloth(ka / (nn_ - 1) * la, kc / (mm_ - 1) * lc); flip_ = (spread(Q[pick], len(ka), len(kc))[0] != Fp[0]).any(); to.put((Q, F), (Q[pick], Fp, flat[:, ::-1] if flip_ else flat), W=(Wp, Wp[pick]), told=np.c_[np.broadcast_to(u, i.shape).ravel(), np.broadcast_to(y, i.shape).ravel(), e, t, curving(Q, F, N, 4)])
    for x in (1, -1):
        t, s_ = np.meshgrid(np.linspace(0, 1, 30), np.linspace(0, 1, 70), indexing="ij"); y_ = -.118 - .318 * s_; wide = np.interp(y_, (-.436, -.40, -.30, -.165, -.118), (.012, .030, .062, .098, .070)); u_ = .0015 + t * wide + (t > .9) * .0; y_ = y_ + .030 * t * np.exp(-((y_ + .118) / .05) ** 2); sewn(parts, col(row(y_), x * u_), row(y_), .0035, .0045, u_, y_, 10)
        t, s_ = np.meshgrid(np.linspace(0, 1, 40), np.linspace(0, 1, 26), indexing="ij"); u_ = .075 + .130 * t; y_ = -.615 - .016 * t - s_ * (.066 - .018 * np.abs(2 * t - 1) ** 5); sewn(parts, col(row(y_), x * u_), row(y_), .0030, .0040 + .004 * s_, u_, y_)
    t, s_ = np.meshgrid(np.linspace(0, 1, 30), np.linspace(0, 1, 12), indexing="ij"); u_ = .098 + .070 * t; y_ = -.285 + .010 * t - .020 * s_; sewn(parts, col(row(y_), u_), row(y_), .0028, .003, u_, y_)
    t, s_ = np.meshgrid(np.linspace(0, 1, 70), np.linspace(0, 1, 16), indexing="ij"); tip_ = 1 - .55 * smooth(.95, 1, np.abs(2 * t - 1)); y_ = -.50 + (s_ - .5) * .042 * tip_; u_ = np.interp(y_, down(np.arange(D_))[::-1], round_[::-1]) / 2 + (t - .5) * .36; sewn(parts, col(row(y_), u_), row(y_), .0040, .0055, u_, y_)
    for t_ in (-.155, .155): at, N_ = coat(col(row(np.array([-.50])), round_[int(row(-.50))] / 2 + t_), row(np.array([-.50]))); buttons.append((at[0] + N_[0] * .0085, N_[0], .0125, None, 7))
    for k, yb in enumerate((-.47, -.575, -.68)): at, N_ = coat(col(row(np.array([yb])), .021), row(np.array([yb]))); buttons.append((at[0] + N_[0] * (.002 + .007 * (k == 2)), norm(N_[0] + np.array([0, -.9 * (k == 2), 0])), .0125, None, k))
    # its collar: velvet, turned up, its points gone soft
    a, s_ = np.meshgrid(np.linspace(-1, 1, 110), np.linspace(0, 1, 34), indexing="ij"); ang = np.pi + a * (np.pi - .46); end = smooth(.80, 1, np.abs(a)); tall = .118 - .018 * np.abs(a) ** 2 - .022 * end; flare = .004 * s_ + .016 * s_ ** 2 + end * (.026 * s_ ** 1.5); wave = .0035 * np.sin(a * 9 + 1) * s_ + .0025 * np.sin(a * 23) * s_ ** 2; r1, r2 = .074 + flare + wave, .075 + flare + wave; roll = .009 * smooth(.80, 1, s_) * (1 + 1.2 * end) * (1 + .5 * np.sin(a * 6 + 2))
    C0 = np.stack([np.sin(ang) * (r1 + roll * .55), nk[1] - .040 + s_ * tall - roll * .55 + .004 * np.sin(a * 5) * s_, mid[2] + np.cos(ang) * (r2 + roll * .55) + .012 * end * s_], -1); Q = C0.reshape(-1, 3); F = spread(Q, 110, 34); N = normals(Q, F); N = N if (N * (Q - [0, nk[1], mid[2]]) * [1, 0, 1]).sum() > 0 else -N; X, FX, inner, FI = doubled(Q, N, 110, 34, .0085); FX = FX if (normals(X, FX)[:len(Q)] * N).sum() > 0 else FX[:, ::-1]; FI = FI if (normals(inner, FI) * N).sum() < 0 else FI[:, ::-1]; X = np.concatenate([X, inner]); FX = np.concatenate([FX, FI + len(X) - len(inner)])
    k = np.arange(110 * 34).reshape(110, 34); all_ = np.concatenate([np.arange(len(Q))] + [np.tile(r, 3) for r in (k[:, -1], k[:, 0][::-1], k[0], k[-1][::-1])] + [np.arange(len(Q))]); e = np.minimum((1 - np.abs(a)) * .30, (1 - s_) * .11).ravel(); foot_ = near_.query(Q * [1, 0, 1] + [0, nk[1] - .040, 0])[1]; WV = W[foot_][all_]; told = Told(X, np.c_[a.ravel() * .28, s_.ravel() * .11, e, curving(Q, F, N, 4, 14)][all_])
    def plush(P, N, c, Wt, nm): u, y, e, b1, b2 = told(P); q = np.c_[u, y, 0 * u + 3]; nap = fbm(q, .016, 12); bald = np.clip(smooth(.007, .0, e + .004 * nap) + .35 * np.clip(b2 - .3, 0, 1) + .5 * nap - .15, 0, 1); C = np.array([.034, .0060, .0080]) * (1 + .5 * nap)[:, None] * (1 - .55 * np.clip(-b2, 0, 1))[:, None]; C = C * (1 - .75 * bald)[:, None] + np.array([.095, .058, .042]) * .62 * bald[:, None]; dust = smooth(.3, .95, N[:, 1] + .2 * nap); C = C * (1 - .55 * dust)[:, None] + np.array([.11, .095, .078]) * .55 * dust[:, None]; return .0004 * nap + .0002 * noise(q, .0016, 9), C, np.clip(.72 + .15 * nap + .1 * bald, .4, .92), fbm(q, .03, 77, 3) * .5 + .5 > .965
    ka, kc = threads(Q.reshape(110, 34, 3), 40, 10); few = (ka[:, None] * 34 + kc[None]).ravel(); Xp, Fp, innerp, FIp = doubled(Q[few], N[few], len(ka), len(kc), .0085); ua, va = ka / 109 * .58, kc / 33 * -.125; flat, flatin = sheeted(ua, va, .0085), cutout.cloth(ua, va, True)
    if (normals(Xp, Fp)[:len(few)] * N[few]).sum() < 0: Fp, flat = Fp[:, ::-1], flat[:, ::-1]
    if (normals(innerp, FIp) * N[few]).sum() > 0: FIp, flatin = FIp[:, ::-1], flatin[:, ::-1]
    kp = np.arange(len(few)).reshape(len(ka), len(kc)); allp = np.concatenate([np.arange(len(few))] + [np.tile(q, 3) for q in (kp[:, -1], kp[:, 0][::-1], kp[0], kp[-1][::-1])] + [np.arange(len(few))]); layers.append(solid_("collar", X, FX, WV, plush, None, 1.15, low=(np.concatenate([Xp, innerp]), np.concatenate([Fp, FIp + len(Xp)]), W[foot_][few][allp]), uv=(np.concatenate([flat, flatin]), np.r_[np.zeros(len(Fp), int), np.ones(len(FIp), int)]), snap=False)); tell = Told(np.concatenate([p[0] for p in parts.fine]), np.concatenate(parts.told))
    def pieces_(P, N, c, W, nm): u, y, e, t, b1 = tell(P); q = np.c_[u, y, 0 * u + 33]; H, C, R = wool(np.array(GREEN) * 1.12, u, y, N, (b1, 0 * b1), q, 33); C, H = stitched(C, H, e, t, .0060, .0062); return H, np.clip(C, 0, 1), R, None
    layers.append(parts.layer("sewn", pieces_, 1.05)); return layers + [fastened(names, lambda p: W[near_.query(p)[1]])]


buttons = []


def fastened(names, whose):
    """Horn buttons, each with its four holes and its thread."""
    lot = Made(names); told = []
    for at, N, r, s, k in buttons:
        f, p, x = turned(at - N * .0012, at + N * .0042, lambda x: r * np.interp(x, (0, .25, .62, .80, .86, 1), (.94, 1, .97, .86, .74, .70)) * np.where(x >= .999, 1, 1), 11, .0006, rings=40); u = norm(np.cross(N, [.1, 1, .2])); v = np.cross(N, u); q = f[0] - at; W = whose(at); W = np.zeros_like(W) if s else W
        if s: W[names.index(f"hair_{s}3")] = 1
        lot.put(f, p, W=(np.tile(W, (len(f[0]), 1)), np.tile(W, (len(p[0]), 1))), told=np.c_[(q @ u) / r, (q @ v) / r, np.full(len(q), k)])
    tell = Told(np.concatenate([p[0] for p in lot.fine]), np.concatenate(lot.told)); buttons.clear()
    def horn(P, N, c, W, nm): a, b_, k = tell(P); r = np.hypot(a, b_); holes = np.min([np.hypot(a - x, b_ - y) for x in (-.2, .2) for y in (-.2, .2)], 0); thread = (np.abs(np.abs(a) - .2) < .075) * (np.abs(b_) < .24); dim = smooth(.13, .09, holes) * (1 - thread); g = fbm(P, .004, 7); C = np.array([.040, .024, .014]) * (1 + .7 * g)[:, None] + np.array([.10, .075, .045]) * np.exp(-((r - .93) / .07) ** 2)[:, None]; C = C * (1 - .95 * dim)[:, None] * (1 - .5 * np.exp(-((r - .72) / .05) ** 2))[:, None]; C = C * (1 - thread)[:, None] + np.array([.10, .088, .06]) * thread[:, None]; return -.0006 * dim + .0003 * thread, C, np.clip(.28 + .2 * g + .5 * thread, .15, .9), None
    return lot.layer("buttons", horn, 2.2)


# ---- what it is made of ----
def joinery(b, names, nk):
    """A coat stand, turned on a lathe, varnished, with a line of gold on every bead; and all of that a long time ago. Each length of it is stiff: it only bends where there is a ball and a pin."""
    J = b.J; wood, metal, lengths = Made(names), Made(names), []
    def beads(x, L_, slim, full, *at):   # slim at the ends, full in its middle like a vase, and beads at (place in metres, radius, half its width)
        y = x * L_; r = slim + (full - slim) * np.sin(np.pi * np.clip(x, 0, 1) ** 1.35) ** 1.6
        for p, rad, half in at: p = p if p >= 0 else L_ + p; r = np.maximum(r, rad * np.sqrt(np.clip(1 - ((y - p) / half) ** 2, 0, 1)))
        return np.maximum(r, .0008)
    def gold(x, L_, at): y = x * L_; return np.max([0 * y] + [smooth(half * 1.05, half * .8, np.abs(y - (p if p >= 0 else L_ + p))) for p, rad, half in at if half < .009], 0)
    def post(a, c, outline, *who, sides=14, more=(), tol=.0005, shape=None, **how):
        f, p, x = turned(a, c, outline, sides, tol, **how); L_ = np.linalg.norm(c - a); k = len(lengths); lengths.append((a, c))
        if shape: f, p = (shape(f[0]), f[1]), (shape(p[0]), p[1], p[2])
        wood.put(f, p, *[(m, tuple(s(i) for i in x) if callable(s) else s) for m, s in who], told=np.c_[np.full(len(f[0]), k), gold(x[0], L_, more), x[0] * L_])
    for s in "lr":
        for bone, slim, full, more, sides in (("upperarm", .0095, .0165, [(0, .027, .027), (.040, .019, .005), (.052, .015, .004), (-.066, .0165, .004), (-.054, .0205, .0055)], 11), ("lowerarm", .0080, .0150, [(0, .0225, .0225), (.034, .0165, .0045), (.045, .0130, .0035), (-.058, .0140, .0035), (-.047, .0175, .0050)], 11), ("thigh", .0135, .0235, [(0, .030, .030), (.30, .026, .008), (.318, .020, .005), (-.085, .022, .005), (-.068, .028, .008)], 13), ("calf", .0115, .0215, [(0, .030, .030), (.046, .0245, .007), (.062, .0185, .0045), (-.120, .0190, .005), (-.102, .0250, .008), (-.060, .0200, .012)], 13)):
            a, c = J[f"{bone}_{s}"][1], J[f"{bone}_{s}"][2]; L_ = np.linalg.norm(c - a); post(a, c, lambda x: beads(x, L_, slim, full, *more), (f"{bone}_{s}", 1), sides=sides, more=more, rings=340, tol=.0014)
            if bone in ("lowerarm", "calf"): up = norm(a - J[{"lowerarm": "upperarm", "calf": "thigh"}[bone] + f"_{s}"][1]); ax = norm(np.cross(up, norm(c - a))); o = more[0][1] + .0060; f, p, _ = turned(a - ax * o, a + ax * o, lambda x: np.interp(np.abs(x - .5) * 2 * o, (0, o - .0062, o - .0060, o - .0028, o - .0012, o), (.0055, .0055, .0098, .0098, .0078, .0030)), 10, .0008); metal.put(f, p, (f"{bone}_{s}", 1), told=np.c_[np.zeros((len(f[0]), 2)), np.ones(len(f[0]))])
        # a hand is a fan of spindles; the fingers are hooks
        wrist = J[f"hand_{s}"][1]; out_ = norm(J[f"hand_{s}"][2] - wrist); post(wrist - out_ * .0185, wrist + out_ * .0185, lambda x: np.maximum(.0185 * np.sqrt(np.clip(1 - (2 * x - 1) ** 2, 0, 1)), .0005), (f"hand_{s}", 1), sides=14, tol=.0008)
        for h in HAND[1:]:
            root = J[f"{h}_01_{s}"][1]; L_ = np.linalg.norm(root - wrist); more = [(-.016, .0098, .003)]; post(wrist, root, lambda x: beads(x, L_, .0052, .0082, *more), (f"hand_{s}", 1), sides=7, more=more, tol=.0014)
            for i in (1, 2, 3):
                a, c = J[f"{h}_0{i}_{s}"][1], J[f"{h}_0{i}_{s}"][2]; L_ = np.linalg.norm(c - a); ball_ = (.0118, .0102, .0088)[i - 1]; more = [(0, ball_, ball_), (.016, .0080, .0024)]
                if i < 3: post(a, c, lambda x: beads(x, L_, .0045, .0072, *more), (f"{h}_0{i}_{s}", 1), sides=7, more=more, tol=.0012)
                else:
                    inward = norm(np.cross(np.cross(norm(a - J[f"{h}_02_{s}"][1]), norm(c - a)), norm(c - a)) + 1e-6); hook = lambda P: P - (np.clip((P - a) @ (c - a) / L_ ** 2, 0, 1) ** 2.4 * .30 * L_)[:, None] * inward; post(a, c, lambda x: np.maximum(beads(x, L_, .0050, .0052, (0, ball_, ball_), (.015, .0084, .0028)) * np.clip((1 - x) * 1.35, .05, 1) ** .8, .0003), (f"{h}_0{i}_{s}", 1), sides=10, more=more, shape=hook, tol=.0007, even=0, rings=60)
        # and what it stands on: one foot is two long toes and a spur, turned up at their ends, each with a brass ball on it
        ankle, tip = J[f"foot_{s}"][1], J[f"ball_{s}"][2]; ahead = norm((tip - ankle) * [1, 0, 1]); side = np.array([ahead[2], 0, -ahead[0]]); reach = np.linalg.norm((tip - ankle) * [1, 0, 1]); hub = ankle - [0, .010, 0]
        for turn, long, bone in ((.34, reach, "ball"), (-.34, reach, "ball"), (np.pi, .115, "foot")):
            way = ahead * np.cos(turn) + side * np.sin(turn); two = []
            for k, sides in ((60, 24), (13, 8)):
                x = np.linspace(0, 1, 60); y = gaussian_filter(np.interp(x, (0, .22, .5, .8, 1), (hub[1], hub[1] - .012, .016, .0125, .032)), 4, mode="nearest"); path = hub * [1, 0, 1] + x[:, None] * long * way + y[:, None] * np.array([0, 1., 0]); r = np.interp(x, (0, .25, .8, .93, 1), (.019, .0145, .0105, .0120, .0070)); pick = np.linspace(0, 59, k).round().astype(int); P_, F_, _, t_ = tubes([path[pick]], [r[pick]], sides, .95, 3); two.append((P_, F_, cutout.tube(x[pick] * long * 1.05, sides, .078), smooth(.45, .62, np.repeat(x[pick], sides)) if bone == "ball" else 0 * np.repeat(x[pick], sides)))
            wood.put(two[0][:2], two[1][:3], (f"foot_{s}", (1 - two[0][3], 1 - two[1][3])), (f"ball_{s}", (two[0][3], two[1][3])), told=np.c_[np.full(len(two[0][0]), len(lengths)), np.zeros((len(two[0][0]), 2))]); lengths.append((hub, path[-1])); e = path[-1]; f, p, _ = turned(e - way * .0105, e + way * .0105, lambda x: np.maximum(.0105 * np.sqrt(np.clip(1 - (2 * x - 1) ** 2, 0, 1)), .0004), 8, .0012); metal.put(f, p, (f"{bone}_{s}", 1))
    # inside the coat there is only the post, and the bar it hangs on
    a, c = J["pelvis"][1] - [0, .06, 0], nk; y_ = lambda x: a[1] + x * (c - a)[1]; s1, s3 = (lambda x: smooth(1.72, 1.80, y_(x))), (lambda x: smooth(1.84, 1.96, y_(x))); more = [(.10, .030, .010), (-.14, .030, .010)]; post(a, c, lambda x: beads(x, .74, .016, .024, *more), ("pelvis", lambda x: 1 - s1(x)), ("spine_01", lambda x: s1(x) * (1 - s3(x))), ("spine_03", lambda x: s1(x) * s3(x)), sides=12, even=22); a, c = J["upperarm_r"][1], J["upperarm_l"][1]; post(a, c, lambda x: beads(x, .26, .014, .017), ("spine_03", 1), sides=10)
    # the neck is a barley twist in a brass ring, and ends in the cup that its head was glued to
    skull = J["head"][1]; a, c = nk - [0, .03, 0], skull + [0, .022, -.012]; f, p, x = turned(a, c, lambda x: np.interp(x, (0, .10, .16, .74, .80, .85, .92, 1), (.030, .030, .0235, .0205, .026, .020, .040, .047)), 18, twist=lambda x, q: .24 * np.cos(2 * q + x * 17) * smooth(.12, .22, x) * smooth(.78, .68, x), even=46); up = lambda x: smooth(.15, .85, x); wood.put(f, p, ("neck_01", tuple(1 - up(i) for i in x)), ("head", tuple(up(i) for i in x)), told=np.c_[np.full(len(f[0]), len(lengths)), smooth(.03, .0, np.abs(x[0] - .80)), x[0] * .2]); lengths.append((a, c)); ax = norm(c - a)
    for at, r, h_ in ((.125, .0345, .010), (.955, .0480, .0075)): e = a + (c - a) * at; f, p, _ = turned(e - ax * h_, e + ax * h_, lambda x: r * np.interp(x, (0, .12, .30, .5, .70, .88, 1), (.95, 1.03, .985, 1.02, .985, 1.03, .95)), 20, .0003); metal.put(f, p, ("neck_01" if at < .5 else "head", 1))
    A_, B_ = np.stack([a for a, _ in lengths]), np.stack([c for _, c in lengths]); WP, WF, _ = wood.whole(wood.fine); tell = Told(WP, np.concatenate(wood.told)[:, 1:], curving(WP, WF, normals(WP, WF), 5)); first = np.concatenate(wood.told)[:, 0].astype(int)
    def varnish(P, N, c, W, nm):
        g, along, bent = tell(P); k = first[tell.tree.query(P)[1]]; A, B = A_[k], B_[k]; ax = norm(B - A); L_ = np.linalg.norm(B - A, axis=1); x = ((P - A) * ax).sum(1); u = norm(np.cross(ax, [.13, .2, 1.])); v = np.cross(ax, u); q = P - A - x[:, None] * ax; rad = np.linalg.norm(q, axis=1); ang = np.arctan2((q * u).sum(1), (q * v).sum(1)); line = np.c_[np.cos(ang) * .030, np.sin(ang) * .030, x * .10 + k * 1.7]; grain = noise(line, .0052, 41) + .6 * noise(line, .0021, 42)
        hollow, proud = np.clip(-bent, 0, 1), np.clip(bent, 0, 1); worn = smooth(.20, .90, fbm(P, .05, 43) + .85 * proud - .05); C = np.array([.0210, .0080, .0045]) * (1 + .50 * grain)[:, None]; C = C * (1 - worn)[:, None] + np.array([.135, .070, .032]) * (1 + .40 * grain)[:, None] * worn[:, None]; split = smooth(.90, .985, ridged(line, .016, 44)) * smooth(-.1, .5, fbm(P, .07, 45)); leaf = g * smooth(-.35, .05, fbm(P, .008, 48) + .30 * hollow - .25 * proud + .18); C = C * (1 - leaf)[:, None] + np.array([.360, .215, .060]) * (1 + .25 * grain)[:, None] * leaf[:, None]
        dust = smooth(.45, .95, N[:, 1]) * smooth(-.3, .5, fbm(P, .02, 46)); C = C * (1 - .85 * split)[:, None] * (1 - .80 * hollow)[:, None] * (1 - .55 * dust)[:, None] + np.array([.085, .075, .062]) * .55 * dust[:, None]
        last = sum(W[:, nm.index(f"{h}_03_{s}")] for s in "lr" for h in HAND[1:]) * smooth(.30, .90, x / L_ + .10 * noise(P, .006, 49)); C = C * (1 - .88 * last)[:, None] + np.array([.290, .225, .140]) * (1 + .25 * grain)[:, None] * (1 - .7 * smooth(.9, 1.0, x / L_))[:, None] * .88 * last[:, None]; crack = smooth(.93, .99, ridged(P, .0060, 47)) * (1 - worn); return .00026 * grain - .0011 * split - .00025 * crack, np.clip(C, 0, 1), np.clip(.17 + .36 * worn + .05 * grain + .3 * split + .35 * dust + .25 * hollow + .05 * leaf, .14, .9), None
    fingers = cKDTree(np.stack([J[f"{h}_02_{s}"][1] for s in "lr" for h in HAND[1:]])); MP, MF, _ = metal.whole(metal.fine); told = Told(MP, curving(MP, MF, normals(MP, MF), 4))
    def brassy(P, N, c, W, nm): bent = told(P)[0]; g = fbm(P, .006, 81); d = np.clip(smooth(-.1, .7, g) + .8 * np.clip(-bent, 0, 1) - .6 * np.clip(bent, 0, 1), 0, 1); return .0002 * g, np.array([.42, .255, .080]) * (1 - .80 * d)[:, None] + np.array([.014, .022, .014]) * d[:, None], np.clip(.20 + .45 * d, .1, .9), None
    return [wood.layer("wood", varnish, lambda P: .62 + .55 * smooth(.16, .09, fingers.query(P)[0])), metal.layer("brass", brassy, .95)]


# ---- its head ----
def carving(b, names, lip, throat):
    """Hacked out of one block by somebody who had a face in mind, and painted with a polite one once. Most of that has come away; and somebody has held the rest together with iron."""
    n = len(names); skin_ = np.arange(13380); Nb = normals(b.V, triangles(b.h.F[b.h.F.max(1) < 13380]))[:13380]; sockets = np.min([np.linalg.norm((b.V[:13380] - e) * [1, 1, .6], axis=1) for e in b.eyes], 0) < .016; use = skin_[(b.bone("head", "jaw", "neck")[:13380] > .2) & ~(pocket(b, throat) > 0) & ~sockets]; near_, Nn = cKDTree(b.V[use]), Nb[use]
    eye = [np.array([np.sign(e[0]) * .0265, e[1], e[2]]) for e in b.eyes]; ey, ez = b.eyes[0][1], b.eyes[0][2]; jy = lip[1] - .002; mx = .0325; my = jy - ey; ji, hi = names.index("jaw"), names.index("head")
    def line2(X, Y, *pts): pts = np.array(pts, float); return np.min([cap(np.c_[X, Y, 0 * X], np.r_[a, 0], np.r_[c, 0], 0, 0) for a, c in zip(pts[:-1], pts[1:])], 0)
    almond = lambda X, Y: np.max([np.hypot(X - .0265 - .10 * (Y + .0), Y + .22 * (np.abs(X) - .0265) * 1.0 - k * .0118) - .0212 for k in (1, -1)], 0)
    def plain_(P):   # the block, with no more than the lie of a face in it
        d, i = near_.query(P, 16); w = np.exp(-(d / (d[:, :1] + .0085)) ** 2); h = (((P[:, None] - b.V[use][i]) * Nn[i]).sum(2) * w).sum(1) / w.sum(1); return np.maximum(-blend(-h, np.interp(P[:, 1] - ey, (-.16, -.115, -.075, -.035, .02, .07, .12, .17), (.034, .043, .054, .0605, .0650, .0660, .060, .045)) * np.interp(P[:, 2] - ez, (-.20, -.14, -.02, .04), (.90, 1.0, 1.0, .88)) - np.abs(P[:, 0]), k=.010), -.02)
    lo, hi_ = np.array([-.082, jy - .075, ez - .215]), np.array([.082, b.V[:13380, 1].max() + .01, ez + .05]); RP, RF = largest(*skinned(plain_, lo, hi_, .0052, .6)); RN = normals(RP, RF); rest_ = np.random.default_rng(11).permutation(len(RP)); picked_ = []
    for k in rest_:   # where the adze came down: flats, two fingers wide
        if all(np.linalg.norm((RP[k] - RP[q]) * [1, .72, 1]) > .0155 for q in picked_): picked_.append(k)
    blows, way = cKDTree(RP[picked_]), RN[picked_]; centre = RP[picked_]
    def block(P):   # the whole of it, before its mouth was sawn
        h = plain_(P); d, i = blows.query(P, 5); flat = (((P[:, None] - centre[i]) * way[i]).sum(2) + .0009 - np.maximum(0, d - d[:, :1] - .012) * 2).max(1); X = np.abs(P[:, 0]) + .0008 * noise(P, .02, 31) * np.sign(P[:, 0]); Y, Z = P[:, 1] - ey, P[:, 2] - ez; Q = np.c_[X, P[:, 1:]]; rough = np.clip(smooth(.040, .062, Y) + smooth(-.030, -.055, Z) + smooth(.050, .060, X), 0, 1); h = h + (np.maximum(h, flat) - h) * rough; front = smooth(-.055, -.030, Z)
        # the brow, a hook at its inner end as if it were sorry; the bridge; the bones of the cheeks
        h = blend(h, cap(Q, [.006, ey + .034, ez + .0105], [.030, ey + .027, ez + .0060], .0085, .0080), cap(Q, [.030, ey + .027, ez + .0060], [.056, ey + .006, ez - .022], .0080, .0050), k=.0075); h = blend(h, cap(Q, [.040, ey - .034, ez - .006], [.0570, ey - .022, ez - .046], .0100, .0070), k=.0100); h = np.maximum(h, np.abs(P[:, 0]) - np.interp(Y, (-.16, -.115, -.075, -.035, .02, .07, .12, .17), (.036, .045, .056, .0625, .0665, .0675, .062, .047)))
        for c, r, k in (([.0265, ey - .003, ez + .021], (.0235, .0190, .0240), .006), ([.0560, ey - .068, ez + .000], (.0140, .0420, .0340), .014), ([.0740, ey + .034, ez - .030], (.0130, .0420, .0420), .018)): h = -blend(-h, ball(Q, c, r), k=k)
        # a nose like a wedge, and the end of it gone
        t = np.clip((.016 - Y) / .078, 0, 1.15); out_ = np.interp(t, (0, .25, 1, 1.15), (.0135, .0165, .0385, .040)); wide = np.interp(t, (0, .3, .8, 1, 1.15), (.0060, .0068, .0115, .0135, .0120)); nose = np.maximum.reduce([(X - wide - (out_ - Z) * .30) * .92 + 0 * Z, Z - out_ - .00 * X, Y - .030, -Y - .064 + .35 * np.maximum(0, .030 - Z), -Z - .03]); nose = np.maximum(nose, (Z + .55 * (Y + .046) + .28 * P[:, 0] - .0235) * .85 + .0011 * noise(P * [1, 1, .15], .0035, 33) - .0012); h = blend(h, nose, k=.0035)
        # the lids, cut with a small gouge; a hole between them
        a = almond(X, Y); h = h - front * (.0026 * np.exp(-((a - .0032) / .0019) ** 2) - .0012 * np.exp(-((a - .0078) / .0016) ** 2)); h = -blend(-h, np.maximum(a, -Z - .026), k=.0008)
        # and the lines of it: what a mouth does to cheeks, a brow that has been raised too long, and a smile cut further than the mouth goes
        for depth, w, *pts in ((.0030, .0024, (.0125, -.050), (.0235, -.060), (.0345, -.078), (.0385, -.098)), (.0036, .0017, (mx - .001, my + .0015), (.0430, my + .0120), (.0500, my + .0270)), (.0017, .0016, (.0110, -.0190), (.0255, -.0260), (.0420, -.0185)), (.0024, .0017, (.0052, .014), (.0062, .046)), *[(.0018, .0016, (0, .066 + .016 * k), (.018, .064 + .016 * k), (.040 - .004 * k, .054 + .016 * k)) for k in range(3)]): h = h + front * depth * np.exp(-(line2(X, Y, *pts) / w) ** 2)
        lips = np.exp(-((X / .034) ** 6)); h = h - front * lips * (.0028 * np.exp(-((Y - my - .0055) / .0032) ** 2) + .0026 * np.exp(-((Y - my + .0075) / .0038) ** 2)); h = h + front * .0022 * np.exp(-((X / .0042) ** 2)) * smooth(my + .010, my + .016, Y) * smooth(-.055, -.066, Y); h = h + front * lips * .0026 * np.exp(-((Y - my + .0185) / .0040) ** 2)
        h = blend(h, cap(P * [1, 1, 1], [-.0215, jy - .030, ez - .030], [.0215, jy - .030, ez - .030], .0215, .0215, (1, .62, .80)), k=.012); return -blend(-h, (P[:, 1] - (jy - .062 + .55 * np.clip(ez - .020 - P[:, 2], 0, .3))), k=.004)
    sawn = lambda P, slack: np.maximum.reduce([np.abs(P[:, 0]) - mx - slack, P[:, 1] - jy - slack - .010 * (P[:, 0] / mx) ** 2, lip[2] - .060 - slack - P[:, 2]])
    HP, HF = largest(*chiselled(lambda P: np.minimum(np.maximum(block(P), -sawn(P, .0011)), ball(P, [0, jy - .012, lip[2] - .088], (.044, .040, .030))), lo, hi_, .00155)); BP, BF = largest(*chiselled(lambda P: np.maximum(block(P), sawn(P, 0)), [-.045, jy - .075, lip[2] - .07], [.045, jy + .02, ez + .05], .0015)); HW, BW = np.zeros((len(HP), n)), np.zeros((len(BP), n)); HW[:, hi] = 1; BW[:, ji] = 1; HN, BN = normals(HP, HF), normals(BP, BF); edges = {"head": Told(HP, curving(HP, HF, HN, 2, 9, 30)), "jaw": Told(BP, curving(BP, BF, BN, 2, 9, 30))}
    cuts = np.random.default_rng(17).uniform(lo, hi_, (9000, 3)); cuts_ = cKDTree(cuts * [1, .55, 1]); r_ = np.random.default_rng(23); flakes = HP[r_.permutation(len(HP))[:1500]] * [1, .34, 1]; flakes_ = cKDTree(flakes); small = HP[r_.permutation(len(HP))[:9000]]; small_ = cKDTree(small); way_ = np.array([[.020, ey + .165, ez - .05], [.014, ey + .100, ez], [.021, ey + .050, ez + .010], [.017, ey + .022, ez + .012], [.029, ey - .014, ez + .005], [.036, ey - .050, ez], [.034, ey - .078, ez]])
    def between(tree, pts, P, s=1):   # how far it is to the line halfway between the two nearest
        d, i = tree.query(P * s, 2); return (d[:, 1] ** 2 - d[:, 0] ** 2) / (2 * np.linalg.norm(pts[i[:, 0]] - pts[i[:, 1]], axis=1) + 1e-6)
    def carved(P, N, c, W, nm):
        jaw = W[:, ji] > .5; fine_, edge, broad = np.where(jaw, edges["jaw"](P), edges["head"](P)); proud, hollow = np.clip(edge, 0, 1.2), np.clip(-.7 * edge - .6 * broad, 0, 1.2); sx = np.sign(P[:, 0]); X, Y, Z = np.abs(P[:, 0]), P[:, 1] - ey, P[:, 2] - ez; front = smooth(-.105, -.070, Z + .012 * noise(P, .03, 60)); d, _ = cuts_.query(P * [1, .55, 1]); bowl = (d / .008) ** 2; r = np.hypot(P[:, 0] - .022, Z + .075) + .0030 * noise(P * [1, .25, 1], .030, 61) + .0008 * noise(P * [1, .3, 1], .008, 62); ring = (.5 + .5 * np.sin(r * 2 * np.pi / .0034)) ** 3; fine = noise(P * [1, .06, 1], .0010, 64); a = almond(X, Y)
        H = .0011 * bowl * (1 - .5 * front) - .00016 * ring + .00008 * fine; C = np.array([.190, .118, .062]) * (1 + .35 * fbm(P, .04, 63))[:, None] * (1 - .42 * ring)[:, None] * (1 + .20 * fine)[:, None]
        # the paint: it holds in the hollows, goes first where anything has rubbed, and stands up at the edges of where it has gone
        crack = between(flakes_, flakes, P + .0030 * np.c_[noise(P, .010, 71), noise(P, .010, 72), 0 * X], [1, .34, 1]); hair = between(small_, small, P); net = np.maximum(smooth(.00034, .00010, crack) * (.25 + .75 * smooth(-.25, .25, fbm(P, .022, 78))), .45 * smooth(.00026, .00008, hair) * smooth(-.1, .5, fbm(P, .03, 79))); curl = np.exp(-(crack / .0011) ** 2)
        keep = .46 + .72 * fbm(P * [1, .62, 1], .045, 73) + .16 * noise(P, .0055, 74) - .62 * proud - .20 * np.clip(fine_, 0, 1) + .25 * hollow - .9 * np.exp(-(np.hypot(X, (Y + .045) * .9) / .010) ** 2) + .55 * np.exp(-(a / .0060) ** 2) + .50 * np.exp(-((Y - np.interp(X, (.006, .020, .040, .056), (.0445, .0440, .0355, .0200))) / .0050) ** 2) * (X < .058) + .55 * np.exp(-((Y - my) / .0120) ** 4) * (X < .036) - .30 * smooth(.052, .066, X) - .5 * smooth(.10, .16, Y); keep = np.where(hair < .0004, keep - .03, keep); paint = smooth(-.008, .008, keep) * front; ledge = np.exp(-((keep - .020) / .018) ** 2) * front; under = np.exp(-((keep + .018) / .020) ** 2) * front
        tone = np.array([.560, .505, .400]) * (1 + .14 * fbm(P, .06, 75))[:, None]; warm = np.exp(-(np.hypot((X - .046) / .019, (Y + .034) / .017)) ** 2); tone = tone * (1 - .62 * warm[:, None] * np.array([.25, .80, .78])); Ym = Y - my; mouth = smooth(.0010, -.0010, np.maximum(np.abs(Ym + .001) - .0115 * np.sqrt(np.clip(1 - (X / .036) ** 2, 0, 1)) - .0012, X - .0345)); tone = tone * (1 - mouth[:, None]) + np.array([.170, .020, .016]) * mouth[:, None]
        brow = np.exp(-((Y - np.interp(X, (.006, .020, .040, .056), (.0445, .0440, .0355, .0200))) / (.0021 * np.interp(X, (.006, .016, .045, .057), (.7, 1.3, .9, .2)) + 1e-5)) ** 4) * (X > .007) * (X < .057); liner = np.exp(-((a - .0012) / .0013) ** 2) + smooth(.0024, .0006, line2(X, Y, (.0440, -.0040), (.0510, .0005))) * .9; lash = np.exp(-(line2(X, Y, (.0265, -.0150), (.0265, -.0265)) / .0009) ** 2) * .8; ink = np.clip(brow + liner + lash, 0, 1) * (paint > .5); tone = tone * (1 - .93 * ink)[:, None] + np.array([.020, .010, .008]) * .93 * ink[:, None]
        tone = tone * (1 - .52 * net)[:, None] * (1 - .48 * np.minimum(1, hollow))[:, None] * (1 - .22 * smooth(.3, 1, curl) * (1 - net))[:, None]; C = C * (1 - .55 * under)[:, None]; C = C * (1 - paint)[:, None] + tone * paint[:, None]; C = C + np.array([.20, .185, .155]) * (ledge * paint * (1 - net))[:, None]; H = H + .00060 * paint + .00022 * ledge * paint + .00018 * curl * paint - .00040 * net * paint
        # what has run down out of its eyes, what has settled in it, and where the smoke of a hundred winters has been
        run = np.exp(-((X - .0262 - .0030 * noise(P * [0, 1, 0] + sx[:, None] * .5, .035, 76)) / (.0038 + .0016 * noise(P, .012, 77))) ** 4) * smooth(-.010, -.020, Y) * smooth(-.112, -.030, Y + .030 * noise(np.c_[P[:, 0] * 8, sx, sx], .02, 78)) * front; grime = np.clip(smooth(.05, .9, fbm(P, .035, 65) + .6 * smooth(.1, -.7, N[:, 1])) + .5 * smooth(.06, .15, Y), 0, 1); C = C * (1 - .50 * grime)[:, None] * (1 - .74 * run)[:, None] + np.array([.016, .008, .004]) * run[:, None]
        # it has split down through the one eye as it dried, and along the grain elsewhere
        wander = P + np.c_[.0034 * noise(P * [0, 1, 0], .019, 66) + .0011 * noise(P * [0, 1, 0], .0042, 69), 0 * r, 0 * r]; dist = np.min([cap(wander, a_, c_, 0, 0, [1, 1, .0]) for a_, c_ in zip(way_[:-1], way_[1:])], 0); wide = np.interp(Y, (-.085, -.02, .06, .16), (.0004, .0011, .0018, .0032)) * (1 + .55 * noise(P * [1, .5, 1], .0065, 82)); gash = smooth(wide + .0005, wide - .0003, dist) * (Z > -.09); lipped = np.exp(-((dist - wide - .0010) / .0016) ** 2) * smooth(-.5, .3, noise(P, .007, 83)) * (Z > -.09); check = smooth(.945, .99, ridged(P * [1, .12, 1], .024, 67)) * smooth(-.05, .5, fbm(P, .05, 68)) * (1 - .6 * paint)
        pit = smooth(.0006, -.0012, a) * smooth(-.030, -.022, Z) * (Z < .03) * (Y < .02) * (Y > -.022); saw = smooth(.0022, .0008, np.abs(sawn(P, .0005))) * (P[:, 2] > lip[2] - .058); deep = (smooth(.3, .7, N[:, 1]) * smooth(jy - .006, jy - .001, P[:, 1]) + smooth(.25, .6, -N[:, 2]) * smooth(lip[2] - .020, lip[2] - .035, P[:, 2])) * jaw + smooth(lip[2] - .010, lip[2] - .024, P[:, 2]) * (X < mx + .004) * (P[:, 1] < jy + .012) * (P[:, 2] > lip[2] - .075) * ~jaw; rust = np.max([np.exp(-((P[:, 0] - m[0]) / .0125) ** 4) * smooth(m[1] + .003, m[1] - .001, P[:, 1]) * smooth(m[1] - .030, m[1] - .004, P[:, 1] + .008 * noise(P * [1, .1, 1], .003, 85)) for m in mended], 0) * (Z > -.05)
        old = np.array([.0210, .0085, .0050]) * (1 + .4 * fine)[:, None] * (1 - .4 * ring)[:, None] + np.array([.075, .040, .020]) * proud[:, None]; C = C * front[:, None] + old * (1 - front)[:, None]
        for k, tint in ((rust * .55, [.105, .034, .010]), (check * .85, [.014, .008, .005]), (lipped * .6, [.260, .175, .100]), (gash, [.0014, .0009, .0007]), (pit * .97, [.0018, .0011, .0008]), (saw * .9, [.003, .002, .0015]), (np.clip(deep, 0, 1), [.0006, .0004, .0004])): C = C * (1 - k)[:, None] + np.array(tint) * k[:, None]
        deep = np.clip(deep, 0, 1); return (H - .0034 * gash + .0005 * lipped - .0012 * check) * (1 - deep), np.clip(C, 0, 1), np.clip(.78 - .34 * (1 - front) - .34 * paint + .12 * net + .2 * pit + .28 * grime + .5 * deep, .22, .95), None
    # teeth: pegs, whittled, and most of them broken off into what they were whittled from
    r = np.random.default_rng(8); teeth = Made(names); zc = lip[2] - .046
    def peg(root, out_, L_, w, thick, broken, up, seed):
        side = np.array([out_[2], 0, -out_[0]]); two = []; lean = r.normal() * .10; slant = r.normal() * .35; k_ = r.random(3)
        for rings, sides in ((26, 28), (6, 8)):
            t = np.linspace(0, 1, rings); q = (np.arange(sides) + .5) / sides * 2 * np.pi; cx, cz = np.sign(np.cos(q)) * np.abs(np.cos(q)) ** .62, np.sign(np.sin(q)) * np.abs(np.sin(q)) ** .62; s_ = np.interp(t, (0, .25, 1), (.84, 1, .80)) if not broken else np.interp(t, (0, .2, .55, 1), (.9, 1, .58, .04)); drop = t[:, None] * L_ * (1 + (.16 * slant * cx[None] if not broken else .10 * cx[None] * slant) * t[:, None]); P = root + side * (cx[None] * w * s_[:, None] + lean * L_ * t[:, None] ** 2)[..., None] + out_ * (cz[None] * thick * s_[:, None] - .0015 * t[:, None])[..., None] + np.array([0, -up, 0.]) * drop[..., None]; P = np.concatenate([P.reshape(-1, 3), P[-1].mean(0, keepdims=True) + [0, -up * .0006, 0]]); i, j = np.meshgrid(np.arange(rings - 1), np.arange(sides), indexing="ij"); i, j = i.ravel(), j.ravel(); g = (j + 1) % sides; e = np.arange(sides); F = np.concatenate([np.c_[i * sides + j, i * sides + g, (i + 1) * sides + g], np.c_[i * sides + j, (i + 1) * sides + g, (i + 1) * sides + j], np.c_[np.full(sides, rings * sides), (rings - 1) * sides + e, (rings - 1) * sides + (e + 1) % sides]]); flat = np.concatenate([cutout.tube(t * L_, sides, 4 * (w + thick) * .85), cutout.lid(L_, sides, 4 * (w + thick) * .85, thick, False)]); flip_ = (normals(P, F) * (P - P.mean(0))).sum() < 0; two.append((P, F[:, ::-1] if flip_ else F, flat[:, ::-1] if flip_ else flat, np.r_[np.repeat(t, sides), 1.]))
        teeth.put(two[0][:2], two[1][:3], ("head" if up > 0 else "jaw", 1), told=np.c_[two[0][3], np.full(len(two[0][0]), float(broken)), np.full(len(two[0][0]), seed)])
    for up, count, bad in ((1, 11, (1, 4, 8, 9)), (-1, 9, (2, 3, 6))):
        for k, a in enumerate(np.linspace(-1.02, 1.02, count)): broken = k in bad; gap = 2.04 * .0275 / (count - 1); out_ = np.array([np.sin(a), 0, np.cos(a)]); peg(np.array([np.sin(a) * mx * 1.00, jy + up * (.009 if up > 0 else .005) + .008 * np.sin(a) ** 2, zc + np.cos(a) * .0270 - (.0062 if up < 0 else 0)]), out_, (.0150 - .0035 * abs(a) + r.normal() * .0010) if not broken else (.020 + .016 * r.random()) * (1 if up > 0 else .40), gap * (.56 if not broken else .44), .0026, broken, up, k + 20 * (up > 0))
    tell = Told(np.concatenate([p[0] for p in teeth.fine]), np.concatenate(teeth.told))
    def ivory(P, N, c, W, nm): t, broken, seed = tell(P); g = noise(P * [1, .1, 1], .0009, 71); off_ = fbm(P, .004, 72); C = np.array([.330, .250, .135]) * (1 + .30 * off_ + .10 * np.sin(seed * 2.4))[:, None] * (1 - .88 * smooth(.50, .05, t))[:, None]; raw = broken * smooth(.25, .5, t + .1 * g); C = C * (1 - raw)[:, None] + np.array([.300, .190, .095]) * (1 + .5 * g)[:, None] * raw[:, None]; line = smooth(.90, .98, ridged(P * [1, .15, 1], .0042, 73)); C = C * (1 - .7 * line)[:, None]; return .00012 * g * raw - .0003 * line, C, np.clip(.34 + .3 * raw + .2 * off_, .2, .9), None
    # two tacks, knocked in as far as they would go; a screw each side for the jaw; and iron, where it was going to come apart
    tacks, iron = Made(names), Made(names); mended.clear(); HT = cKDTree(HP)
    for s, x in zip("lr", eye): f, p, _ = turned(np.array([x[0], x[1], x[2] - .0190]), np.array([x[0], x[1], x[2] - .0060]), lambda t: np.maximum(.0054 * np.sqrt(np.clip(1 - np.clip((t - .45) / .55, 0, 1) ** 2, 0, 1)) * smooth(.30, .42, t), .0016 * (t < .5)), 14, .0003); tacks.put(f, p, (f"eye_{s}", 1))
    def face_(x, y): m = np.nonzero((np.hypot(HP[:, 0] - x, HP[:, 1] - y) < .0028) & (HN[:, 2] > .1))[0]; k = m[np.argmax(HP[m, 2])]; return HP[k], HN[k]
    for x, y, lean, half in ((.0155, ey + .112, .22, .0135), (.0190, ey + .074, -.16, .0125), (.0345, ey - .046, .34, .0095)):
        two = []; ends = []
        for o in (-1, 1): p_, n_ = face_(x + o * half * np.cos(lean), y + o * half * np.sin(lean)); ends.append((p_, n_))
        (p1, n1), (p2, n2) = ends; m_, nm_ = face_(x, y); top = lambda t: p1 * (1 - t) + p2 * t + norm(n1 + n2) * (.0022 + max(0., ((m_ - (p1 + p2) / 2) @ norm(n1 + n2))) * 1.0 * np.sin(np.pi * t) ** .5); path = np.array([p1 - n1 * .006, p1 - n1 * .001, p1 + n1 * .0014] + [top(t) for t in (.10, .30, .5, .70, .90)] + [p2 + n2 * .0014, p2 - n2 * .001, p2 - n2 * .006]); mended.append(m_)
        for k, sides in ((44, 16), (11, 7)): t = np.linspace(0, len(path) - 1, k); q = np.stack([np.interp(t, np.arange(len(path)), path[:, i]) for i in range(3)], 1); q = gaussian_filter(q, (1.4, 0), mode="nearest") if k > 20 else q; P_, F_, _, _ = tubes([q], [np.full(k, .0019)], sides, .8, 3); two.append((P_, F_, cutout.tube(np.linspace(0, .034, k), sides, .0112)))
        iron.put(two[0][:2], two[1], ("head", 1))
    for o in (-1, 1): m = np.nonzero((np.abs(HP[:, 1] - jy - .010) < .004) & (np.abs(HP[:, 2] - ez + .046) < .004) & (HP[:, 0] * o > .03))[0]; k = m[np.argmax(HP[m, 0] * o)]; p_, n_ = HP[k], norm(HN[k] + [o, 0, 0]); f, p, _ = turned(p_ - n_ * .003, p_ + n_ * .0034, lambda x: np.interp(x, (0, .45, .5, .8, 1), (.0066, .0066, .0068, .0056, .0008)), 14, .0003); iron.put(f, p, ("head", 1))
    IP, IF, _ = iron.whole(iron.fine); IN = Told(IP, curving(IP, IF, normals(IP, IF), 4))
    def rusty(P, N, c, W, nm): bent = IN(P)[0]; g = fbm(P, .004, 91); d = np.clip(smooth(-.5, .4, g) - .5 * np.clip(bent, 0, 1), 0, 1); return .0003 * g, np.array([.115, .100, .088]) * (1 - d)[:, None] + np.array([.110, .036, .012]) * (1 + .5 * g)[:, None] * d[:, None], np.clip(.34 + .45 * d, .2, .9), None
    def brassy(P, N, c, W, nm): g = fbm(P, .003, 81); d = smooth(-.1, .7, g); return .0001 * g, np.array([.200, .115, .034]) * (1 - .7 * d)[:, None] + np.array([.014, .022, .014]) * d[:, None], np.clip(.18 + .4 * d, .1, .9), None
    solid_ = lambda name, P, F, W, work, count, dense, **more: {"name": name, "tris": True, "P": P, "Q": F, "W": W, "work": work, "count": count, "dense": dense, **more}
    gently = lambda P, F, W, count: (lambda p, f: (p, f, np.repeat(W[:1], len(p), 0)))(*thin(P, F, count, 3))
    return [solid_("head", HP, HF, HW, carved, None, lambda P: np.where((P[:, 2] > ez - .075) & (P[:, 1] < ey + .10), 4.2, np.where(P[:, 2] > ez - .09, 2.6, 1.3)), low=gently(HP, HF, HW, 7600), snap=False), solid_("jaw", BP, BF, BW, carved, None, 3.4, low=gently(BP, BF, BW, 1000), snap=False), teeth.layer("teeth", ivory, 2.2), tacks.layer("tacks", brassy, 2.4), iron.layer("iron", rusty, 2.4)], eye


mended = []
