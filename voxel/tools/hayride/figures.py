"""The figures themselves, one function each. Read into people.py, whose names it uses."""
import glob
from scipy.ndimage import gaussian_filter
from scipy.sparse import csr_matrix
from skimage.measure import marching_cubes

skin_of = lambda n: sorted(glob.glob(f"{SYSTEM}/skins/{n}/*diffuse*.png"))[0]
HAND = ("hand", "thumb", "index", "middle", "ring", "pinky")


# ---- cloth and sacking without a pattern: a shape said in distances, then made a skin ----
def cap(P, a, b, ra, rb, flat=(1, 1, 1)):
    f = np.array(flat, float); a, b, Q = np.asarray(a, float) * f, np.asarray(b, float) * f, P * f; ab = b - a; t = np.clip((Q - a) @ ab / (ab @ ab), 0, 1); return np.linalg.norm(Q - a - t[:, None] * ab, axis=1) - (ra + (rb - ra) * t)


def ball(P, c, r): r = np.array(r, float); q = np.linalg.norm((P - c) / r, axis=1); return (q - 1) * r.min()


def blend(*d, k=.04):
    m = d[0]
    for x in d[1:]: h = np.clip(.5 + .5 * (x - m) / k, 0, 1); m = x * (1 - h) + m * h - k * h * (1 - h)
    return m


def around(P, c, y0, y1, r0, r1, deep, folds=.03, count=3.2, seed=1, squash=.82):
    """A skirt about the axis through `c`: radius r1 at the top, r0 at the hem, falling in folds."""
    d = (P - c) * [1, 1, 1 / squash]; rho = np.hypot(d[:, 0], d[:, 2]); t = np.clip((y1 - P[:, 1]) / (y1 - y0), 0, 1.02); ring = np.c_[d[:, 0] / np.maximum(rho, 1e-6), P[:, 1] * .22, d[:, 2] / np.maximum(rho, 1e-6)]
    r = r1 + (r0 - r1) * t ** 1.15 + folds * t ** .8 * (ridged(ring, 1 / count, seed) * 1.6 - 1.1) + .35 * folds * t * noise(ring, .11, seed + 9)
    return np.maximum((rho - r) * .8, np.maximum(y0 - P[:, 1], P[:, 1] - y1)), np.maximum((rho - (r - deep)) * .8, P[:, 1] - y1 + .06)


def skinned(field, lo, hi, step, soft=0):
    """The surface where `field` changes sign."""
    lo = np.array(lo, float); ax = [np.arange(a, b + step, step) for a, b in zip(lo, hi)]; X = np.stack(np.meshgrid(*ax, indexing="ij"), -1); D = np.concatenate([field(q) for q in np.array_split(X.reshape(-1, 3), 24)]).reshape(X.shape[:3])
    if soft: D = gaussian_filter(D, soft)
    v, f, _, _ = marching_cubes(D, 0, gradient_direction="descent"); return v * step + lo, f.astype(np.int64)


class Close:
    """How far a place is off the body's own skin, for clothes that fit."""
    def __init__(self, b, mask): self.b = b; self.N = normals(b.V, triangles(b.h.F[b.h.F.max(1) < 13380])); self.tree = cKDTree(b.V[:13380]); self.mask = mask
    def __call__(self, P):
        d, i = self.tree.query(P, 3, distance_upper_bound=.09); far = ~np.isfinite(d); i = np.where(far, 0, i); w = np.where(far, 0, 1 / np.maximum(d, 1e-5)); s = ((P[:, None] - self.b.V[i]) * self.N[i]).sum(-1); s = (s * w).sum(1) / np.maximum(w.sum(1), 1e-9); s = np.where(far.all(1), .09, s)
        return np.where((self.mask[i[:, 0]] > .5) | far.all(1), s, np.maximum(s, .05))


def soften(F, n, W, times):
    e = np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]); A = csr_matrix((np.ones(len(e) * 2), (np.r_[e[:, 0], e[:, 1]], np.r_[e[:, 1], e[:, 0]])), (n, n)); s = np.asarray(A.sum(1)).ravel()
    for _ in range(times): W = W * .4 + (A @ W) / np.maximum(s, 1)[:, None] * .6
    return W


def follow(b, P, F, total, ban=HAND, times=30):
    """Weights for something sculpted round the body: the nearest skin's, evened out."""
    ok = np.arange(13380)[(b.bone(*ban)[:13380] < .3)] if ban else np.arange(13380); d, i = cKDTree(b.V[ok]).query(P, 6); w = 1 / (d + .012) ** 2; W = (b.W[ok[i]] * w[..., None]).sum(1); W /= W.sum(1, keepdims=True); return np.c_[soften(F, len(P), W, times), np.zeros((len(P), total - W.shape[1]))]


def hung(names, P, W, chains, s, start=.04, full=.3):
    """Hand a hanging edge over to its own chains of bones: s 0 at the top, 1 at the hem; chains {name: (share of each point, [heads as s])}."""
    share = np.stack([np.clip(c[0], 0, None) for c in chains.values()], 1); share /= np.maximum(1e-9, share.sum(1, keepdims=True)); own = smooth(start, full, s); W = W * (1 - own)[:, None]
    for (n, (_, at)), q in zip(chains.items(), share.T):
        for i, a in enumerate(at):
            up = 1 if i == 0 else smooth(a - .08, a + .1, s); down = 1 if i == len(at) - 1 else 1 - smooth(at[i + 1] - .08, at[i + 1] + .1, s); W[:, names.index(f"{n}{i + 1}")] += own * q * up * down
    return W / np.maximum(1e-9, W.sum(1, keepdims=True))


def lobes(P, c, turns): a = np.arctan2(P[:, 0] - c[0], P[:, 2] - c[2]); return [np.clip(np.cos(a - t), 0, 1) ** 1.5 + 1e-3 for t in turns]


SIDES = {"hem_f": 0, "hem_l": np.pi / 2, "hem_b": np.pi, "hem_r": -np.pi / 2}


def hem_bones(c, top, floor, r, depth=2, parent="pelvis"):
    out = {}
    for n, t in SIDES.items():
        for i in range(depth): s = [.08, .52, .8][i]; out[f"{n}{i + 1}"] = [parent if i == 0 else f"{n}{i}", np.array([c[0] + np.sin(t) * r * (.6 + .4 * s), top + (floor - top) * s, c[2] + np.cos(t) * r * .8 * (.6 + .4 * s)])]
    return out


def tubes(paths, radii, sides=3, flat=.55, seed=0):
    """Locks of hair, straws, wire: a many-sided tube along each path. Returns points, triangles, and (which, how far along) a point."""
    P, F, who, along = [], [], [], []; at = 0; r = np.random.default_rng(seed)
    for k, (p, rad) in enumerate(zip(paths, radii)):
        p = np.asarray(p, float); n = len(p); t = norm(np.gradient(p, axis=0)); u = norm(np.cross(t, r.normal(size=3))); u = norm(u - t * (u * t).sum(1, keepdims=True)); v = np.cross(t, u); a = np.arange(sides) / sides * 2 * np.pi
        P.append((p[:, None] + np.asarray(rad).reshape(-1, 1, 1) * (np.cos(a)[None, :, None] * u[:, None] + flat * np.sin(a)[None, :, None] * v[:, None])).reshape(-1, 3)); i = np.arange(n - 1)[:, None] * sides + np.arange(sides); j = np.arange(n - 1)[:, None] * sides + (np.arange(sides) + 1) % sides
        F.append(np.concatenate([np.stack([i, j, j + sides], -1).reshape(-1, 3), np.stack([i, j + sides, i + sides], -1).reshape(-1, 3)]) + at); who.append(np.full(n * sides, k)); along.append(np.repeat(np.linspace(0, 1, n), sides)); at += n * sides
    return np.concatenate(P), np.concatenate(F), np.concatenate(who), np.concatenate(along)


# ---- faces ----
def corners(b):
    """The corners of the mouth, left and right, as places on the skin."""
    D = np.linalg.norm(b.h.target("caucasian/mouth-corner-puller"), axis=1)[:13380]; return [b.V[np.argmax(D * (b.h.base[:13380, 0] * s > .012))] for s in (1, -1)]


def grin(b, out=.018, up=.012, back=.012, r=.024):
    """Draw the corners of the mouth further than a mouth goes."""
    V = b.V.copy()
    for s, c in zip((1, -1), corners(b)): w = np.exp(-(np.linalg.norm((V - c) * [1, 1.25, .8], axis=1) / r) ** 2) * (b.bone("head", "jaw") > .4); V += w[:, None] * [s * out, up, -back]
    b.V = V


def slit(P, line, wide):
    """1 on a line drawn over the skin, 0 off it."""
    d = np.full(len(P), 9.)
    for a, c in zip(line[:-1], line[1:]): d = np.minimum(d, cap(P, a, c, 0, 0))
    return np.exp(-(d / wide) ** 2)


def eyeballs(b, total, columns, iris=(.55, .6, .62), pupil=.0016, blood=.5, name="eyes", white=1.0):
    """Eyes on bones of their own, so that they can follow you."""
    L = []
    for s, g, c in ((0, "helper-l-eye", b.eyes[0]), (1, "helper-r-eye", b.eyes[1])):
        l = b.part(g, name=name, fine=3, count=220, dense=2.4, snap=False); W = np.zeros((len(l["P"]), total)); W[:, columns[s]] = 1; l["W"] = W
        def work(P, N, col, W, names, c=c):
            d = P - c; r = np.linalg.norm(d, axis=1); off = np.hypot(d[:, 0], d[:, 1]); front = d[:, 2] > 0; e = np.where(front, off, 1); v = smooth(.8, .97, ridged(P, .0045, 3)) * smooth(.004, .010, e); C = np.array([.62, .6, .52]) * white * (1 - .35 * smooth(.004, .012, e))[:, None]; C = C * (1 - blood * v[:, None]) + np.array([.3, .02, .015]) * blood * v[:, None]
            i = smooth(.0062, .0052, e); C = C * (1 - i[:, None]) + np.array(iris) * (.75 + .25 * noise(np.c_[np.arctan2(d[:, 1], d[:, 0]) * 3, off * 60, r * 0], .3, 4))[:, None] * i[:, None]; ring = np.exp(-((e - .0058) / .0008) ** 2); C *= (1 - .55 * ring)[:, None]; p = smooth(pupil + .0004, pupil, e); C = C * (1 - p[:, None]) + .004 * p[:, None]; return np.zeros(len(P)), C, np.full(len(P), .12), None
        l["work"] = work; L.append(l)
    return L


def maw(b, spread=26, reach=(.120, .075)):
    """Makes a mouth ready to open much too far: the jaw's pull laid softly over the cheeks. Returns the middle of the lips, and the throat."""
    skin = np.arange(len(b.V)) < 13380; J = b.J; lip = (b.V[b.h.groups["helper-upper-teeth"]].mean(0) + b.V[b.h.groups["helper-lower-teeth"]].mean(0)) / 2; lip[2] = b.V[skin & (np.abs(b.V[:, 0]) < .012) & (np.abs(b.V[:, 1] - lip[1]) < .030), 2].max(); Q = b.h.F[b.h.F.max(1) < 13380]; throat = lip - [0, 0, .030]
    o = b.V[:13380] - throat; wall = ((o * normals(b.V, triangles(Q))[:13380]).sum(1) < 0) & (np.linalg.norm(o, axis=1) < .055) & (o[:, 1] < .028); b.V[:13380][wall] = throat + o[wall] * [.70, 1, 1]
    a1, a2 = Q[:, [0, 1, 2, 3]].ravel(), Q[:, [1, 2, 3, 0]].ravel(); jaw = b.names.index("jaw"); w = b.W[:13380, jaw].copy(); held = np.abs(b.V[:13380, 0]) < .009; first = w.copy(); loose = smooth(reach[0], reach[1], np.linalg.norm(b.V[:13380] - lip, axis=1)) * ~held
    for _ in range(spread): t, k = np.zeros(13380), np.zeros(13380); np.add.at(t, a1, w[a2]); np.add.at(k, a1, 1); np.add.at(t, a2, w[a1]); np.add.at(k, a2, 1); w = w + loose * .8 * (t / np.maximum(k, 1) - w)
    rest = b.W[:13380].sum(1) - first; b.W[:13380] *= ((1 - w) / np.maximum(1e-6, 1 - first))[:, None]; b.W[:13380, jaw] = w; lost = (1 - first) < 1e-3; b.W[np.nonzero(lost)[0], b.names.index("head")] += 1 - w[lost]; return lip, throat


def sink(b, deep, wide=.017, ring=0.):
    """The eyes pushed back into the skull."""
    skin = np.arange(len(b.V)) < 13380
    for x in b.eyes: e = np.linalg.norm((b.V - x) * [.92, 1, .75], axis=1); b.V[:, 2] -= skin * deep * np.exp(-((e - ring) / wide) ** 2)


def nails_long(b, much=.018):
    """Finger ends drawn out to a point."""
    V = b.V.copy()
    for s in "lr":
        for f in HAND[1:]:
            j = b.J[f"{f}_03_{s}"]; ax = norm(j[2] - j[1]); L = np.linalg.norm(j[2] - j[1]); t = (V - j[1]) @ ax / L; w = b.bone(f"{f}_03_{s}") * smooth(.45, 1.1, t); V += w[:, None] * ax * much; c = j[1] + np.outer(t * L, ax); V = np.where((w > 0)[:, None], c + w[:, None] * ax * much + (V - c - w[:, None] * ax * much) * (1 - .55 * smooth(.75, 1.15, t) * (w > 0))[:, None], V)
    b.V = V


def limbs(b, hidden, feet=False, skin="old_caucasian_male", hands=1500, tint=(.5, .53, .47), keep=.25, dark=.6, dense=1.35, flesh=None):
    """The hands (and feet) that show, as layers."""
    keepers = bare(b, hidden); out = []
    for s in "lr":
        m = keepers * (b.bone(*[f"{h}{x}" if h == "hand" else f"{h}_0{i}_{s}" for h in HAND for i in (1, 2, 3) for x in [f"_{s}"]], f"lowerarm_{s}") > .3); earth = flesh or dead_skin(b, tint, keep, eyes=False)
        def work(P, N, c, W, names, s=s, earth=earth):
            H, C, R, g = earth(P, N, c, W, names); tip = W[:, [i for i, n in enumerate(names) if n.endswith(f"_03_{s}") and n.startswith(HAND)]].sum(1); on = np.zeros(len(P))
            for f in HAND[1:]: j = b.J[f"{f}_03_{s}"]; ax = norm(j[2] - j[1]); on += W[:, names.index(f"{f}_03_{s}")] * smooth(.25, 1.0, (P - j[1]) @ ax / np.linalg.norm(j[2] - j[1]))
            C = C * (1 - .85 * dark * on)[:, None] + np.array([.012, .009, .006]) * .85 * dark * on[:, None]; return H, C, np.clip(R - .12 * on, .2, 1), g
        out.append(b.layer(m, name=f"hand_{s}", picture=skin_of(skin), work=work, fine=2, count=hands, dense=dense))
        if feet: out.append(b.layer(keepers * (b.bone(f"foot_{s}", f"ball_{s}", f"calf_{s}") > .4), name=f"foot_{s}", picture=skin_of(skin), work=dead_skin(b, np.array(tint) * .75, keep, eyes=False, wet=.35), fine=2, count=700, dense=.9))
    return out


def head(b, work, skin="old_caucasian_male", count=2300, dense=2.7, fine=2, down=.0):
    return b.layer(np.r_[np.ones(13380), np.zeros(len(b.V) - 13380)] * (b.bone("head", "jaw", "neck") > .3), name="head", picture=skin_of(skin), work=work, fine=fine, count=count, dense=dense)


# ---- who they are ----
THIN = {"macrodetails/caucasian-male-old": 1, "macrodetails/universal-male-old-minmuscle-minweight": 1.05, "cheek/l-cheek-volume-decr": 1, "cheek/r-cheek-volume-decr": 1, "cheek/l-cheek-bones-incr": .8, "cheek/r-cheek-bones-incr": .8, "hip/hip-scale-horiz-decr": 1.3}
LONG = {"hands/l-hand-fingers-length-incr": 1, "hands/r-hand-fingers-length-incr": 1, "hands/l-hand-fingers-diameter-decr": .6, "hands/r-hand-fingers-diameter-decr": .6}


@figure
def hood(out):
    """The one who stands behind you, and digs: still in what it was buried in, the winding sheet drawn tight over its face, corded there, and breathed through in rags."""
    b = Body({**THIN, **LONG, "chin/chin-jaw-drop-incr": .4, "head/head-oval": .2, "caucasian/mouth-open": 1, "mouth/mouth-scale-horiz-incr": 1, "mouth/mouth-upperlip-volume-decr": 1, "mouth/mouth-lowerlip-volume-decr": 1, "caucasian/eyebrows-left-inner-up": 1, "caucasian/eyebrows-right-inner-up": 1, "caucasian/eye-left-closure": 1, "caucasian/eye-right-closure": 1}, tall=1.05, long_arms=1.1); nails_long(b, .012); J = b.J; top = J["pelvis"][1][1] + .12; mid = np.array([0, 0, -.01]); f = b.face; neck = J["neck_01"][1]
    lip, throat = maw(b); sink(b, .026, .0190); extra = hem_bones(mid, top, .02, .3); names = b.names + list(extra); n = len(names); ends = {}
    for s in "lr": h, e = J[f"hand_{s}"][1], J[f"lowerarm_{s}"][1]; ends[s] = (e, h, norm(h - e))
    def field(P):
        skirt, under = around(P, mid, .015, top + .05, .29, .160, .02, folds=.06, seed=3); d = [skirt, cap(P, [0, top - .1, -.02], J["spine_03"][1] + [0, .1, .02], .175, .165, (1, 1, 1.25)), cap(P, J["upperarm_l"][1] + [0, .01, 0], J["upperarm_r"][1] + [0, .01, 0], .07, .07), cap(P, neck + [0, -.05, 0], neck + [0, .05, .005], .12, .095)]; holes = [under]
        for s in "lr": e, h, a = ends[s]; d += [cap(P, J[f"upperarm_{s}"][1], e, .07, .075)]; w = np.linalg.norm(P - e - np.outer(np.clip((P - e) @ a, 0, .5), a), axis=1); d.append(cap(P, e, h + a * .035 + [0, -.02, 0], .07, .098)); holes.append(cap(P, h - a * .05, h + a * .3 + [0, -.03, 0], .04, .16))
        c = J["head"][1]; d += [ball(P, c + [0, .062, -.008], (.118, .165, .158)), cap(P, c + [0, .19, -.05], c + [0, .16, -.15], .05, .022), cap(P, c + [0, -.03, -.02], neck + [0, -.02, -.02], .125, .14)]
        holes.append(np.minimum(ball(P, [0, f[1] - .03, f[2] - .005], (.088, .124, .13)), ball(P, [0, f[1] - .135, f[2] + .035], (.088, .125, .125)))); return np.maximum(blend(*d, k=.05) + .006 * noise(P, .11, 4) + .012 - .020 * ridged(P * [1, .34, 1] + [0, 0, .3], .085, 5) ** 2 * smooth(1.62, 1.5, P[:, 1]) - .008 * ridged(P * [1.2, .5, 1.2], .04, 15), -np.minimum.reduce(holes))
    P, F = skinned(field, [-.62, 0, -.42], [.62, b.V[:13380, 1].max() + .12, .42], .0095); W = follow(b, P, F, n); s = (top - P[:, 1]) / top; W = hung(names, P, W, {k: (l, [.08, .52]) for k, l in zip(SIDES, lobes(P, mid, SIDES.values()))}, np.where(np.hypot(P[:, 0], P[:, 2]) < .46, s, 0) * (np.abs(P[:, 0]) < .4))
    wool = old_cloth((.098, .080, .058), 0, hem=lambda P: np.where(P[:, 1] < .5, P[:, 1], 9), tear=.13, seed=4, mud=.45, fold=.009, moth=.99, lift=2.2)
    def cowl(P, N, c, W, nm):   # its edge, round the face, has gone the way of the rest
        H, C, R, gone = wool(P, N, c, W, nm); e = np.minimum(ball(P, [0, f[1] - .03, f[2] - .005], (.088, .124, .13)), ball(P, [0, f[1] - .135, f[2] + .035], (.088, .125, .125))); fray = .012 + .016 * noise(P * [1, 1, .4], .020, 81) + .008 * noise(P, .006, 82); sag = ridged(P * [1, .30, 1] + [0, 0, .7], .055, 83) ** 2; fine = ridged(P * [1, .5, 1], .021, 84); return H + .0035 * (sag - .4), C * (.42 + .95 * sag)[:, None] * (.72 + .45 * fine)[:, None] * (1 - .45 * smooth(.035, .010, e))[:, None], R, gone | ((e < fray) & (P[:, 1] > f[1] - .15) & (P[:, 2] > f[2] - .08))
    # the sheet: it bridges what is narrower than itself, clings to the rest, and is drawn into the mouth
    near = Close(b, np.ones(13380)); k = np.arange(14) + .5; ph, th = np.arccos(1 - 2 * k / 14), np.pi * (1 + 5 ** .5) * k; off = np.c_[np.cos(th) * np.sin(ph), np.cos(ph), np.sin(th) * np.sin(ph)] * .0095
    def creases(P):
        q = P - lip; r = np.hypot(q[:, 0], q[:, 1]); a = np.arctan2(q[:, 1], q[:, 0]); star = ridged(np.c_[np.cos(a) * .06, np.sin(a) * .06, r * .16], .012, 61) ** 2 * smooth(.020, .034, r) * smooth(.105, .05, r); fall = ridged(P * [1, .26, .8], .019, 62) ** 2 * smooth(f[1] - .02, f[1] - .07, P[:, 1]); taut = ridged(P * [.22, 1, .4], .015, 63) ** 2 * smooth(f[1] + .012, f[1] + .04, P[:, 1]); return np.maximum(star, np.maximum(fall * .9, taut * .7))
    def sheet(P):
        d = np.mean([near(P + o) for o in off], 0) - .0030; d = blend(d, ball(P, lip - [0, .006, .044], (.036, .044, .016)), k=.008); d = blend(d, cap(P, neck + [0, .055, .030], neck + [0, -.17, .060], .050, .075), k=.03); return np.maximum(d - .0036 * creases(P), -.045 - P[:, 2] + f[2] - .10)
    SP, SF = skinned(sheet, [-.105, neck[1] - .13, f[2] - .15], [.105, b.V[:13380, 1].max() + .02, f[2] + .06], .0036, .5); SW = follow(b, SP, SF, n, times=8)
    axis = np.array([0, 0, f[2] - .078]); ang = np.arctan2(SP[:, 0] - axis[0], SP[:, 2] - axis[2]); rad = np.hypot(SP[:, 0] - axis[0], SP[:, 2] - axis[2])
    def bound(y, tilt, bow=.0, lift=.0024, n=27, wide=1.75):
        a = np.linspace(-wide, wide, n); h = y + tilt * np.sin(a) + bow * np.cos(a); r = []
        for q, k in zip(a, h): w = np.exp(-((SP[:, 1] - k) / .0045) ** 2 - ((ang - q) / .055) ** 2) * (rad > .02); near_ = w > .25 * w.max(); r.append(np.percentile(rad[near_], 82))
        r = np.convolve(np.r_[r[:1], r, r[-1:]], [.25, .5, .25], "valid"); r = np.maximum(r, np.convolve(np.r_[r[:3], r, r[-3:]], np.ones(7) / 7, "valid") - .0035); return np.stack([axis[0] + np.sin(a) * (r + lift), h, axis[2] + np.cos(a) * (r + lift)], 1)
    ey = (b.eyes[0][1] + b.eyes[1][1]) / 2; cords = [bound(ey + .008, .021), bound(ey + .001, .025, lift=.0030), bound(ey + .036, -.030), bound(lip[1] - .043, .012, .004), bound(lip[1] - .049, .009, .004, .0030)]
    def linen(P, N, c, W, nm):
        gap = near(P); n1, n2 = noise(P, .011, 51), noise(P, .0036, 52); e = np.stack([P - x for x in b.eyes]); e = np.linalg.norm(e * [.78, 1, .5], axis=2).min(0); under = P[:, 1] - f[1]; pit = smooth(.0275, .0185, e + .0045 * n1 + .0018 * n2); q = (P - lip + [0, .005, 0]) * [.92, .66, .0]; m = np.linalg.norm(q, axis=1); hole = smooth(.0250, .0185, m + .0028 * n1 + .0010 * n2) * (P[:, 2] > lip[2] - .05); damp = smooth(.046, .018, m + .008 * n1) * (P[:, 2] > lip[2] - .06)
        weep = smooth(.42, .92, noise(P * [1, .07, 1], .0050, 53)) * smooth(-.095, -.020, under) * smooth(.008, -.014, under) * smooth(.050, .028, np.min([np.abs(P[:, 0] - x[0]) for x in b.eyes], 0) * 1.5); run = smooth(.40, .95, noise(P * [1, .06, 1], .0060, 55)) * (P[:, 1] < lip[1] - .012) * smooth(.036, .020, np.abs(P[:, 0] - lip[0]))
        cr = creases(P); C = np.array([.225, .186, .126]) * (.80 + .26 * fbm(P, .035, 56))[:, None] * (.50 + .62 * cr)[:, None]; stain = smooth(.05, .62, fbm(P, .05, 57)); edge = np.exp(-((fbm(P, .05, 57) - .10) / .05) ** 2); C = C * (1 - stain[:, None] * [.50, .60, .70]) * (1 - .45 * edge)[:, None]; weave = .5 + .5 * np.sin(P[:, 0] * 5200) * np.sin(P[:, 1] * 5200); C *= (.90 + .10 * weave)[:, None]
        wet = np.clip(damp + .8 * weep + .8 * run, 0, 1); C = C * (1 - .62 * wet)[:, None] + np.array([.040, .016, .012]) * .55 * wet[:, None]; dark = np.maximum(pit * .93, hole); bite = np.max([slit(P, q, .0050) for q in cords], 0); C = C * (1 - .62 * bite)[:, None]; C = C * (1 - dark)[:, None] + np.array([.0040, .0026, .0026]) * dark[:, None]; return .0006 * (cr - .4) + .0001 * weave - .0008 * hole - .0016 * bite, np.clip(C, 0, 1), np.clip(.84 - .44 * wet + .25 * dark, .3, .95), None
    # what is left of it over the mouth: one torn web from lip to lip, that every breath draws in and every scream draws out
    front = SP[(np.abs(SP[:, 0] - lip[0]) < .06) & (SP[:, 2] > lip[2] - .060)]
    def rim(x, up): d = (front[:, 1] - lip[1] + .004) * up; k = (d > .016) & (d < .036) & (np.abs(front[:, 0] - x) < .006); q = front[k]; r = q[np.argmax(q[:, 2] - .8 * np.abs(d[k] - .023))].copy(); r[0] = x; return r
    nx, ny = 21, 17; xs = np.linspace(-.036, .036, nx); up_, lo_ = np.array([rim(lip[0] + x * .96, 1) for x in xs]), np.array([rim(lip[0] + x * .90, -1) for x in xs]); ease = np.array([.25, .5, .25])
    for q in (up_, lo_):
        for c in (1, 2): q[:, c] = np.convolve(np.r_[q[:2, c], q[:, c], q[-2:, c]], np.ones(5) / 5, "valid")
    v = np.linspace(-.10, 1.10, ny)[:, None, None]; web = up_[None] + (lo_ - up_)[None] * np.clip(v, -.10, 1.10); arch = np.sin(np.pi * np.clip(v[..., 0], 0, 1)) * np.cos(np.linspace(-1.35, 1.35, nx))[None]; web[..., 2] += .0012 - .0035 * arch + .0016 * np.sin(np.arange(nx) * 1.9)[None] * arch - .0045 * ((v[..., 0] < 0) | (v[..., 0] > 1)); XP = web.reshape(-1, 3)
    g = (np.arange(ny - 1)[:, None] * nx + np.arange(nx - 1)[None]).ravel(); XF = np.concatenate([np.c_[g, g + nx, g + nx + 1], np.c_[g, g + nx + 1, g + 1]]); XF = np.concatenate([XF, XF[:, ::-1] + len(XP)]); XP = np.concatenate([XP, XP - [0, 0, .0009]]); XW = np.zeros((len(XP), n)); jw = np.tile(np.repeat(np.linspace(-.10, 1.10, ny), nx), 2); XW[:, names.index("jaw")] = smooth(.05, .95, jw); XW[:, names.index("head")] = 1 - XW[:, names.index("jaw")]
    def webbed(P, N, c, W, nm):
        q = P - lip; wander = noise(P * [1, 1, .3], .010, 98); run = noise(P * [1, .22, .3], .0085, 94) + .55 * noise(P * [1, .35, .3], .0040, 95); edge = np.maximum(smooth(.017, .027, np.abs(q[:, 0])), np.maximum(smooth(.008, .015, q[:, 1]), smooth(-.019, -.026, q[:, 1]))); past = np.maximum(np.abs(q[:, 0]) - .0290 - .0045 * wander, np.maximum(q[:, 1] - .0175 - .004 * wander, -.0290 - .004 * wander - q[:, 1]))
        thread = .5 + .5 * np.sin(P[:, 0] * 2600 + 3 * noise(P, .01, 96)); C = np.array([.120, .094, .062]) * (.40 + .60 * smooth(-.3, .8, noise(P * [1, .3, 1], .006, 97)))[:, None] * (.75 + .25 * thread)[:, None]; own = linen(P, N, c, W, nm)[1]; C = C * (1 - .75 * edge)[:, None] + own * .75 * edge[:, None]
        return .0003 * thread, C, np.full(len(P), .60), (run > .06 + .95 * edge) | (past > 0)
    turns = []
    for k in range(3): a = np.linspace(0, 2 * np.pi, 21); turns.append(np.stack([np.sin(a) * (.066 + .002 * k), neck[1] + .034 - .010 * k + .004 * np.sin(a * 2 + k) - .010 * np.cos(a), neck[2] + .012 + np.cos(a) * (.070 + .002 * k)], 1))
    turns = [t + [0, -.012, .006] for t in turns]; RP, RF, _, _ = tubes(turns + cords, [np.full(len(t), .0042) for t in turns] + [np.full(len(t), .0027) for t in cords], 5, 1.0); RW = follow(b, RP, RF, n, times=2); RW[:21 * 5 * 3] = 0; RW[:21 * 5 * 3, names.index("neck_01")] = 1
    cord = lambda P, N, c, W, nm: (.0004 * np.sin(P[:, 0] * 900 + P[:, 1] * 1400), np.array([.17, .125, .07]) * (.6 + .4 * np.sin(P[:, 0] * 900 + P[:, 1] * 1400 + P[:, 2] * 800))[:, None], np.full(len(P), .9), None)
    build("hood", b, [{"name": "robe", "tris": True, "P": P, "Q": F, "W": W, "work": cowl, "count": 3900, "reach": .02}, {"name": "sheet", "tris": True, "P": SP, "Q": SF, "W": SW, "work": linen, "count": 3000, "dense": 2.9}, {"name": "cord", "tris": True, "P": RP, "Q": RF, "W": RW, "work": cord, "count": 900, "dense": .6, "snap": False}, {"name": "web", "tris": True, "P": XP, "Q": XF, "W": XW, "work": webbed, "count": 620, "dense": 2.6, "snap": False}] + limbs(b, np.array([], int), hands=1150), out, extra=extra)


@figure
def convict(out):
    """Everybody on the bus: starved, shaven, in stripes, and their mouths sewn up so that nobody need hear them."""
    gaunt = {f"{part}/{s}-{k}": v for s in "lr" for part, k, v in (("cheek", "cheek-inner-decr", 1.1), ("eyes", "eye-push2-in", .7), ("eyes", "eye-bag-in", .9))}
    b = Body({**THIN, **gaunt, "macrodetails/universal-male-old-minmuscle-minweight": 1.15, "head/head-oval": .5, "chin/chin-jaw-drop-incr": .8, "chin/chin-width-decr": .5, "mouth/mouth-upperlip-volume-decr": 1, "mouth/mouth-lowerlip-volume-decr": 1, "caucasian/mouth-open": .42, "caucasian/eyebrows-left-inner-up": 1, "caucasian/eyebrows-right-inner-up": 1, "caucasian/eye-left-opened-up": 1, "caucasian/eye-right-opened-up": 1, "neck/neck-scale-horiz-decr": .5}, tall=1.0, long_arms=1.04); nails_long(b, .006); lip, throat = maw(b); sink(b, .0070, .0085, .0195); J = b.J
    for g in ("helper-l-eye", "helper-r-eye"): b.V[b.h.groups[g]] -= [0, 0, .0042]
    b.eyes = [x - [0, 0, .0042] for x in b.eyes]; extra = {"eye_l": ["head", b.eyes[0]], "eye_r": ["head", b.eyes[1]]}; n = len(b.names) + 2
    suit, h1 = b.wear("clothes", "male_casualsuit02"); shoes, h2 = b.wear("clothes", "shoes03")
    def stripes(P, N, c):
        arm = smooth(.17, .2, np.abs(P[:, 0])) * (P[:, 1] > 1.0); a = norm(J["hand_l"][1] - J["upperarm_l"][1]); q = P * np.c_[np.sign(P[:, 0]), np.ones(len(P)), np.ones(len(P))]; t = np.where(arm > .5, (q - J["upperarm_l"][1]) @ a, P[:, 1]) + .004 * noise(P, .08, 3); w = smooth(-.12, .12, np.sin(t / .062 * 2 * np.pi)); return (np.array([.215, .205, .165]) * w[:, None] + np.array([.026, .027, .034]) * (1 - w)[:, None]) * (.8 + .4 * (c @ LUMA)[:, None] / max(1e-3, (c @ LUMA).mean()) * .5)
    suit.update(work=old_cloth((1, 1, 1), 0, hem=lambda P: np.where(P[:, 1] < .3, P[:, 1] - .06, 9), tear=.09, seed=9, mud=1.15, fold=.006, moth=.80, pattern=stripes), fine=2, count=3000); shoes.update(work=old_cloth((.1, .085, .07), .2, seed=2, mud=.3, fold=.001, moth=2), fine=1, count=700, dense=.8)
    old = dead_skin(b, (.50, .53, .47), .20, dark=.9, wet=.50, veins=.8); f = b.face; C_ = corners(b); front = np.nonzero((np.abs(b.V[:13380, 0]) < .045) & (b.V[:13380, 2] > lip[2] - .060))[0]; F_ = b.V[front]
    def lips(x, up):   # a place on the edge of one lip
        d = (F_[:, 1] - lip[1]) * up; k = ((d > .010) & (d < .045) if up > 0 else (d > .012) & (d < .070)) & (np.abs(F_[:, 0] - x) < .012); q = F_[k]; best = q[np.argmax(q[:, 2] - .55 * np.abs(q[:, 1] - lip[1]) - 1.6 * np.abs(q[:, 0] - x))].copy(); best[0] = x; return best
    sewn, rng = [], np.random.default_rng(12)
    for i, x in enumerate(np.linspace(-.021, .021, 8)): u, l = lips(x, 1), lips(x + (.0030 if i % 2 else -.0024), -1); u, l = u + [0, .0045, .0012], l + [0, -.0050, .0012]; m = (u + l) / 2 + [rng.normal() * .0012, 0, .0030]; sewn.append(np.array([u + [0, .0022, -.0030], u, u * .7 + l * .3 + [0, 0, .0022], m, u * .3 + l * .7 + [0, 0, .0022], l, l + [0, -.0022, -.0030]]))
    holes = np.array([q[k] for q in sewn for k in (1, 5)]); scar = [np.array([f + [.052, .080, .02], f + [.030, .115, .0], f + [.006, .128, -.03], f + [-.020, .130, -.07]]), np.array([b.eyes[1] + [-.004, .020, .012], b.eyes[1] + [-.012, -.006, .014], b.eyes[1] + [-.010, -.034, .012]])]
    def look(P, N, c, W, nm):
        H, K, R, g = old(P, N, np.maximum(c, np.median(c, 0) * .75), W, nm); n1, n2 = noise(P, .011, 51), noise(P, .0036, 52); q = np.stack([P - x for x in b.eyes]); q[..., 1] *= np.where(q[..., 1] > 0, 1, .80); e = np.linalg.norm(q * [.82, 1, .6], axis=2).min(0); under = P[:, 1] - f[1]; pit = smooth(.0290, .0170, e + .0044 * n1 + .0018 * n2)
        m = np.hypot((P[:, 0] - lip[0]) * .62, P[:, 1] - lip[1]); into = ((P - throat) * N).sum(1); hole = smooth(.002, -.004, into) * (np.linalg.norm((P - throat) * [1, .8, .8], axis=1) < .060) * (P[:, 1] < lip[1] + np.where(P[:, 2] > lip[2] - .026, .0125, .030)) * (P[:, 2] > lip[2] - .085); sore = smooth(.024, .010, m + .0030 * n1) * (P[:, 2] > lip[2] - .045); prick = np.exp(-(cKDTree(holes).query(P)[0] / .0030) ** 2)
        run = smooth(.45, .95, noise(P * [1, .07, 1], .0048, 53)) * (P[:, 1] < lip[1] - .006) * smooth(-.150, -.110, under) * smooth(.034, .020, np.abs(P[:, 0])) * (P[:, 2] > f[2] - .05); drawn = smooth(.86, .97, ridged(P * [1, .20, 1], .0085, 54)) * smooth(-.012, -.034, under) * smooth(-.115, -.085, under) * (P[:, 2] > f[2] - .05); stubble = smooth(.02, .07, under - .62 * (P[:, 2] - f[2]) - .055) * (.6 + .4 * noise(P, .0016, 58)); cut = np.maximum(slit(P, scar[0], .0030), slit(P, scar[1], .0022)); along = np.abs(np.sin((P[:, 0] * .7 + P[:, 2]) * 420)); tack = np.maximum(slit(P, scar[0], .0085), slit(P, scar[1], .0065)) * smooth(.90, .98, along)
        for k, tone, how in ((stubble * .45, [.055, .052, .050], 1), (drawn * .5, [.03, .02, .02], 1), (sore * .80, [.085, .022, .020], 1), (run * .70, [.050, .010, .009], 1), (pit * .93, [.022, .010, .013], 1), (cut * .9, [.10, .020, .018], 1), (tack * .8, [.010, .008, .008], 1), (prick * .95, [.030, .004, .004], 1), (hole, [.0010, .0006, .0006], 1)): K = K * (1 - k)[:, None] + np.array(tone) * k[:, None]
        return H - .0009 * drawn - .0010 * cut - .0008 * prick, K, np.clip(R - .18 * np.clip(sore + run + prick, 0, 1) + .3 * hole + .2 * pit, .16, .95), g
    TP, TF, _, along_ = tubes(sewn, [np.full(7, .00105)] * len(sewn), 4, 1.0); TW = np.zeros((len(TP), n)); TW[:, b.names.index("jaw")] = smooth(.22, .78, along_); TW[:, b.names.index("head")] = 1 - TW[:, b.names.index("jaw")]
    gullet = lip - [0, .030, .074]; GP, GF = skinned(lambda P: ball(P, gullet, (.030, .060, .020)), gullet - [.05, .08, .04], gullet + [.05, .08, .04], .010); GW = np.zeros((len(GP), n)); GW[:, b.names.index("head")] = smooth(-.03, .03, GP[:, 1] - gullet[1]); GW[:, b.names.index("jaw")] = 1 - GW[:, b.names.index("head")]
    ring = [[J[f"hand_{s}"][1] - norm(J[f"hand_{s}"][1] - J[f"lowerarm_{s}"][1]) * .03, norm(J[f"hand_{s}"][1] - J[f"lowerarm_{s}"][1])] for s in "lr"]; paths = []
    for c, a in ring: u = norm(np.cross(a, [0, 1, .2])); v = np.cross(a, u); t = np.linspace(0, 2 * np.pi, 17); paths += [c + np.outer(np.cos(t), u) * .036 + np.outer(np.sin(t), v) * .036 + a * k for k in (-.011, 0, .011)]
    for c, a in ring:
        for i in range(5): m = c + [0, -.045 - .03 * i, .0]; u = np.array([1, 0, 0]) if i % 2 else np.array([0, 0, 1.]); t = np.linspace(0, 2 * np.pi, 9); paths.append(m + np.outer(np.cos(t), u) * .009 + np.outer(np.sin(t), [0, 1, 0]) * .019)
    P, F, who, _ = tubes(paths, [np.full(len(p), .0068 if len(p) == 17 else .0036) for p in paths], 5, 1.0); W = np.zeros((len(P), n)); left = np.isin(who, [0, 1, 2, *range(6, 11)]); W[left, b.names.index("lowerarm_l")] = 1; W[~left, b.names.index("lowerarm_r")] = 1
    iron = {"name": "irons", "tris": True, "P": P, "Q": F, "W": W, "work": plain((.045, .035, .028), .5, .9, 4), "dense": .8, "snap": False}
    build("convict", b, [suit, shoes, head(b, look, count=3000, dense=3.0, fine=3), {"name": "thread", "tris": True, "P": TP, "Q": TF, "W": TW, "work": plain((.020, .016, .014), .7), "count": 400, "dense": .8, "snap": False}, {"name": "gullet", "tris": True, "P": GP, "Q": GF, "W": GW, "work": plain((.0008, .0006, .0006), .92), "count": 90, "dense": .2, "snap": False}] + eyeballs(b, n, (n - 2, n - 1), (.52, .55, .50), .0009, .8) + mouth_parts(b) + limbs(b, np.union1d(h1, h2), hands=1000) + [iron], out, extra=extra)


@figure
def hollow(out):
    """The Hollow Man: an undertaker's coat, arms to his knees, and a pumpkin that was carved years ago and has gone on rotting."""
    b = Body({**THIN, **LONG, "macrodetails/universal-male-old-minmuscle-minweight": 1.2, "hands/l-hand-scale-incr": 1, "hands/r-hand-scale-incr": 1, "torso/measure-shoulder-dist-incr": .7, "neck/neck-scale-vert-incr": 1}, tall=1.32, long_arms=1.3); nails_long(b, .04); J = b.J; suit, hide = b.wear("clothes", "male_elegantsuit01"); top = J["pelvis"][1][1] + .09; mid = np.array([0, 0, -.01]); extra = hem_bones(mid, top, .42, .26); names = b.names + list(extra); n = len(names); c = J["head"][1] + [0, .052, .034]; R0 = np.array([.215, .178, .2])
    def coat(P):
        d, under = around(P, mid, .40, top + .03, .31, .172, .02, folds=.045, seed=12, squash=.8); a = np.arctan2(P[:, 0], P[:, 2]); return np.maximum(np.maximum(d, -under), .09 + .12 * np.clip((top - P[:, 1]) / top, 0, 1) - np.where(P[:, 2] > 0, np.abs(P[:, 0]), 9))
    P, F = skinned(coat, [-.45, .38, -.4], [.45, top + .05, .4], .009); W = follow(b, P, F, n); W = hung(names, P, W, {k: (l, [.08, .52]) for k, l in zip(SIDES, lobes(P, mid, SIDES.values()))}, (top - P[:, 1]) / (top - .42), .02, .2)
    shoes, h2 = b.wear("clothes", "shoes03"); shoes.update(work=old_cloth((.10, .085, .07), .1, seed=21, mud=.5, fold=.001, moth=2), fine=1, count=500, dense=.6); hide = np.union1d(hide, h2)
    black = old_cloth((.075, .07, .075), .15, hem=lambda P: np.where(P[:, 1] < .9, P[:, 1] - .40, 9), tear=.16, seed=13, mud=.6, fold=.008, moth=.86, lift=1.6); suit.update(work=old_cloth((.2, .19, .2), .15, hem=lambda P: np.where(P[:, 1] < .3, P[:, 1] - .09, 9), tear=.1, seed=15, mud=.8, fold=.006, moth=.87), fine=1, count=2600)
    def ribs(Q): a = np.arctan2(Q[:, 0], Q[:, 2]) + .10 * noise(Q, .16, 2); return np.abs(np.sin(a * 5.5 + .7))
    def shape(Q): sag = Q + np.c_[.014 * noise(Q, .13, 5), .024 * noise(Q, .14, 6) + .030 * smooth(.05, .2, Q[:, 0] + .25 * Q[:, 1]), .012 * noise(Q, .12, 8)]; q = sag / R0; r = np.linalg.norm(q, axis=1); d = (r - 1) * .18; d += .020 * (1 - ribs(Q)) ** 2.2; d += .045 * np.exp(-(np.hypot(Q[:, 0], Q[:, 2]) / .05) ** 2) * (Q[:, 1] > 0); return d - .02 * np.exp(-(np.linalg.norm(Q - [.15, .06, .11], axis=1) / .05) ** 2) * -1
    def tri(Q, x, y, w, h, lean): u = (Q[:, 0] - x) / w; v = (Q[:, 1] - y) / h; v = v - lean * u; return np.maximum(np.abs(u) + np.maximum(v, 0) * .9 - 1, np.maximum(-v - .55, v - 1)) * min(w, h) * .7
    def mouth(Q):
        u = Q[:, 0] / .168; base = -.046 + .085 * u ** 2; fade = np.clip(1.05 - u ** 2, 0, 1); saw = (.036 * np.abs((u * 3.4 + .15) % 1 * 2 - 1) - .012 + .006 * noise(Q * [1, 0, 0], .02, 4)) * fade; low = .034 * np.abs((u * 2.9 + .6) % 1 * 2 - 1) * fade; return np.maximum(np.maximum(Q[:, 1] - (base + .002 + saw), (base - .060 * fade + low) - Q[:, 1]), (np.abs(u) - 1) * .15)
    def gourd(P):
        Q = P - c; d = shape(Q); wall = np.maximum(d, -(d + .021)); holes = np.where(Q[:, 2] > .02, np.minimum(np.minimum(tri(Q, .074, .046, .054, .034, .85), tri(Q, -.077, .052, .050, .038, -.75)), np.minimum(tri(Q, .004, .004, .012, .020, .2), mouth(Q))), 1); stem = blend(cap(Q, [0, .135, 0], [.012, .20, -.015], .028, .017), cap(Q, [.012, .20, -.015], [.05, .232, -.04], .017, .012), k=.02); return np.minimum(np.maximum(wall, -holes), stem)
    P2, F2 = skinned(gourd, c - [.25, .22, .25], c + [.25, .26, .25], .0052); Q = P2 - c; W2 = np.zeros((len(P2), n)); low = smooth(-.022, -.055, Q[:, 1] - .062 * (Q[:, 0] / .15) ** 2) * smooth(-.09, .07, Q[:, 2]); low = smooth(-.03, -.07, Q[:, 1] - .085 * (Q[:, 0] / .168) ** 2) * smooth(-.09, .07, Q[:, 2]); W2[:, b.names.index("jaw")] = low; W2[:, b.names.index("head")] = 1 - low; b.J["jaw"][1] = c + [0, -.035, -.10]
    inner = lambda P: smooth(-.004, -.012, shape(P - c))
    def rot(P, N, col, W, nm):
        Q = P - c; k = inner(P); g = 1 - ribs(Q); m = fbm(Q, .07, 3); mould = smooth(.12, .5, fbm(Q, .05, 17) + .45 * smooth(-.02, -.16, Q[:, 1])); C = np.array([.27, .095, .020]) * (1 + .35 * m)[:, None] * (1 - .45 * g ** 2)[:, None]; brown = smooth(-.15, .5, fbm(Q, .085, 23) + .3); C = C * (1 - .72 * brown[:, None]) + np.array([.055, .030, .012]) * .72 * brown[:, None]; C = C * (1 - .7 * mould[:, None]) + np.array([.085, .095, .07]) * (.7 + .5 * noise(Q, .006, 9))[:, None] * .7 * mould[:, None]
        flesh = np.array([.42, .17, .045]) * (1 + .3 * fbm(Q, .02, 31))[:, None]; C = C * (1 - k)[:, None] + flesh * k[:, None]; stem = smooth(.155, .17, Q[:, 1]); C = C * (1 - stem[:, None]) + np.array([.06, .055, .03]) * stem[:, None]; edge = np.where(Q[:, 2] > .02, np.exp(-np.abs(np.minimum(np.minimum(tri(Q, .074, .046, .054, .034, .85), tri(Q, -.077, .052, .050, .038, -.75)), np.minimum(tri(Q, .004, .004, .012, .020, .2), mouth(Q)))) / .006), 0); C *= (1 - .85 * edge * (1 - k))[:, None]; pits = smooth(.55, .8, noise(Q, .009, 41)); H = -.0016 * pits * (1 - k) + .0009 * noise(Q, .004, 5) + .0022 * k * noise(Q * [1, .3, 1], .01, 8) + .0016 * mould * noise(Q, .0065, 2); C *= (1 - .6 * pits * (1 - k))[:, None]; char = np.clip(k * smooth(.02, .13, Q[:, 1]), 0, 1); C *= (1 - .8 * char)[:, None]; return H, np.clip(C, 0, 1), np.clip(.5 + .3 * mould - .12 * brown + .1 * k, .3, 1), None
    neck = b.layer(np.r_[np.ones(13380), np.zeros(len(b.V) - 13380)] * (b.bone("neck", "spine_03", "clavicle", "head", "jaw") > .25) * (b.V[:, 1] < c[1] - .122) * (np.abs(b.V[:, 0]) < .1) * (b.V[:, 1] > J["neck_01"][1][1] - .1), name="neck", picture=skin_of("old_caucasian_male"), work=dead_skin(b, (.3, .3, .24), .2, eyes=False), fine=2, count=300, dense=.9)
    build("hollow", b, [suit, shoes, {"name": "coat", "tris": True, "P": P, "Q": F, "W": W, "work": black, "count": 1500, "reach": .02}, {"name": "gourd", "tris": True, "P": P2, "Q": F2, "W": W2, "work": rot, "count": 3300, "dense": 1.7, "reach": .006, "glow": inner}, neck] + limbs(b, hide, hands=1150, tint=(.36, .36, .28), dark=.8, dense=1.0), out, extra=extra)


def locks(b, roots, long, seed=0, over=.01, front=.0, wave=.012, steps=26, keep=9, worn=0):
    """Hair let fall: every lock leaves its root, gives way to its own weight and lies on whatever is under it."""
    r = np.random.default_rng(seed); N = normals(b.V, triangles(b.h.F[b.h.F.max(1) < 13380])); tree = cKDTree(b.V[:13380]); P = b.V[roots] + N[roots] * .004; D = norm(N[roots] + np.array([0, .1, front])); path = [P]; L = long * (.75 + .5 * r.random(len(roots))); lift = over * (.5 + 1.3 * r.random(len(roots))); ph = r.random((len(roots), 3)) * 9
    for i in range(steps):
        D = norm(D * .62 + np.array([0, -.55, 0]) + .10 * np.stack([noise(P + ph, .11, 3 + k) for k in range(3)], 1)); Q = P + D * (L / steps)[:, None]; d, j = tree.query(Q); s = ((Q - b.V[j]) * N[j]).sum(1); need = lift * smooth(0, 5, i) + .004 + worn * smooth(b.J["neck_01"][1][1] + .10, b.J["neck_01"][1][1] + .02, Q[:, 1]); push = np.where((s < need) & (d < .12), need - s, 0); Q = Q + N[j] * push[:, None]; D = norm(Q - P); path.append(Q); P = Q
    S = np.stack(path, 1); t = np.linspace(0, 1, steps + 1); S = S + wave * t[None, :, None] * np.stack([np.sin(t[None] * (9 + 4 * ph[:, :1] / 9) + ph[:, k:k + 1]) for k in range(3)], -1) * [1, .2, 1]; pick = np.round(np.linspace(0, steps, keep)).astype(int); return S[:, pick]


def ribbons(paths, wide, seed=0, bow=.22):
    """Flat locks: two faces wide, the middle proud of the edges, so that light runs down them."""
    r = np.random.default_rng(seed); n = paths.shape[1]; t = norm(np.gradient(paths, axis=1)); side = norm(np.cross(t, norm(r.normal(size=(len(paths), 1, 3)) * [.5, .1, .5] + np.array([0, 0, 1.])))); out = np.cross(side, t); w = np.asarray(wide)[..., None]; P = np.stack([paths - side * w, paths + out * w * bow, paths + side * w], 2).reshape(-1, 3); i = (np.arange(len(paths))[:, None, None] * n * 3 + np.arange(n - 1)[None, :, None] * 3 + np.arange(2)[None, None]).ravel(); F = np.concatenate([np.c_[i, i + 1, i + 4], np.c_[i, i + 4, i + 3]]); return P, F, np.repeat(np.arange(len(paths)), n * 3), np.tile(np.repeat(np.linspace(0, 1, n), 3), len(paths))


def hair_layer(b, S, radius, chains, names, seed=0, tint=(.006, .005, .005), rough=.40, name="hair", joints={}):
    """Those locks as wet, tapering ropes on chains of bones; `chains` {name: place its locks end nearest to}. Adds the bones' places to the table it returns."""
    r = np.random.default_rng(seed + 1); rad = np.stack([radius * (.55 + .9 * r.random()) * np.r_[.7, np.linspace(1, .75, S.shape[1] - 3), .42, .03] for _ in S]); P, F, who, along = ribbons(S, rad, seed); keys = list(chains); ends = np.array([chains[k] for k in keys]); near = np.argmin(np.linalg.norm((S[:, -1, None] - ends[None]) * [1, .3, 1], axis=2), 1); W = np.zeros((len(P), len(names))); W[:, names.index("head")] = 1; table = {}
    for c, k in enumerate(keys):
        mine = near == c; mid = S[mine if mine.any() else slice(None)].mean(0); at = joints.get(k, [.12, .42, .72])
        for i, a in enumerate(at): table[f"{k}{i + 1}"] = ["head" if i == 0 else f"{k}{i}", mid[int(round(a * (S.shape[1] - 1)))]]
    share = {k: ((near[who] == c).astype(float), joints.get(k, [.12, .42, .72])) for c, k in enumerate(keys)}; loose = np.isin(near[who], [c for c, k in enumerate(keys) if k in joints]); W = hung(names, P, W, share, along, np.where(loose, -.02, .03), np.where(loose, .05, .3))
    n = S.shape[1]; k = r.integers(0, 6, len(S)); return {"name": name, "strip": True, "P": P, "Q": F, "W": W, "UV": np.c_[along, np.tile([.03, .5, .97], len(P) // 3)], "kind": k[who], "who": who, "tint": tint, "rough": rough}, table


def scalp(b, line=.058, back=-.03):
    """Points of the head that hair grows on."""
    V = b.V[:13380]; f = b.face; on = (b.bone("head")[:13380] > .7) & (V[:, 1] > f[1] + np.where(V[:, 2] > f[2] - .055, line, np.where(V[:, 2] > f[2] - .10, line - (f[2] - .055 - V[:, 2]) * 1.6, back))); return np.nonzero(on)[0]


def spread(P, count, seed=0):
    """`count` of these points, as far apart as they will go."""
    r = np.random.default_rng(seed); out = [int(r.integers(len(P)))]; d = np.linalg.norm(P - P[out[0]], axis=1)
    for _ in range(count - 1): k = int(np.argmax(d * (.85 + .3 * r.random(len(P))))); out.append(k); d = np.minimum(d, np.linalg.norm(P - P[k], axis=1))
    return np.array(out)


def cap_of_hair(b, names, on, thick=.007, tint=(.011, .009, .009)):
    """What lies under the locks: a dark, close skin of hair, so that no scalp shows."""
    mask = np.zeros(13380); mask[on] = 1; near = Close(b, mask); c = b.J["head"][1]; P, F = skinned(lambda P: np.maximum(near(P) - thick, -(near(P) + .004)), c + [-.13, -.06, -.17], c + [.13, .23, .16], .007, .6); W = np.zeros((len(P), len(names))); W[:, names.index("head")] = 1
    def work(P, N, c, W, nm): g = noise(P * [1, .15, 1], .003, 5); return .0008 * g, np.clip(np.array(tint) * (1 + .5 * g)[:, None], 0, 1), np.full(len(P), .34), None
    return {"name": "cap", "tris": True, "P": P, "Q": F, "W": W, "work": work, "count": 420, "dense": .9}


def gown(b, names, mid, top, hem, r0, r1, folds, seed, sleeves=True, collar=.035, fit=.009, train=0, high=0, full=None):
    """A dress: close above, full below; `full(P)` is how much further off it stands. Returns (points, triangles, weights, how far down the skirt)."""
    on = b.bone("spine", "clavicle", "upperarm", "pelvis", "thigh") + (b.bone("lowerarm") if sleeves else 0); on = (on > .5) & (b.V[:, 1] < b.J["neck_01"][1][1] + collar + high) & (b.V[:, 1] > top - .22); near = Close(b, on[:13380].astype(float)); lo = [-b.V[:13380, 0].max() - .02, hem - .01, -.52 - train]; hi = [b.V[:13380, 0].max() + .02, b.J["neck_01"][1][1] + .1 + high, .5]
    def field(P):
        Q = P.copy(); Q[:, 2] += train * np.clip((top - P[:, 1]) / (top - hem), 0, 1) ** 2 * (P[:, 2] < 0) * .5; skirt, under = around(Q, mid, hem, top, r0, r1, .016, folds=folds, seed=seed); d = near(P); body = np.where(P[:, 1] > top - .2, d - fit - (0 if full is None else full(P)) - .006 * ridged(P * [1, .5, 1], .05, seed + 3) ** 2, .1); return np.maximum(blend(skirt, body, k=.03), -np.where(P[:, 1] < top - .05, under, 1))
    P, F = skinned(field, lo, hi, .0095, .5); W = follow(b, P, F, len(names)); s = np.where(np.hypot(P[:, 0], P[:, 2]) < r0 + train + .1, (top - P[:, 1]) / (top - hem), 0) * (P[:, 1] < top); return P, F, hung(names, P, W, {k: (l, [.08, .52]) for k, l in zip(SIDES, lobes(P, mid, SIDES.values()))}, s)


SHE = {"macrodetails/caucasian-female-young": 1, "macrodetails/universal-female-young-minmuscle-minweight": 1.05, "cheek/l-cheek-volume-decr": 1, "cheek/r-cheek-volume-decr": 1, "breast/breast-volume-vert-down": 0}


@figure
def bride(out):
    """She is always a little nearer than she was: hair over her face, and under it two black pits with a light in each, and a mouth that opens too far."""
    gaunt = {f"{part}/{s}-{k}": v for s in "lr" for part, k, v in (("cheek", "cheek-inner-decr", 1), ("cheek", "cheek-bones-incr", .8), ("eyes", "eye-push2-in", .8), ("eyes", "eye-bag-in", .8))}
    b = Body({**{k: v for k, v in SHE.items() if v}, **LONG, **gaunt, "macrodetails/caucasian-female-young": .55, "macrodetails/caucasian-female-old": .45, "head/head-oval": .7, "chin/chin-jaw-drop-incr": 1, "chin/chin-width-decr": .6, "chin/chin-height-incr": .4, "mouth/mouth-scale-horiz-decr": .5, "mouth/mouth-upperlip-volume-decr": 1, "mouth/mouth-lowerlip-volume-decr": 1, "caucasian/mouth-open": .25, "caucasian/eyebrows-left-inner-up": .7, "caucasian/eyebrows-right-inner-up": .7}, tall=1.0, long_arms=1.06); nails_long(b, .007); J = b.J; f = b.face; skin = np.arange(len(b.V)) < 13380
    for x in b.eyes: e = np.linalg.norm((b.V - x) * [.92, 1, .75], axis=1); b.V[:, 2] -= skin * .0080 * np.exp(-((e - .0195) / .0075) ** 2)   # the sockets, sunk
    lip = (b.V[b.h.groups["helper-upper-teeth"]].mean(0) + b.V[b.h.groups["helper-lower-teeth"]].mean(0)) / 2; lip[2] = b.V[skin & (np.abs(b.V[:, 0]) < .012) & (np.abs(b.V[:, 1] - lip[1]) < .018), 2].max()
    Q = b.h.F[b.h.F.max(1) < 13380]; throat = lip - [0, 0, .030]; o = b.V[:13380] - throat; wall = ((o * normals(b.V, triangles(Q))[:13380]).sum(1) < 0) & (np.linalg.norm(o, axis=1) < .055) & (o[:, 1] < .028); b.V[:13380][wall] = throat + o[wall] * [.70, 1, 1]   # the inside of the cheeks, kept inside them
    a1, a2 = Q[:, [0, 1, 2, 3]].ravel(), Q[:, [1, 2, 3, 0]].ravel(); jaw_ = b.names.index("jaw"); w = b.W[:13380, jaw_].copy(); held = np.abs(b.V[:13380, 0]) < .009; first_ = w.copy(); far_ = np.linalg.norm(b.V[:13380] - lip, axis=1); loose = smooth(.120, .075, far_) * ~held   # the jaw's pull, spread softly over the cheeks
    for _ in range(26): t_, k_ = np.zeros(13380), np.zeros(13380); np.add.at(t_, a1, w[a2]); np.add.at(k_, a1, 1); np.add.at(t_, a2, w[a1]); np.add.at(k_, a2, 1); w = w + loose * .8 * (t_ / np.maximum(k_, 1) - w)
    rest_ = b.W[:13380].sum(1) - first_; b.W[:13380] *= ((1 - w) / np.maximum(1e-6, 1 - first_))[:, None]; b.W[:13380, jaw_] = w; lost = (1 - first_) < 1e-3; b.W[np.nonzero(lost)[0], b.names.index("head")] += 1 - w[lost]
    top = J["spine_01"][1][1] + .03; mid = np.array([0, 0, -.01]); extra = {"eye_l": ["head", b.eyes[0]], "eye_r": ["head", b.eyes[1]], **hem_bones(mid, top, .02, .32)}
    chains = {"hair_f": f + [.045, -.42, .07], "hair_g": f + [-.045, -.42, .07], "hair_l": f + [.12, -.40, -.02], "hair_r": f + [-.12, -.40, -.02], "hair_b": f + [0, -.45, -.24]}; chains = {k: np.array(v) for k, v in chains.items()}; more = [f"{k}{i}" for k in chains for i in (1, 2, 3)] + ["veil1", "veil2", "veil3"]; names = b.names + list(extra) + more; n = len(names)
    on = scalp(b); front = on[(b.V[on, 2] > f[2] - .10)]; rest = on[(b.V[on, 2] <= f[2] - .10)]; S1 = locks(b, front[spread(b.V[front], 128, 3)], .60, 4, over=.013, front=1.5, wave=.020, keep=10); S2 = locks(b, rest[spread(b.V[rest], 74, 5)], .66, 6, over=.012, wave=.020, keep=10); S = np.concatenate([S1, S2]); away = np.sign(S1[:, 2:3, 0] - .034 + 1e-4) * .040 * np.exp(-((S1[:, 2:3, 0] - .034) / .030) ** 2) * (S1[:, 4:5, 2] > f[2] - .03); S[:len(S1), 2:, 0] += away * np.r_[.6, np.ones(S.shape[1] - 3)]; hair, table = hair_layer(b, S, .0098, chains, names, 7, tint=(.030, .024, .019), rough=.55, joints={"hair_f": [.035, .33, .66], "hair_g": [.035, .33, .66]}); extra.update({k: table[k] for k in more if k in table})
    crown = J["head"][1] + [0, .155, -.045]
    def veil(u, v): w = .10 + .30 * v ** .8; a = u * (1.35 - .55 * v); q = np.stack([np.sin(a) * w * (1 + .1 * v), crown[1] - .02 * np.cos(a * 1.4) * 0 - v * 1.12 + .012 * np.cos(a), crown[2] - .035 - np.cos(a) * w * .62 * smooth(0, .3, v) - .10 * v - .02 * (1 - v)], -1); fold = .022 * v * (np.sin(u * 17 + 2 * v) + .5 * np.sin(u * 29 + 1)); return q + np.stack([np.sin(a), 0 * a, -np.cos(a)], -1) * fold[..., None]
    nu, nv = 46, 60; uu, vv = np.meshgrid(np.linspace(-1, 1, nu), np.linspace(0, 1, nv)); VP = veil(uu, vv).reshape(-1, 3); i = (np.arange(nv - 1)[:, None] * nu + np.arange(nu - 1)).ravel(); VF = np.concatenate([np.c_[i, i + 1, i + nu + 1], np.c_[i, i + nu + 1, i + nu]]); s = vv.ravel(); VW = np.zeros((len(VP), n)); VW[:, names.index("head")] = 1; VW = hung(names, VP, VW, {"veil": (np.ones(len(VP)), [.08, .38, .68])}, s, .03, .2); extra.update({f"veil{k + 1}": ["head" if k == 0 else f"veil{k}", veil(np.array([0.]), np.array([a]))[0]] for k, a in enumerate((.08, .38, .68))}); extra = {k: extra[k] for k in list(extra)[:10] + more}
    fl = np.random.default_rng(8); ring, blooms = [], []; hc = J["head"][1] + [0, .118, .002]
    for a in np.linspace(0, 2 * np.pi, 15)[:-1]:
        q = hc + np.array([np.sin(a) * .086, .026 - .030 * np.cos(a), np.cos(a) * .104]); blooms.append((q + fl.normal(size=3) * .004, .014 + .009 * fl.random()))
    for k in range(5): a = np.linspace(0, 2 * np.pi, 22) + k; ring.append(np.stack([hc[0] + np.sin(a) * (.086 + .006 * np.sin(a * 5 + k * 2)), hc[1] + .022 - .030 * np.cos(a) + .008 * np.cos(a * 7 + k * 3), hc[2] + np.cos(a) * (.104 + .006 * np.cos(a * 6 + k))], 1))
    for q, _ in blooms: d = norm(q - hc + fl.normal(size=3) * .03); ring.append(np.array([q, q + d * .03 + [0, -.004, 0], q + d * .05 + [0, -.02, 0]]))
    RP, RF, _, _ = tubes(ring, [np.full(len(p), .0021 if len(p) > 9 else .0014) for p in ring], 3, 1); RW = np.zeros((len(RP), n)); RW[:, names.index("head")] = 1; BP, BF = skinned(lambda P: np.minimum.reduce([np.linalg.norm(P - q, axis=1) - z * (1 + .55 * noise(P, .0085, 3 + i % 3)) for i, (q, z) in enumerate(blooms)]), hc - [.14, .06, .16], hc + [.14, .11, .16], .0055); BW = np.zeros((len(BP), n)); BW[:, names.index("head")] = 1
    dried = lambda P, N, c, W, nm: (.0012 * noise(P, .004, 3), np.clip(np.array([.13, .05, .045]) * (.7 + .6 * noise(P, .012, 5))[:, None] + np.array([.10, .08, .05]) * .5 * smooth(.1, .8, noise(P, .02, 9))[:, None], 0, 1), np.full(len(P), .8), None)
    names2 = b.names + list(extra); assert names2 == names, [a for a in zip(names, names2) if a[0] != a[1]][:4]
    lace = lambda P, N, c: np.tile([.44, .43, .37], (len(P), 1)) * (.86 + .14 * smooth(-.2, .5, np.sin(P[:, 1] * 900) * np.sin((P[:, 0] + P[:, 2]) * 900)))[:, None]
    arm = [[J[f"{k}_{s}"][1] for k in ("upperarm", "lowerarm", "hand")] for s in ("l", "r")]; neck = J["neck_01"][1]; yoke = J["spine_03"][1][1] + .045
    def down(P):   # how far along an arm (0 the shoulder, 1 the wrist), and how far off its bones
        best, t, turn = np.full(len(P), 9.), np.zeros(len(P)), np.zeros(len(P))
        for q in arm:
            whole = np.linalg.norm(q[1] - q[0]) + np.linalg.norm(q[2] - q[1]); at = 0
            for a, c in zip(q[:-1], q[1:]): u = ((P - a) @ (c - a)) / ((c - a) @ (c - a)); v = np.clip(u, 0, 1.12 if c is q[2] else 1); o = P - a - v[:, None] * (c - a); d = np.linalg.norm(o, axis=1); near = d < best; ax = norm(c - a); u1 = norm(np.cross(ax, [0, 0, 1.])); u2 = np.cross(ax, u1); turn[near] = np.arctan2(o @ u1, o @ u2)[near]; best[near] = d[near]; t[near] = at + v[near] * np.linalg.norm(c - a) / whole; at += np.linalg.norm(c - a) / whole
        return t, best, turn
    def full(P):
        t, off, turn = down(P); pleat = np.abs(np.sin(turn * 5.5 + 1.2 * np.sin(t * 9) + .5 * noise(P, .05, 70))); on = smooth(.17, .10, off) * smooth(-.02, .03, t); round_ = np.arctan2(P[:, 1] - neck[1], P[:, 2]); gather = ridged(np.c_[P[:, 2] * 1.0, P[:, 1] * .55, P[:, 0] * .18], .030, 71); return on * (.030 * smooth(.02, .14, t) * smooth(.58, .36, t) * (.55 + .75 * pleat) + .005 * pleat * smooth(.5, .62, t) + .020 * smooth(.86, .97, t) * (.4 + 1.1 * gather)) + .007 * (1 - on) * ridged(np.c_[np.arctan2(P[:, 0], P[:, 2]) * .12, P[:, 1] * .05], .021, 72) * smooth(top, top + .05, P[:, 1])
    P, F, W = gown(b, names, mid, top, .015, .41, .128, .075, 31, train=.22, high=.040, fit=.013, full=full)
    def stitched(P, N, c):
        t, off, turn = down(P); sleeve = smooth(.13, .10, off) * smooth(.0, .06, t); a = np.arctan2(P[:, 0], P[:, 2] + .01); C = lace(P, N, c) * [.64, .54, .39] * (1 + .35 * noise(P, .06, 73))[:, None]; pleat = np.abs(np.sin(turn * 11 + 2.4 * np.sin(t * 9) + noise(P, .05, 70))); C = C * (1 - sleeve * (.62 * smooth(.50, .10, pleat) + .10))[:, None]; u, v = a * .115 / .017, P[:, 1] / .017; net = smooth(.30, .42, np.abs((u + .5 * (np.floor(v) % 2)) % 1 - .5) + np.abs(v % 1 - .5) * .8); rose = smooth(.52, .40, np.hypot((u / 2.6 + .5 * (np.floor(v / 2.6) % 2)) % 1 - .5, (v / 2.6) % 1 - .5) * (1.25 + .25 * np.cos(5 * np.arctan2((v / 2.6) % 1 - .5, (u / 2.6) % 1 - .5)))); worked = np.clip(net * .55 + rose, 0, 1)
        up = smooth(yoke - .008, yoke + .004, P[:, 1] - .05 * np.cos(a * 2)) * (1 - sleeve); fore = sleeve * smooth(.56, .60, t); laced = np.clip(up + fore, 0, 1); C = C * (1 - laced)[:, None] + (np.array([.205, .172, .120]) + np.array([.085, .073, .052]) * worked[:, None]) * laced[:, None]
        tuck = smooth(.55, .95, np.sin(a * 62)) * smooth(top + .03, top + .05, P[:, 1]) * (1 - up) * (1 - sleeve); C *= (1 - .55 * tuck)[:, None]; seam = np.max([np.exp(-((P[:, 1] - yoke - .05 * np.cos(a * 2)) / .0045) ** 2) * (1 - sleeve), np.exp(-((t - .58) / .012) ** 2) * sleeve], 0); C *= (1 - .7 * seam)[:, None]
        sash = smooth(.034, .029, np.abs(P[:, 1] - top - .012 - .006 * np.sin(a * 3))) * (1 - sleeve) * (P[:, 1] > .5); C = C * (1 - sash)[:, None] + np.array([.040, .024, .030]) * (.7 + .5 * np.sin(P[:, 1] * 420 + 3 * np.sin(a * 4)))[:, None] * sash[:, None]
        button = smooth(.0062, .0048, np.hypot(P[:, 0], (P[:, 1] / .026 % 1 - .5) * .026)) * (P[:, 2] > 0) * smooth(top + .04, top + .05, P[:, 1]); return np.clip(C * (1 - button)[:, None] + np.array([.10, .085, .06]) * button[:, None], 0, 1)
    cloth = old_cloth((1, 1, 1), .3, hem=lambda P: np.where(P[:, 1] < .5, P[:, 1], 9), tear=.17, seed=32, mud=1.25, fold=.010, moth=.90, pattern=stitched)
    pale = dead_skin(b, (.86, .90, .84), .10, dark=.5, wet=.58, veins=.45)
    def dead(P, N, c, W, nm):
        # chalk, two black pits, and a mouth with nothing in it
        H, C, R, gone = pale(P, N, np.maximum(c, np.median(c, 0) * .8), W, nm); n1, n2 = noise(P, .011, 51), noise(P, .0036, 52); q = np.stack([P - x for x in b.eyes]); q[..., 1] *= np.where(q[..., 1] > 0, 1, .74); e = np.linalg.norm(q * [.80, 1, .55], axis=2).min(0); under = P[:, 1] - f[1]
        pit = smooth(.0335, .0205, e + .0048 * n1 + .0020 * n2); weep = smooth(.45, .95, noise(P * [1, .07, 1], .0045, 53)) * smooth(-.080, -.022, under) * smooth(.010, -.014, under) * smooth(.050, .030, np.min([np.abs(P[:, 0] - x[0]) for x in b.eyes], 0) * 1.6); pit = np.clip(pit + .75 * weep * (P[:, 2] > f[2] - .02), 0, 1)
        m = np.hypot((P[:, 0] - lip[0]) * .58, P[:, 1] - lip[1]); front = P[:, 2] > lip[2] - .045; rot = smooth(.0205, .0095, m + .0030 * n1 + .0012 * n2) * front; into = ((P - throat) * N).sum(1); hole = smooth(.002, -.004, into) * (np.linalg.norm((P - throat) * [1, .8, .8], axis=1) < .062) * (P[:, 1] < lip[1] + np.where(P[:, 2] > lip[2] - .026, .0125, .030)) * (P[:, 2] > lip[2] - .085)
        drawn = smooth(.86, .97, ridged(P * [1, .20, 1], .0085, 54)) * smooth(-.012, -.034, under) * smooth(-.115, -.085, under) * (P[:, 2] > f[2] - .05); C = C * (1 - .55 * drawn)[:, None]; H = H - .0010 * drawn
        for k, tone in ((pit, [.0030, .0026, .0028]), (rot, [.0110, .0060, .0060]), (hole, [.0008, .0006, .0006])): C = C * (1 - k)[:, None] + np.array(tone) * k[:, None]; R = R * (1 - k) + .92 * k
        return H, C, R, gone
    def gauze(P, N, c, W, nm): H, C, R, gone = old_cloth((1, 1, 1), .3, hem=lambda P: P[:, 1] - (crown[1] - 1.10), tear=.22, seed=41, mud=.9, fold=.003, moth=.76, pattern=lace)(P, N, c, W, nm); return H, C * .8, R, gone
    gullet = lip - [0, .034, .078]; TP, TF = skinned(lambda P: ball(P, gullet, (.030, .066, .020)), gullet - [.05, .09, .04], gullet + [.05, .09, .04], .010); TW = np.zeros((len(TP), n)); TW[:, names.index("head")] = smooth(-.03, .03, TP[:, 1] - gullet[1]); TW[:, names.index("jaw")] = 1 - TW[:, names.index("head")]   # nothing to be seen behind the mouth
    # over her shoulders a cape of two pleated lace frills, a ruff under the chin and a mourning ribbon: nobody shall take the front of her for anything but cloth
    near = Close(b, np.ones(13380)); brow = neck[1] + .020; round_neck = lambda P: np.arctan2(P[:, 0] * .5, P[:, 2] - neck[2]); frill = lambda P: np.abs(np.sin(round_neck(P) * 13 + .7 * np.sin(round_neck(P) * 5))); hem1 = lambda P: brow - .205 + .045 * np.cos(round_neck(P)) ** 2 * (P[:, 2] < neck[2]) - .014 * frill(P); hem2 = lambda P: brow - .105 - .012 * np.abs(np.cos(round_neck(P) * 13 + .7 * np.sin(round_neck(P) * 5)))
    def cape(P):
        d = near(P) - full(P); lift = smooth(brow, brow - .20, P[:, 1]); lower = d - .017 - .020 * lift - (.004 + .021 * lift) * frill(P); upper = d - .026 - .030 * lift - (.004 + .030 * lift) * np.abs(np.cos(round_neck(P) * 13 + .7 * np.sin(round_neck(P) * 5)))
        return np.maximum(np.minimum(np.maximum(lower, hem1(P) - P[:, 1]), np.maximum(upper, hem2(P) - P[:, 1])), np.maximum(P[:, 1] - brow - .012, np.abs(P[:, 0]) - .235))
    SP, SF = skinned(cape, [-.27, brow - .26, -.30], [.27, brow + .05, .30], .0080, .4); SW = follow(b, SP, SF, n)
    def frilled(P, N, c):
        a = round_neck(P); second = P[:, 1] > hem2(P) - .003; h = P[:, 1] - np.where(second, hem2(P), hem1(P)); fold = np.where(second, np.abs(np.cos(a * 13 + .7 * np.sin(a * 5))), frill(P)); eyelet = smooth(.0042, .0030, np.hypot((a * .16 / .0125 % 1 - .5) * .0125, h - .034)) + smooth(.0026, .0018, np.hypot((a * .16 / .0125 % 1) * .0125 - .0125 * (a * .16 / .0125 % 1 > .5), h - .044)); fine = .5 + .5 * np.sin(a * 190)
        C = np.array([.285, .238, .160]) * (.80 + .20 * fine)[:, None] * (1 - .8 * np.clip(eyelet, 0, 1))[:, None]; C = C * (.30 + .70 * smooth(.08, .75, fold))[:, None]; band = smooth(.0100, .0125, h) * smooth(.0225, .0200, h); return C * (1 - band)[:, None] + np.array([.022, .010, .016]) * band[:, None]
    CP, CF = skinned(lambda P: np.maximum(np.abs(near(P) - .024 - .010 * np.cos(round_neck(P) * 15)) - .0042, np.maximum(brow - .004 - P[:, 1], P[:, 1] - brow - .036 - .005 * np.cos(round_neck(P) * 15))), [-.15, brow - .02, -.17], [.15, brow + .06, .16], .0055, .4); CW = follow(b, CP, CF, n)
    def on_her(x, y): k = np.argsort(np.hypot(SP[:, 0] - x, SP[:, 1] - y) + 9 * (SP[:, 2] < neck[2]))[:8]; k2 = np.argsort(np.hypot(P[:, 0] - x, P[:, 1] - y) + 9 * (P[:, 2] < neck[2]))[:8]; return np.array([x, y, (SP[k, 2].max() if y > brow - .19 else P[k2, 2].max()) + .007])
    tails = [np.stack([on_her(q * (.004 + .042 * u + .008 * np.sin(u * 9)), brow - .010 - long * u) for u in np.linspace(0, 1, 9)]) for q, long in ((1, .30), (-1, .25))] + [np.stack([on_her(q * w, brow - .012 + h) + [0, 0, .010 + out] for w, h, out in ((.0, 0, 0), (.022, .012, .012), (.050, .014, .012), (.052, -.010, .008), (.024, -.012, .006), (.0, 0, 0))]) for q in (1, -1)]; XP, XF, _, _ = tubes(tails, [np.r_[.007, np.full(len(t_) - 2, .0125), .0125] if len(t_) == 9 else np.full(len(t_), .0095) for t_ in tails], 5, .16, 12); XW = follow(b, XP, XF, n)
    build("bride", b, [{"name": "cape", "tris": True, "P": SP, "Q": SF, "W": SW, "work": old_cloth((1, 1, 1), 1, seed=36, mud=-1, fold=.003, moth=.95, pattern=frilled), "count": 1900, "dense": 1.6}, {"name": "ruff", "tris": True, "P": CP, "Q": CF, "W": CW, "work": plain((.21, .175, .115), .9, .5, 5), "count": 520}, {"name": "ribbon", "tris": True, "P": XP, "Q": XF, "W": XW, "work": plain((.018, .008, .013), .42, .2, 6), "dense": .5, "snap": False}, {"name": "gullet", "tris": True, "P": TP, "Q": TF, "W": TW, "work": plain((.0008, .0006, .0006), .92), "count": 90, "dense": .2, "snap": False}, {"name": "gown", "tris": True, "P": P, "Q": F, "W": W, "work": cloth, "count": 3400}, {"name": "veil", "tris": True, "P": VP, "Q": VF, "W": VW, "work": gauze, "count": 760, "dense": .7}, head(b, dead, "young_caucasian_female", 3400, 3.2, fine=3), cap_of_hair(b, names, on), hair, {"name": "stems", "tris": True, "P": RP, "Q": RF, "W": RW, "work": plain((.05, .035, .02), .8), "dense": .5, "snap": False}, {"name": "flowers", "tris": True, "P": BP, "Q": BF, "W": BW, "work": dried, "count": 560, "dense": 1.2, "snap": False}] + eyeballs(b, n, (names.index("eye_l"), names.index("eye_r")), (.95, .98, .95), .0010, 0, white=.012) + limbs(b, np.array([], int), feet=True, skin="young_caucasian_female", hands=1000, tint=(.62, .66, .62)), out, extra=extra)


s_of = lambda P, c: c[1] - P[:, 1]


@figure
def granny(out):
    """The old woman with the lantern: she smiles, and her eyes are black from edge to edge."""
    b = Body({"macrodetails/caucasian-female-old": 1, "macrodetails/universal-female-old-minmuscle-minweight": 1.1, **LONG, "cheek/l-cheek-volume-decr": 1, "cheek/r-cheek-volume-decr": 1, "caucasian/mouth-corner-puller": .9, "caucasian/mouth-retraction": .5, "caucasian/eye-left-opened-up": .6, "caucasian/eye-right-opened-up": .6}, tall=.95, long_arms=1.08); nails_long(b, .009); grin(b, .009, .009, .008); J = b.J; f = b.face; top = J["spine_01"][1][1] + .02; mid = np.array([0, 0, -.01]); extra = {"eye_l": ["head", b.eyes[0]], "eye_r": ["head", b.eyes[1]], **hem_bones(mid, top, .02, .3)}; chains = {"hair_l": f + [.09, -.2, 0], "hair_r": f + [-.09, -.2, 0]}; more = [f"{k}{i}" for k in chains for i in (1, 2, 3)]; names = b.names + list(extra) + more; n = len(names)
    on = scalp(b, .062); grey = (.135, .13, .12); side = on[(np.abs(b.V[on, 0]) > .038) | (b.V[on, 2] < f[2] - .09)]; S = locks(b, side[spread(b.V[side], 58, 3)], .21, 4, over=.010, front=.0, wave=.022); hair, table = hair_layer(b, S, .0100, {k: np.array(v) for k, v in chains.items()}, names, 7, grey, .55); extra.update({k: table[k] for k in more}); c = J["head"][1] + [0, .165, -.075]
    BP, BF = skinned(lambda P: blend(ball(P, c, (.058, .05, .055)), cap(P, c + [0, -.03, .02], c + [0, -.06, .05], .05, .06), k=.03) + .004 * ridged(P * [1, .4, 1], .02, 3), c - .12, c + .12, .006); BW = np.zeros((len(BP), n)); BW[:, names.index("head")] = 1; strand = lambda P, N, c_, W, nm: (.0012 * noise(P * [1, .2, 1], .004, 5), np.clip(np.array(grey) * (.8 + .4 * noise(P * [1, .15, 1], .005, 8))[:, None], 0, 1), np.full(len(P), .6), None)
    # black stuff with a small pale print, an apron that was white once, and over it a shawl as thick as a rug: none of it lies close
    P, F, W = gown(b, names, mid, top, .015, .34, .155, .06, 51, high=.03, fit=.026); neck = J["neck_01"][1]; brow = neck[1] + .012
    def print_(P, N, c):
        a = np.arctan2(P[:, 0] - mid[0], P[:, 2] - mid[2]); rho = np.maximum(.12, np.hypot(P[:, 0] - mid[0], P[:, 2] - mid[2])); v = P[:, 1] / .046; u = a * rho / .046 + .5 * (np.floor(v) % 2); dot = smooth(.21, .12, np.hypot(u % 1 - .5, v % 1 - .5)); C = np.array([.019, .015, .020]) + np.array([.15, .12, .095]) * dot[:, None]
        wide = .10 + .10 * np.clip((top - P[:, 1]) / .5, 0, 1); out_ = np.abs(P[:, 0]) - wide; front = smooth(.006, -.004, out_) * (P[:, 2] > .02) * smooth(.235, .25, P[:, 1]) * smooth(top + .012, top, P[:, 1]); seam = front * smooth(-.024, -.016, out_) * .5; return C * (1 - front[:, None]) + np.array([.25, .215, .155]) * (front - seam)[:, None]
    wool = old_cloth((1, 1, 1), 1, hem=lambda P: np.where(P[:, 1] < .4, P[:, 1], 9), tear=.08, seed=52, mud=.5, fold=.009, moth=.97, pattern=print_)
    turn = lambda P: np.abs(np.arctan2(P[:, 0], P[:, 2] - neck[2])); edge = lambda P: J["spine_02"][1][1] - .035 - .115 * smooth(.9, .0, turn(P)) * smooth(.13, .02, np.abs(P[:, 0])) - .13 * smooth(1.9, 3.1, turn(P)); near = Close(b, np.ones(13380))
    def wrap(P): a = np.arctan2(P[:, 0], P[:, 2] - neck[2]); low = smooth(brow, J["spine_02"][1][1], P[:, 1]); pleat = ridged(np.c_[np.sin(a) * .5, P[:, 1] * .16, np.cos(a) * .5], .17, 61); return np.maximum(near(P) - (.026 + .036 * low) - (.004 + .016 * low) * pleat, np.maximum(np.maximum(edge(P) - P[:, 1], P[:, 1] - brow - .02), np.abs(P[:, 0]) - .315))
    SP, SF = skinned(wrap, [-.36, J["spine_01"][1][1] - .16, -.34], [.36, brow + .06, .34], .0095, .5); SW = follow(b, SP, SF, n)
    # crocheted, out of squares of whatever was left over: rings of them round the neck, every one with a border of black
    def squares(P):
        a = np.arctan2(P[:, 0], P[:, 2] - neck[2]); down = np.hypot(np.maximum(0, brow - P[:, 1]), np.maximum(0, np.hypot(P[:, 0], P[:, 2] - neck[2]) - .075)); size = .0635; i = np.floor(down / size); round_ = np.maximum(6, np.round(2 * np.pi * (.085 + .72 * (i + .5) * size) / size)); u = a / (2 * np.pi) * round_ + .5 * (i % 2); k = np.floor(u); x, y = u - k - .5, down / size - i - .5
        m = np.maximum(np.abs(x), np.abs(y)) + .014 * noise(P, .012, 63); pick = np.floor(np.modf(np.abs(np.sin(k * 12.9898 + i * 78.233) * 43758.5453))[0] * 4).astype(int); wool_ = np.array([[.185, .046, .022], [.205, .135, .040], [.035, .085, .085], [.105, .030, .055]]); black, cream = np.array([.020, .018, .022]), np.array([.225, .195, .135])
        C = wool_[pick]; ring = smooth(.13, .15, m)[:, None]; C = C * (1 - ring) + cream * ring; ring = smooth(.225, .245, m)[:, None]; C = C * (1 - ring) + wool_[(pick + 1) % 4] * ring; ring = smooth(.335, .355, m)[:, None]; C = C * (1 - ring) + black * ring
        turn_ = np.arctan2(y, x); stitch = .5 + .5 * np.sin(turn_ * 26 * np.clip(m * 2.6, .3, 1)); row = .5 + .5 * np.cos(m * 2 * np.pi / .108); hole = smooth(.72, .95, 1 - row) * smooth(.45, .8, stitch); return C * (.50 + .60 * stitch * row)[:, None] * (1 - .8 * hole)[:, None], row * (.45 + .55 * stitch) - 1.2 * hole
    def knit(P, N, c): return squares(P)[0] * (1 - .75 * smooth(.012, .004, np.abs(P[:, 0] - .055 - .35 * (brow - P[:, 1]))) * (P[:, 2] > 0))[:, None]
    felt = old_cloth((1, 1, 1), 1, seed=62, mud=-1, fold=.004, moth=.985, pattern=knit)
    def crochet(P, N, c, W, nm): H, C, R, g = felt(P, N, c, W, nm); return H + .0021 * squares(P)[1], C, np.full(len(P), .93), g
    rim = np.nonzero(np.abs(SP[:, 1] - edge(SP) - .006) < .007)[0]; rim = rim[spread(SP[rim], 46, 5)]; r = np.random.default_rng(9); away = norm((SP[rim] - [0, 0, neck[2]]) * [1, 0, 1]); hang = [np.stack([SP[q] + w * .004, SP[q] + w * .012 + [0, -.03, 0], SP[q] + w * .010 + [r.normal() * .008, -.062 - .02 * r.random(), 0]]) for q, w in zip(rim, away)]; TP, TF, who, _ = tubes(hang, [np.array([.0036, .0030, .0022])] * len(hang), 3, .8, 3); TW = SW[rim[who]]
    CP, CF = skinned(lambda P: np.maximum(np.abs(near(P) - .020) - .004, np.maximum(brow - .012 - P[:, 1], P[:, 1] - brow - .040 - .006 * np.cos(np.arctan2(P[:, 0], P[:, 2] - neck[2]) * 14))), [-.14, brow - .03, -.16], [.14, brow + .07, .14], .0055, .4); CW = follow(b, CP, CF, n); at = np.argmax(np.where(np.abs(SP[:, 0]) < .02, SP[:, 2], -9) - 3 * np.abs(SP[:, 1] - brow + .03)); GP, GF = skinned(lambda P: ball(P, SP[at], (.019, .015, .008)), SP[at] - .03, SP[at] + .03, .004); GW = np.tile(SW[at], (len(GP), 1))
    def eyes(l):
        w = l["work"]
        def black(P, N, c, W, nm): H, C, R, g = w(P, N, c, W, nm); return H, C * 0 + .004, R * .5, g
        return {**l, "work": black}
    build("granny", b, [{"name": "gown", "tris": True, "P": P, "Q": F, "W": W, "work": wool, "count": 2700}, {"name": "shawl", "tris": True, "P": SP, "Q": SF, "W": SW, "work": crochet, "count": 1300, "dense": 1.7}, {"name": "fringe", "tris": True, "P": TP, "Q": TF, "W": TW, "work": plain((.040, .034, .038), .9), "count": 9000}, {"name": "collar", "tris": True, "P": CP, "Q": CF, "W": CW, "work": plain((.24, .22, .17), .85, .4, 3), "count": 420}, {"name": "brooch", "tris": True, "P": GP, "Q": GF, "W": GW, "work": plain((.20, .12, .035), .28), "count": 60}, head(b, dead_skin(b, (.62, .585, .50), .45, dark=.7, wet=.45), "old_caucasian_female", 1700), cap_of_hair(b, names, on, .008, grey), {"name": "bun", "tris": True, "P": BP, "Q": BF, "W": BW, "work": strand, "count": 260}, hair] + [eyes(l) for l in eyeballs(b, n, (names.index("eye_l"), names.index("eye_r")))] + mouth_parts(b, 420) + limbs(b, np.array([], int), skin="old_caucasian_female", hands=1000, tint=(.7, .66, .56), dark=.5), out, extra=extra)


@figure
def scarecrow(out):
    """Sacking and straw, and through the holes in the sacking, eyes."""
    b = Body({**THIN, **LONG, "macrodetails/universal-male-old-minmuscle-minweight": .8, "neck/neck-scale-horiz-decr": .6}, tall=1.04, long_arms=1.12); nails_long(b, .02); J = b.J; f = b.face; suit, h1 = b.wear("clothes", "male_casualsuit05"); extra = {"eye_l": ["head", b.eyes[0]], "eye_r": ["head", b.eyes[1]]}; names = b.names + list(extra); n = len(names); c = J["head"][1] + [0, .055, .035]; neck = J["neck_01"][1] + [0, .035, .015]; eyes = [e + [0, 0, .02] for e in b.eyes]
    line = [np.array([x, f[1] - .058 - .036 * (1 - (x / .072) ** 2) + .003 * np.sin(x * 160) + .06 * x, f[2] + .03]) for x in np.linspace(-.072, .072, 13)]
    def sack(P):
        a = np.arctan2(P[:, 0] - neck[0], P[:, 2] - neck[2]); pleat = ridged(np.c_[np.cos(a), np.sin(a), P[:, 1] * .3], .24, 4); near = np.exp(-(np.abs(P[:, 1] - neck[1]) / .075) ** 2); d = blend(ball(P, c + [.006, .02, 0], (.112, .148, .130)), ball(P, c + [.02, .115, -.02], (.085, .055, .08)), cap(P, neck + [0, .05, 0], neck, .085, .047), k=.05); d = blend(d, cap(P, c + [.05, .13, -.01], c + [.118, .188, -.02], .030, .009), cap(P, c + [-.05, .12, -.02], c + [-.112, .150, -.035], .028, .008), k=.03); d = d - .010 * ridged(P * [1, .8, 1] + [0, 0, noise(P[:1], 1)[0]], .06, 14) ** 2 - .005 * ridged(P * [1, 1.6, 1], .028, 24); rho = np.hypot(P[:, 0] - neck[0], P[:, 2] - neck[2]); frill = np.maximum(rho - (.05 + .75 * np.clip(neck[1] - P[:, 1], 0, 1)), np.maximum(P[:, 1] - neck[1], neck[1] - .085 - P[:, 1])); d = np.minimum(d, frill) - .012 * near * pleat + .007 * noise(P, .055, 3) + .004 * noise(P * [1, .6, 1], .022, 6)
        return d
    P, F = skinned(sack, c - [.2, .26, .2], c + [.2, .24, .2], .0055); W = np.zeros((len(P), n)); t = smooth(neck[1] - .01, neck[1] + .04, P[:, 1]); low = smooth(f[1] - .065, f[1] - .10, P[:, 1]) * smooth(-.02, .06, P[:, 2]) * t; W[:, names.index("neck_01")] = 1 - t; W[:, names.index("head")] = t - low; W[:, names.index("jaw")] = low
    def burlap(P, N, col, W, nm):
        weave = np.sin(P[:, 1] * 1500 + .7 * noise(P, .02, 2)) * np.sin((np.arctan2(P[:, 0] - c[0], P[:, 2] - c[2]) * .12) * 1500 + noise(P, .02, 3)); C = np.array([.36, .265, .15]) * (1 + .22 * weave + .25 * fbm(P, .05, 5))[:, None]; spot = smooth(.05, .7, fbm(P, .06, 11) + .12 * smooth(f[1] - .06, f[1] - .16, P[:, 1])); C = C * (1 - .6 * spot[:, None]) + np.array([.030, .020, .012]) * .6 * spot[:, None]; m = slit(P * [1, 1, 0], [q * [1, 1, 0] for q in line], .0050) * (P[:, 2] > f[2] - .05); weep = np.max([np.exp(-((P[:, 0] - e[0] - .004 * np.sin(P[:, 1] * 60)) / .0065) ** 2) * smooth(e[1], e[1] - .02, P[:, 1]) * smooth(e[1] - .12, e[1] - .03, P[:, 1]) for e in eyes], 0) * (P[:, 2] > f[2] - .05); C *= (1 - .92 * m)[:, None] * (1 - .62 * weep)[:, None]; hole = np.min([np.hypot(P[:, 0] - e[0], P[:, 1] - e[1]) for e in eyes], 0) + 9 * (P[:, 2] < f[2] - .04); C *= (1 - .75 * smooth(.034, .016, hole))[:, None];
        return -.003 * m + .0004 * weave + .0006 * noise(P, .004, 8), np.clip(C, 0, 1), np.clip(.93 - .3 * weep, .2, 1), None
    r = np.random.default_rng(6); tree = cKDTree(P); PN = normals(P, F); front = np.nonzero(P[:, 2] > f[2] - .03)[0]; lie = cKDTree(P[front][:, :2]); KP, KF, balls = [], [], []
    for x, e in zip((1, -1), eyes):   # two ragged holes, each with something wet pressed up to it
        a = np.linspace(0, 2 * np.pi, 19)[:-1]; rim = np.stack([np.cos(a) * (.0225 + .005 * r.random(18)) * (1.12 if x > 0 else .95), np.sin(a) * (.0165 + .0045 * r.random(18)) + x * .35 * np.cos(a) * .0225], 1); q = np.concatenate([[[0, 0]], rim * .55, rim]) + e[:2]; d, k = lie.query(q, 4); w = 1 / (d + 1e-4); w /= w.sum(1, keepdims=True); k = front[k]; at = (P[k] * w[..., None]).sum(1) + norm((PN[k] * w[..., None]).sum(1)) * .0011; o = sum(len(v) for v in KP); i = np.arange(18); j = (i + 1) % 18; KP.append(at); KF.append(np.concatenate([np.c_[0 * i, 1 + i, 1 + j], np.c_[1 + i, 19 + i, 19 + j], np.c_[1 + i, 19 + j, 1 + j]]) + o); balls.append(at[0] - [0, 0, .0113])
    KP, KF = np.concatenate(KP), np.concatenate(KF); KW = np.zeros((len(KP), n)); KW[:, names.index("head")] = 1; move = [q - e for q, e in zip(balls, b.eyes)]; extra["eye_l"][1], extra["eye_r"][1] = balls
    r = np.random.default_rng(4); stitch = []
    for x in np.linspace(-.066, .066, 10):
        q = np.array([x + r.normal() * .003, np.interp(x, [p[0] for p in line], [p[1] for p in line]), f[2] + .05]); ks = [int(np.argmin(np.hypot(P[:, 0] - q[0] - dx, P[:, 1] - q[1] - dy) + 9 * (P[:, 2] < f[2] - .03) + (PN[:, 2] < 0))) for dx, dy in ((r.normal() * .004, .017), (0, .006), (0, -.006), (r.normal() * .004, -.017))]; stitch.append(np.array([P[k] + PN[k] * o for k, o in zip(ks, (-.001, .0056, .0056, -.001))]))
    TP, TF, _, _ = tubes(stitch, [np.full(4, .0030)] * len(stitch), 3, 1); TW = np.zeros((len(TP), n)); TW[:, names.index("head")] = .5; TW[:, names.index("jaw")] = .5; straws, bones = [], []
    def tuft(at, ax, ring, count, long, bone, droop=.3):
        ax = norm(np.asarray(ax, float)); u = norm(np.cross(ax, [.3, .2, 1])); v = np.cross(ax, u)
        for _ in range(count): a = r.random() * 2 * np.pi; o = np.cos(a) * u + np.sin(a) * v; p = np.asarray(at) + o * ring * (.6 + .5 * r.random()); d = norm(ax + o * (.15 + .55 * r.random()) + r.normal(size=3) * .12); L = long * (.55 + .8 * r.random()); straws.append(np.array([p - d * .03, p + d * L * .5, p + d * L + [0, -droop * L * r.random(), 0]])); bones.append(bone)
    for s in "lr": h, e = J[f"hand_{s}"][1], J[f"lowerarm_{s}"][1]; tuft(h - norm(h - e) * .035, h - e, .034, 34, .13, f"lowerarm_{s}"); a, k = J[f"foot_{s}"][1], J[f"calf_{s}"][1]; tuft(a + [0, .12, 0], a - k, .055, 26, .16, f"calf_{s}")
    tuft(neck + [0, -.03, .02], [0, -1, .5], .07, 46, .13, "spine_03", .5); tuft(J["spine_02"][1] + [.03, 0, .13], [0, -.4, 1], .03, 16, .10, "spine_02")
    HP, HF, who, _ = tubes(straws, [np.array([.0021, .0021, .0012])] * len(straws), 3, .8, 5); HW = np.zeros((len(HP), n)); HW[np.arange(len(HP)), [names.index(bones[w]) for w in who]] = 1
    tweed = lambda P, N, c: np.where((P[:, 1] > J["pelvis"][1][1] - .06) & (np.abs(((P[:, 1] * 9) % 1) - .5) < .07) | (P[:, 1] > J["pelvis"][1][1] - .06) & (np.abs((((P[:, 0] + .4 * P[:, 2]) * 9) % 1) - .5) < .07), 1.0, .62)[:, None] * np.where((P[:, 1] > J["pelvis"][1][1] - .06)[:, None], [.115, .085, .05], [.045, .042, .038]) * (.55 + 1.2 * (c @ LUMA) / max(1e-4, (c @ LUMA).mean()) * .4)[:, None]
    suit.update(work=old_cloth((1, 1, 1), 1, hem=lambda P: np.where(P[:, 1] < .4, P[:, 1] - .12, 9), tear=.12, seed=71, mud=.8, fold=.006, moth=.80, pattern=tweed), fine=2, count=3000)
    b.eyes = balls; watching = [{**l, "P": l["P"] + m} for l, m in zip(eyeballs(b, n, (n - 2, n - 1), (.30, .27, .16), .0016, .5, white=.30), move)]
    dry = lambda P, N, c, W, nm: (np.zeros(len(P)), np.clip(np.array([.42, .31, .13]) * (.55 + .5 * (noise(P, .035, 3) * .5 + .5))[:, None], 0, 1), np.full(len(P), .75), None)
    build("scarecrow", b, [suit, {"name": "sack", "tris": True, "P": P, "Q": F, "W": W, "work": burlap, "count": 2300, "dense": 2.3}, {"name": "stitches", "tris": True, "P": TP, "Q": TF, "W": TW, "work": plain((.02, .014, .01), .8), "dense": .6, "snap": False}, {"name": "straw", "tris": True, "P": HP, "Q": HF, "W": HW, "work": dry, "dense": .35, "snap": False}] + watching + [{"name": "dark", "tris": True, "P": KP, "Q": KF, "W": KW, "work": plain((.004, .003, .003), .9), "dense": .3, "snap": False}] + limbs(b, h1, hands=1000, tint=(.30, .25, .18), dark=.9), out, extra=extra)


class Beast:
    """The least a figure needs to be built: bones, and eyes if it has any that turn."""
    def __init__(self, J): self.J = J; self.names = list(J); self.eyes = []


@figure
def spider(out):
    """A metre across at size 1; the ride wears it from a hand's breadth to the size of a calf."""
    body, belly = np.array([0, .115, .035]), np.array([0, .150, -.178]); J = {"body": [None, body, None], "belly": ["body", np.array([0, .12, -.035]), None], "fang_l": ["body", np.array([.016, .105, .095]), None], "fang_r": ["body", np.array([-.016, .105, .095]), None]}; r = np.random.default_rng(3); legs = {}
    for k, (a, reach) in enumerate(((.42, 1.20), (1.02, 1.06), (1.62, .98), (2.24, 1.20))):
        for s, x in (("l", 1), ("r", -1)): d = np.array([np.sin(a) * x, 0, np.cos(a)]); hip = body + [0, -.012, -.01] + d * [.047, 0, .058]; pts = [hip, hip + d * .19 * reach + [0, .125, 0], hip + d * .345 * reach + [0, -.005, 0], hip + d * .455 * reach + [0, -.103, 0]]; legs[f"{s}{k + 1}"] = pts; [J.__setitem__(f"{s}{k + 1}{c}", ["body" if i == 0 else f"{s}{k + 1}{'abc'[i - 1]}", pts[i], pts[i + 1]]) for i, c in enumerate("abc")]
    for s, x in (("l", 1), ("r", -1)): q = body + [.024 * x, -.012, .055]; J[f"palp_{s}"] = ["body", q, q + [.012 * x, .0, .09]]
    b = Beast(J); names = b.names; n = len(names); W0 = lambda P, k: np.eye(n)[np.full(len(P), names.index(k))]
    def trunk(P):
        d = blend(ball(P, body, (.050, .030, .062)), ball(P, body + [0, .012, .030], (.035, .026, .036)), k=.02); q = P - belly; sag = np.c_[q[:, 0], q[:, 1] + .10 * np.clip(-q[:, 2], 0, 1) ** 2 * 3, q[:, 2]] / np.where(q[:, 2:3] > 0, [.122, .114, .118], [.122, .114, .152]); egg = (np.linalg.norm(sag, axis=1) - 1) * .114 - .0035 * noise(P, .035, 4) - .0012 * ridged(P * [1, 1, .35], .02, 6)
        tip = belly + [0, -.052, -.142]; spin = np.minimum.reduce([cap(P, tip + [x, 0, .02], tip + [x * 1.6, -.012 - y, -.010], .0125, .0045) for x, y in ((.009, 0), (-.009, 0), (.006, .013), (-.006, .013))]); return blend(d, blend(egg, spin, k=.012), cap(P, body, belly + [0, -.02, .08], .013, .018), k=.012) - .0014 * noise(P, .012, 7)
    P, F = skinned(trunk, [-.14, .0, -.36], [.14, .28, .13], .0058); t = smooth(-.02, -.05, P[:, 2]); W = W0(P, "body") * (1 - t)[:, None] + W0(P, "belly") * t[:, None]; paths, rad, whose = [], [], []
    for k, p in legs.items():
        on = lambda i, t: p[i] + (p[i + 1] - p[i]) * t; q = np.array([p[0], on(0, .45) + [0, .012, 0], on(0, .8) + [0, .005, 0], on(0, .92), on(0, .97), p[1], on(1, .04), on(1, .11), on(1, .5) + [0, .008, 0], on(1, .86), on(1, .95), p[2], on(2, .08), on(2, .5), on(2, .86), p[3]]); paths.append(q); rad.append(np.array([.0110, .0128, .0108, .0088, .0104, .0136, .0098, .0078, .0088, .0068, .0060, .0084, .0054, .0044, .0032, .0008])); whose.append((k, [0, 0, 0, .04, .22, .5, .78, .97, 1, 1, 1.18, 1.5, 1.85, 2, 2, 2]))
    LP, LF, who, along = tubes(paths, rad, 9, 1); LW = np.zeros((len(LP), n)); at = np.round(along * 15).astype(int)
    for i, (w, j) in enumerate(zip(who, at)): k, tab = whose[w]; a = tab[j]; lo = int(a); LW[i, names.index(k + "abc"[lo])] += 1 - (a - lo); LW[i, names.index(k + "abc"[min(2, lo + 1)])] += a - lo
    pp, pr, pb = [], [], []
    for s, x in (("l", 1), ("r", -1)): q = body + [.024 * x, -.012, .055]; pp.append(np.array([q, q + [.012 * x, .028, .035], q + [.016 * x, .004, .078], q + [.009 * x, -.028, .091], q + [.008 * x, -.034, .092]])); pr.append(np.array([.008, .0085, .0078, .0062, .0008])); pb.append(f"palp_{s}"); q = J[f"fang_{s}"][1]; pp.append(np.array([q + [0, .008, -.02], q + [.002 * x, .004, .010], q + [.001 * x, -.022, .018]])); pr.append(np.array([.013, .0135, .009])); pb.append(f"fang_{s}"); pp.append(np.array([q + [.001 * x, -.018, .018], q + [-.002 * x, -.040, .016], q + [-.007 * x, -.055, .004]])); pr.append(np.array([.0042, .0032, .0006])); pb.append(f"fang_{s}")
    MP, MF, mw, _ = tubes(pp, pr, 6, 1); MW = np.eye(n)[[names.index(pb[i]) for i in mw]]; EP, EF, EW = [], [], []
    for x, y, z, q in ((.0095, .024, .062, .0072), (-.0095, .024, .062, .0072), (.021, .020, .056, .0045), (-.021, .020, .056, .0045), (.013, .036, .050, .0042), (-.013, .036, .050, .0042), (.026, .030, .038, .0036), (-.026, .030, .038, .0036)): v, f = skinned(lambda P: ball(P, body + [x, y, z], (q, q, q)), body + [x, y, z] - np.array(q * 1.6), body + [x, y, z] + np.array(q * 1.6), q * .55); EF.append(f + sum(len(a) for a in EP)); EP.append(v)
    EP, EF = np.concatenate(EP), np.concatenate(EF); hairs, hw = [], []; pool = np.concatenate([LP + 0, P, MP]); pn = np.concatenate([normals(LP, LF), normals(P, F), normals(MP, MF)]); pw = np.concatenate([LW, W, MW]); pick = np.r_[r.integers(0, len(LP), 1500), r.integers(len(LP), len(LP) + len(P), 1300), r.integers(len(LP) + len(P), len(pool), 130), len(LP) + r.choice(np.nonzero(P[:, 2] < -.07)[0], 1500)]
    for k, i in enumerate(pick): fur = k >= len(pick) - 1500; q, d = pool[i], norm(pn[i] * (.6 if fur else 1) + r.normal(size=3) * (.30 if fur else .55) + [0, -.1, -.65 if fur else -.25]); L = (.012 if fur else .007) + .013 * r.random() ** 2; u = norm(np.cross(d, r.normal(size=3))) * (.0009 if fur else .00065); hairs.append(np.array([q - u - d * .002, q + u - d * .002, q + d * L])); hw.append(np.repeat(pw[i][None], 3, 0))
    HP = np.concatenate(hairs); HF = np.arange(len(HP)).reshape(-1, 3)
    segs = [(p[i], p[i + 1]) for p in legs.values() for i in range(3)]
    def pelt(P, N, c, W, nm):
        # the legs: grey, ringed dark at every joint and pale between
        best, t = np.full(len(P), 9.), np.zeros(len(P))
        for a, b_ in segs: u = np.clip(((P - a) @ (b_ - a)) / ((b_ - a) @ (b_ - a)), 0, 1); d = np.linalg.norm(P - a - u[:, None] * (b_ - a), axis=1); near = d < best; best[near] = d[near]; t[near] = u[near]
        g = noise(P * [1, 1, .4], .0035, 5); m = fbm(P, .03, 3); leg = smooth(.034, .020, best) * (P[:, 2] > -.32); ring = smooth(.16, .24, t) * smooth(.44, .36, t) + smooth(.60, .67, t) * smooth(.86, .79, t); dark = smooth(.12, .03, t) + smooth(.91, .97, t); L = np.array([.034, .028, .024]) * (1 + .35 * m + .4 * g)[:, None]; L = L * (1 - ring)[:, None] + np.array([.250, .218, .170]) * (1 + .3 * g)[:, None] * ring[:, None]; L = L * (1 - .8 * np.clip(dark, 0, 1))[:, None]
        # the belly: brown velvet, darker above, and along the underside a pale mark with broken edges
        q = P - belly; back = smooth(-.03, -.06, P[:, 2]); long = np.clip((.105 - q[:, 2]) / .235, 0, 1); velvet = np.array([.088, .046, .020]) * (1 + .45 * m + .55 * noise(P * [1, 1, .22], .0045, 15))[:, None] * (1 - .45 * smooth(.0, .08, q[:, 1]))[:, None]
        saw = np.abs(((long * 4.3 + .35) % 1) * 2 - 1); edge = .010 + .022 * saw * smooth(0, .12, long) + .010 * smooth(.42, .5, long) * smooth(.62, .5, long) + .006 * noise(P, .012, 31) + .003 * noise(P, .005, 32); mark = smooth(edge + .003, edge - .003, np.abs(q[:, 0] + .006 * np.sin(long * 17))) * smooth(.012, -.012, q[:, 1]) * smooth(.03, .09, long) * smooth(.93, .86, long); B = velvet * (1 - mark)[:, None] + np.array([.46, .385, .235]) * (1 + .25 * noise(P * [1, 1, .3], .005, 33))[:, None] * mark[:, None]
        front = np.array([.056, .044, .034]) * (1 + .5 * m + .5 * g)[:, None]; C = front * (1 - back)[:, None] + B * back[:, None]; C = C * (1 - leg)[:, None] + L * leg[:, None]; return .0010 * g + .0012 * noise(P, .008, 8), np.clip(C, 0, 1), np.clip(.62 + .15 * g - .1 * leg, .25, 1), None
    build("spider", b, [{"name": "trunk", "tris": True, "P": P, "Q": F, "W": W, "work": pelt, "count": 1500, "dense": 1.5}, {"name": "legs", "tris": True, "P": LP, "Q": LF, "W": LW, "work": pelt, "snap": False}, {"name": "mouth", "tris": True, "P": MP, "Q": MF, "W": MW, "work": lambda P, N, c, W, nm: (.0004 * noise(P, .004, 3), np.array([.034, .013, .009]) * (1 + .4 * noise(P, .01, 5))[:, None], np.full(len(P), .24), None), "dense": 1.4, "snap": False}, {"name": "eyes", "tris": True, "P": EP, "Q": EF, "W": W0(EP, "body"), "work": plain((.40, .44, .30), .07), "dense": 1.5, "snap": False}, {"name": "hairs", "tris": True, "P": HP, "Q": HF, "W": np.concatenate(hw), "work": plain((.085, .062, .040), .6), "dense": .3, "snap": False}], out, size=512)


@figure
def doll(out):
    """The clown out of the attic: a cracked china face, a ruff, glass eyes that are sometimes shut."""
    at = lambda *p: np.array(p, float); J = {"pelvis": [None, at(0, .30, 0), at(0, .36, 0)], "spine_01": ["pelvis", at(0, .36, 0), at(0, .45, 0)], "neck_01": ["spine_01", at(0, .478, 0), at(0, .50, 0)], "head": ["neck_01", at(0, .50, 0), at(0, .66, 0)], "jaw": ["head", at(0, .535, .012), at(0, .515, .06)], "eye_l": ["head", at(.0245, .575, .0475), None], "eye_r": ["head", at(-.0245, .575, .0475), None], "lids": ["head", at(0, .575, .0475), None]}
    for s, x in (("l", 1), ("r", -1)): J.update({f"upperarm_{s}": ["spine_01", at(.052 * x, .452, 0), at(.125 * x, .395, 0)], f"lowerarm_{s}": [f"upperarm_{s}", at(.125 * x, .395, 0), at(.185 * x, .335, .012)], f"hand_{s}": [f"lowerarm_{s}", at(.185 * x, .335, .012), at(.212 * x, .300, .020)], f"thigh_{s}": ["pelvis", at(.032 * x, .30, 0), at(.046 * x, .165, .004)], f"calf_{s}": [f"thigh_{s}", at(.046 * x, .165, .004), at(.050 * x, .045, 0)], f"foot_{s}": [f"calf_{s}", at(.050 * x, .045, 0), at(.054 * x, .018, .062)]})
    b = Beast(J); names = b.names; n = len(names); r = np.random.default_rng(2); hc = at(0, .580, .002)
    def bound(P, F, only, times=6):
        D = np.stack([cap(P, J[k][1], J[k][2] if J[k][2] is not None else J[k][1] + 1e-3, 0, 0) for k in only], 1); w = 1 / (D + .008) ** 4; W = np.zeros((len(P), n)); W[:, [names.index(k) for k in only]] = w / w.sum(1, keepdims=True); return soften(F, len(P), W, times)
    limbs_ = [f"{k}_{s}" for k in ("upperarm", "lowerarm", "thigh", "calf") for s in "lr"]
    def suit(P):
        d = [ball(P, at(0, .40, .004), (.066, .078, .056)), ball(P, at(0, .315, -.002), (.066, .056, .056))]
        for s in "lr": u, l, h = [J[f"{k}_{s}"][1] for k in ("upperarm", "lowerarm", "hand")]; d += [cap(P, u, l, .027, .029), cap(P, l, l + (h - l) * .84, .030, .034)]; t, c, f = [J[f"{k}_{s}"][1] for k in ("thigh", "calf", "foot")]; d += [cap(P, t, c, .036, .034), cap(P, c, c + (f - c) * .88, .034, .040)]
        return blend(*d, k=.016) - .0045 * ridged(P * [1, .6, 1], .034, 3) ** 2 + .003 * noise(P, .03, 5)
    P, F = skinned(suit, at(-.25, .0, -.09), at(.25, .5, .1), .0052); W = bound(P, F, ["pelvis", "spine_01", *limbs_])
    def motley(P, N, c, W, nm):
        half = P[:, 0] + .004 * noise(P, .03, 4) > 0; stripe = np.sin((P[:, 0] * .8 + P[:, 2] * .6) * 330) > 0; dots = smooth(.0072, .0060, np.min([np.linalg.norm(P - at(*q), axis=1) for q in ((0, .435, .062), (0, .392, .062), (0, .350, .058))], 0)); C = np.where(half[:, None], np.where(stripe[:, None], [.34, .31, .24], [.085, .10, .14]), np.where(((P[:, 1] * 24 + np.arctan2(P[:, 0], P[:, 2]) * 2.2) % 1 > .5)[:, None], [.20, .045, .035], [.30, .27, .20])); C = C * (1 - dots[:, None]) + np.array([.12, .03, .03]) * dots[:, None]; stain = smooth(-.05, .7, fbm(P, .06, 9)); C = C * (1 - .6 * stain[:, None]) + np.array([.05, .035, .02]) * .5 * stain[:, None]; weave = noise(P * [1, 1, 1], .0016, 7); return .0002 * weave - .001 * dots, np.clip(C * (1 + .15 * weave)[:, None], 0, 1), np.full(len(P), .88), fbm(P, .03, 13) > .72
    A = np.linspace(0, 2 * np.pi, 97)[:-1]; RP, RF = [], []
    for k, (rad, y, amp) in enumerate(((.088, .492, .017), (.070, .503, .014))):   # the ruff: two rings of box pleats
        rings = [(.026, 0.), (.5 * (.026 + rad), .55), (rad, 1.)]; o = sum(len(p) for p in RP); RP.append(np.concatenate([np.stack([np.sin(A) * q, y + amp * t * np.sin(A * 13 + k) - .012 * t * t + .003 * t * np.sin(A * 3), np.cos(A) * q], 1) for q, t in rings])); m = len(A); i = np.arange(m); j = (i + 1) % m
        for t in range(2): RF.append(np.concatenate([np.c_[i, j, j + m], np.c_[i, j + m, i + m]]) + t * m + o)
    RP, RF = np.concatenate(RP), np.concatenate(RF); RW = np.zeros((len(RP), n)); RW[:, names.index("neck_01")] = 1; frill = lambda P, N, c, W, nm: (.0002 * noise(P, .002, 3), np.clip(np.array([.36, .33, .26]) * (.75 + .3 * noise(P, .02, 5) - .5 * smooth(.075, .088, np.hypot(P[:, 0], P[:, 2])))[:, None], 0, 1), np.full(len(P), .85), noise(P, .011, 8) > .74 + 9 * (np.hypot(P[:, 0], P[:, 2]) < .06))
    chin = lambda P: smooth(.546, .541, P[:, 1]) * smooth(-.005, .012, P[:, 2]); jawcut = lambda P: np.minimum(np.abs(np.abs(P[:, 0]) - .0225 + .03 * (P[:, 1] - .54)), 9) + 9 * ((P[:, 1] > .5445) | (P[:, 2] < .02))
    def china(P):
        q = P - hc; d = blend(ball(P, hc, (.058, .066, .060)), ball(P, hc + at(0, -.034, .012), (.040, .036, .042)), k=.022); d = blend(d, ball(P, hc + at(0, -.010, .0605), (.0085, .0085, .0095)), k=.005)
        for x in (1, -1): d = blend(d, ball(P, hc + at(.030 * x, -.020, .036), (.017, .014, .014)), k=.012); d = blend(d, ball(P, hc + at(.060 * x, -.006, -.004), (.008, .015, .010)), k=.005); d = -blend(-d, np.linalg.norm((P - at(.0245 * x, .575, .0565)) * [1, 1.25, 1], axis=1) - .0135, k=.004)
        return blend(d, cap(P, at(0, .475, 0), at(0, .53, 0), .021, .021), k=.008)
    CP, CF = skinned(china, at(-.075, .478, -.07), at(.075, .66, .085), .0030); cj = chin(CP) * (np.abs(CP[:, 0]) < .023); CW = np.zeros((len(CP), n)); CW[:, names.index("jaw")] = cj; CW[:, names.index("head")] = 1 - cj
    def glaze(P, N, c, W, nm):
        q = P - hc; ax = np.abs(q[:, 0]); front = P[:, 2] > .01; cr = np.abs(noise(P + .012 * noise(P, .03, 3)[:, None], .042, 11)); crack = np.exp(-(cr / .012) ** 2) * smooth(-.1, .5, fbm(P, .06, 5)); fine = np.exp(-(np.abs(noise(P, .012, 15)) / .035) ** 2) * .35; C = np.array([.62, .59, .52]) * (1 + .06 * fbm(P, .02, 6))[:, None]
        e = np.min([np.linalg.norm((P - at(x * .0245, .575, .052)) * [1, .85, .6], axis=1) for x in (1, -1)], 0); soot = np.exp(-(e / .0165) ** 2); C *= (1 - .9 * soot)[:, None]; tear = np.exp(-((ax - .0245) / .0034) ** 2) * smooth(.568, .560, P[:, 1]) * smooth(.527, .540, P[:, 1]) * front; C = C * (1 - .8 * tear[:, None]) + np.array([.02, .02, .05]) * .8 * tear[:, None]; blush = np.exp(-(np.hypot((ax - .034) / .013, (q[:, 1] + .021) / .012)) ** 2) * front; C = C * (1 - .55 * blush[:, None]) + np.array([.34, .05, .045]) * .55 * blush[:, None]; nose = smooth(.0125, .0105, np.linalg.norm(P - hc - at(0, -.010, .0605), axis=1)); C = C * (1 - .85 * nose[:, None]) + np.array([.26, .015, .015]) * .85 * nose[:, None]
        my = -.0375 + .020 * (ax / .036) ** 2; lip = np.exp(-((q[:, 1] - my) / (.0036 * np.clip(1.15 - ax / .040, .2, 1))) ** 2) * (ax < .039) * front; C = C * (1 - .9 * lip[:, None]) + np.array([.20, .008, .010]) * .9 * lip[:, None]; line = np.exp(-((q[:, 1] - my) / .0008) ** 2) * (ax < .037) * front; C *= (1 - .9 * line)[:, None]; seam = np.exp(-(jawcut(P) / .0009) ** 2); C *= (1 - .9 * seam)[:, None]; brow = np.exp(-((q[:, 1] - .030 - .010 * np.cos((ax - .024) * 70)) / .0022) ** 2) * (np.abs(ax - .024) < .015) * front; C *= (1 - .85 * brow)[:, None]
        hole = smooth(.0125, .0105, np.linalg.norm((P - at(-.030, .618, .036)) * [1, .8, 1], axis=1) + .003 * noise(P, .006, 4)); C *= (1 - .97 * hole)[:, None]; C *= (1 - .85 * crack - fine)[:, None]; grime = smooth(.1, .8, fbm(P, .03, 21) + .3 * (P[:, 1] < .52)); C = C * (1 - .45 * grime[:, None]) + np.array([.05, .035, .02]) * .45 * grime[:, None]; return -.0010 * crack - .0010 * seam - .0016 * hole - .0006 * line, np.clip(C, 0, 1), np.clip(.16 + .5 * grime + .4 * crack + .5 * hole, .1, .9), None
    EL = []
    for s, x in (("l", 1), ("r", -1)):
        c = J[f"eye_{s}"][1]; q = .0112; v, f = skinned(lambda P: ball(P, c, (q, q, q)), c - q * 1.3, c + q * 1.3, .0022); w = np.zeros((len(v), n)); w[:, names.index(f"eye_{s}")] = 1
        def glass(P, N, k, W, nm, c=c): d = P - c; e = np.where(d[:, 2] > 0, np.hypot(d[:, 0], d[:, 1]), 1); i = smooth(.0058, .0052, e); p = smooth(.0026, .0022, e); C = np.array([.50, .48, .42]) * np.ones((len(P), 1)); C = C * (1 - i[:, None]) + np.array([.10, .24, .36]) * (.6 + .5 * noise(np.c_[np.arctan2(d[:, 1], d[:, 0]) * 4, e * 200, e * 0], .3, 3))[:, None] * i[:, None]; return 0 * e, C * (1 - .97 * p[:, None]), np.full(len(P), .07), None
        EL.append({"name": f"eye{s}", "tris": True, "P": v, "Q": f, "W": w, "work": glass, "count": 200, "dense": 2.6, "snap": False}); lv, lf = skinned(lambda P: np.maximum(np.maximum(ball(P, c, (q * 1.10,) * 3), -ball(P, c, (q * 1.0,) * 3)), c[1] - .0006 - P[:, 1]), c - q * 1.4, c + q * 1.4, .0014); lw = np.zeros((len(lv), n)); lw[:, names.index("lids")] = 1; EL.append({"name": f"lid{s}", "tris": True, "P": lv, "Q": lf, "W": lw, "work": plain((.40, .37, .32), .2, .2, 3), "count": 160, "dense": 1.4, "snap": False})
    felt = lambda P, N, c, W, nm: (.0004 * noise(P, .004, 3), np.clip(np.array([.022, .020, .024]) * (1 + .5 * fbm(P, .02, 4))[:, None] + np.array([.16, .03, .025]) * smooth(.006, .004, np.abs(P[:, 1] - .652 - .16 * P[:, 0]))[:, None], 0, 1), np.full(len(P), .9), None); tilt = lambda P: np.c_[P[:, 0] * .96 + (P[:, 1] - .64) * .28, P[:, 1] - P[:, 0] * .28, P[:, 2]] - at(.012, .640, -.004)
    def hat(P): q = tilt(P); rho = np.hypot(q[:, 0], q[:, 2] / 1.05); brim = np.maximum(rho - .068, np.abs(q[:, 1] - .012 * (rho / .068) ** 2) - .0032); crown = np.maximum(rho - (.040 - .004 * np.cos(q[:, 1] * 60)), np.maximum(-q[:, 1], q[:, 1] - .058)); return blend(brim, crown, k=.006) + .002 * noise(P, .02, 5)
    HP, HF = skinned(hat, at(-.1, .60, -.085), at(.1, .75, .085), .0040); HW = np.zeros((len(HP), n)); HW[:, names.index("head")] = 1; tufts = []
    for x in (1, -1):
        for _ in range(26): q = hc + at(x * (.050 + .006 * r.random()), .012 * r.normal() + .006, -.012 + .014 * r.normal()); d = norm(at(x * 1.2, .35 * r.normal(), .6 * r.normal())); L = .024 + .022 * r.random(); tufts.append(np.array([q, q + d * L * .5 + at(0, .004, 0), q + d * L + at(0, -.006, .004 * r.normal())]))
    TP, TF, _, _ = tubes(tufts, [np.array([.0034, .0030, .0006])] * len(tufts), 3, .6, 4); TW = np.zeros((len(TP), n)); TW[:, names.index("head")] = 1
    def ends(P):
        d = []
        for s, x in (("l", 1), ("r", -1)): h, e = J[f"hand_{s}"][1], J[f"hand_{s}"][2]; a = norm(e - h); d.append(cap(P, h - a * .02, h + a * .018, .0095, .0125, (1, 1, 1.5))); d += [cap(P, h + a * .016 + at(0, 0, z), h + a * L + at(.002 * x, -.006, z * 1.7), .0044, .0036) for z, L in ((-.0105, .038), (-.0035, .043), (.0035, .042), (.0105, .036))] + [cap(P, h + a * .004 + at(0, 0, .010), h + a * .020 + at(0, -.002, .025), .0048, .0036)]
        return np.minimum.reduce(d)
    GP, GF = skinned(ends, at(-.24, .27, -.03), at(.24, .37, .06), .0026); GW = np.zeros((len(GP), n)); GW[GP[:, 0] > 0, names.index("hand_l")] = 1; GW[GP[:, 0] <= 0, names.index("hand_r")] = 1
    def boot(P): return np.minimum.reduce([blend(cap(P, J[f"foot_{s}"][1] + at(0, .006, 0), J[f"foot_{s}"][1] + at(0, -.018, .0), .021, .023), ball(P, at(x * .053, .023, .040), (.026, .020, .036)), ball(P, at(x * .055, .026, .066), (.022, .021, .022)), k=.012) for s, x in (("l", 1), ("r", -1))])
    BP, BF = skinned(boot, at(-.09, -.002, -.035), at(.09, .08, .1), .0045); BW = np.zeros((len(BP), n)); BW[BP[:, 0] > 0, names.index("foot_l")] = 1; BW[BP[:, 0] <= 0, names.index("foot_r")] = 1
    ware = lambda P, N, c, W, nm: (-.0006 * np.exp(-(np.abs(noise(P, .02, 11)) / .03) ** 2), np.clip(np.array([.58, .54, .47]) * (1 - .7 * np.exp(-(np.abs(noise(P, .02, 11)) / .03) ** 2) - .3 * smooth(0, .7, fbm(P, .02, 5)))[:, None], 0, 1), np.full(len(P), .24), None); shoe = lambda P, N, c, W, nm: (.0003 * noise(P, .004, 2), np.clip(np.array([.13, .03, .022]) * (1 + .4 * fbm(P, .02, 4) - .8 * (P[:, 1] < .010))[:, None], 0, 1), np.full(len(P), .42), None)
    b.eyes = [J["eye_l"][1], J["eye_r"][1]]; layer = lambda name, P, F, W, work, **k: {"name": name, "tris": True, "P": P, "Q": F, "W": W, "work": work, **k}
    build("doll", b, [layer("suit", P, F, W, motley, count=2200), layer("ruff", RP, RF, RW, frill, snap=False), layer("china", CP, CF, CW, glaze, count=1900, dense=2.8), *EL, layer("hat", HP, HF, HW, felt, count=520), layer("tufts", TP, TF, TW, plain((.20, .05, .02), .8, .5), dense=.5, snap=False), layer("hands", GP, GF, GW, ware, count=900), layer("boots", BP, BF, BW, shoe, count=600)], out, extra=None)


# ---- those who ride with you: alive, and as frightened as you are ----
def living(b, tint=(1, 1, 1), brow=(.018, .012, .009), beard=None, flush=.12, wide=.0030, arch=.010):
    """Skin with blood in it: pores, a little shine, brows, lashes, and a beard if there is one."""
    f = b.face; brows = []
    for s, e in ((1, b.eyes[0]), (-1, b.eyes[1])): brows.append([e + [s * x, y, .03] for x, y in ((-.0195, .0185), (-.010, .0185 + arch * .45), (.002, .0185 + arch * .62), (.014, .0175 + arch * .5), (.024, .0125 + arch * .25))])
    def work(P, N, c, W, names):
        l = c @ LUMA; H = np.clip((l - l.mean()) * .006, -.0007, .0006) + .00012 * noise(P, .0011, 3); c = c * np.array(tint); near = b_near(P, b); c = c * (1 + flush * near[:, None] * np.array([.30, -.12, -.12]))
        strand = .5 + .5 * noise(P * [1.0, .35, .6], .0011, 41); front = (P[:, 2] > f[2] - .035) * (N[:, 2] > .1); m = np.zeros(len(P))
        for line in brows: q = P * [1, 1, 0]; m = np.maximum(m, slit(q, [a * [1, 1, 0] for a in line], wide))
        m = np.clip(m * 1.5, 0, 1) * front * (.55 + .45 * strand); lash = np.zeros(len(P))
        for e in b.eyes: r = np.linalg.norm((P - e) * [.80, 1.25, .5], axis=1); lash = np.maximum(lash, np.exp(-((r - .0128) / .0016) ** 2) * (P[:, 1] > e[1] - .003)); c = c * (1 - .30 * np.exp(-((r - .017) / .008) ** 2) * (P[:, 1] < e[1]))[:, None]
        hair = np.clip(m + .75 * lash * front, 0, 1)
        if beard is not None: k = np.clip(beard(P, N) * (.45 + .8 * strand), 0, 1) * .93; hair = np.maximum(hair, k); H = H + .0012 * k * strand
        c = c * (1 - hair)[:, None] + np.array(brow) * hair[:, None]; return H, np.clip(c, 0, 1), np.clip(.50 + .06 * noise(P, .006, 8) + .25 * hair, .3, .9), None
    return work


def jersey(b, names, hem, thick, collar, cuff=.012, slack=.012, seed=0, step=.0085):
    """A jumper knitted from the body's own distance: loose at the waist and the elbows, close at hem, wrist and neck."""
    J = b.J; neck = J["neck_01"][1]; on = b.bone("spine", "clavicle", "upperarm", "lowerarm", "pelvis", "thigh", "neck") > .5; close = Close(b, on[:13380].astype(float)); skin = Close(b, np.ones(13380)); ends = [(J[f"hand_{s}"][1], norm(J[f"hand_{s}"][1] - J[f"lowerarm_{s}"][1])) for s in "lr"]
    def field(P):
        y = P[:, 1]; bag = slack * smooth(hem - .01, hem + .07, y) * (.4 + .9 * ridged(P * [1, .55, 1], .075, seed) ** 2); cut = np.maximum(hem - y - .004 * noise(P, .05, seed + 3), y - neck[1] - collar - .5 * (neck[2] - P[:, 2]) * .35); d = close(P) - thick - bag
        for w, a in ends: t = (P - w) @ a; mine = np.linalg.norm(P - w, axis=1) < .16; cut = np.maximum(cut, np.where(mine, t + cuff, -1))
        roll = np.maximum(np.abs(skin(P) - .013) - .0085, np.maximum(neck[1] - .004 - y, y - neck[1] - collar - .030 - .16 * (neck[2] + .02 - P[:, 2]))); return np.minimum(np.maximum(d, cut), np.maximum(roll, np.abs(P[:, 0]) - .10))
    x = max(abs(J["hand_l"][1][0]), abs(J["hand_r"][1][0])) + .06; P, F = skinned(field, [-x, hem - .02, -.32], [x, neck[1] + collar + .10, .32], step, .5); return P, F, follow(b, P, F, len(names))


def plainknit(colour, hem, ends, neck, seed=0, rib=.0052, speck=.25):
    """Wool in rows of small braids, ribbed where it ends."""
    def work(P, N, c, W, names):
        a = np.arctan2(P[:, 0], P[:, 2]); arm = np.min([np.abs((P - w) @ x) + 9 * (np.linalg.norm(P - w, axis=1) > .5) for w, x in ends], 0); sleeve = np.min([np.linalg.norm(P - w - np.outer((P - w) @ x, x), axis=1) for w, x in ends], 0) < .085
        up = np.where(sleeve, arm, P[:, 1]); side = np.where(sleeve, np.arctan2(N[:, 1], N[:, 2]) * .05, a * .15); edge = np.maximum(smooth(.055, .045, np.where(sleeve, arm, P[:, 1] - hem)), smooth(neck - .012, neck - .004, P[:, 1])); u, v = side / rib, up / rib
        braid = np.abs(np.sin(np.pi * (u + .5 * np.sin(np.pi * 2 * v)))) ; ribs = np.abs(np.sin(np.pi * side / .0105)); k = braid * (1 - edge) + ribs * edge; f = ridged(P * [1, .5, 1], .08, seed + 5) ** 2; H = .0011 * k + .0045 * (f - .4) - .002 * edge
        C = np.array(colour) * (.45 + .75 * k)[:, None] * (1 + speck * noise(P, .012, seed + 2))[:, None] * (.75 + .4 * f)[:, None]; return H, np.clip(C, 0, 1), np.full(len(P), .93), None
    return work


def worn(tint, keep=.5, seed=1, fold=.0035, pattern=None): return old_cloth(tint, keep, seed=seed, mud=.0201, fold=fold, moth=2, pattern=pattern)


SCARED = {"caucasian/eyebrows-left-inner-up": .75, "caucasian/eyebrows-right-inner-up": .75, "caucasian/eye-left-opened-up": .55, "caucasian/eye-right-opened-up": .55, "caucasian/mouth-open": .12}


@figure
def mate_f(out):
    """Long black hair, a fringe, glasses, a jumper two sizes too big."""
    b = Body({"macrodetails/caucasian-female-young": 1, "macrodetails/universal-female-young-averagemuscle-averageweight": 1, **SCARED, "head/head-oval": .3}, tall=.99); J = b.J; f = b.face; extra = {"eye_l": ["head", b.eyes[0]], "eye_r": ["head", b.eyes[1]]}; chains = {"hair_l": f + [.10, -.40, .02], "hair_r": f + [-.10, -.40, .02], "hair_b": f + [0, -.42, -.20]}; more = [f"{k}{i}" for k in chains for i in (1, 2, 3)]; names = b.names + list(extra) + more; n = len(names)
    suit, h1 = b.wear("clothes", "male_casualsuit02"); shoes, h2 = b.wear("clothes", "shoes03"); hem = J["pelvis"][1][1] - .045; neck = J["neck_01"][1]; ends = [(J[f"hand_{s}"][1], norm(J[f"hand_{s}"][1] - J[f"lowerarm_{s}"][1])) for s in "lr"]
    keep = (suit["P"][:, 1] < hem + .05) & (b.W[:1].sum() > 0) & (np.abs(suit["P"][:, 0]) < .30); q = keep[suit["Q"]].all(1); suit["Q"], suit["T"] = suit["Q"][q], suit["T"][q]
    suit.update(work=worn((.20, .19, .20), .12, 9), fine=2, count=1100); shoes.update(work=worn((.30, .26, .22), .3, 4, .001), fine=1, count=520, dense=.8); P, F, W = jersey(b, names, hem, .014, .012, slack=.030, seed=3)
    on = scalp(b, .060); front = on[(b.V[on, 2] > f[2] - .085) & (np.abs(b.V[on, 0]) < .052)]; rest = np.setdiff1d(on, front); dark = (.0125, .0098, .0090)
    S = locks(b, rest[spread(b.V[rest], 170, 5)], .52, 6, over=.012, front=.25, wave=.026, keep=11, worn=.036); hair, table = hair_layer(b, S, .0118, {k: np.array(v) for k, v in chains.items()}, names, 7, tint=dark, rough=.40); extra.update({k: table[k] for k in more})
    brow = front[b.V[front, 2] > f[2] - .060]; S2 = locks(b, brow[spread(b.V[brow], 60, 3)], .088, 8, over=.007, front=1.5, wave=.003, steps=20, keep=9); S2 = S2 + np.array([0, 1, 0]) * np.clip(f[1] + .021 + .012 * (np.abs(S2[:, -1:, 0:1]) / .05) ** 2 * -1 - S2[:, -1:, 1:2], 0, .06) * (np.linspace(0, 1, S2.shape[1]) ** 1.5)[None, :, None]; fringe, _ = hair_layer(b, S2, .0076, {"hair_f": f + [0, 0, .02]}, names + ["hair_f1", "hair_f2", "hair_f3"], 9, tint=dark, rough=.40, name="fringe"); W2 = np.zeros((len(fringe["P"]), n)); W2[:, names.index("head")] = 1; fringe["W"] = W2
    ring = []; far = b.V[:13380][(np.abs(b.V[:13380, 0]) < .02) & (np.abs(b.V[:13380, 1] - f[1]) < .012), 2].max()   # her glasses: two rounds, a bridge, two arms back to the ears
    for x in b.eyes: s = np.sign(x[0]); c = np.array([x[0] + s * .001, x[1] - .003, far + .006]); t = np.linspace(0, 2 * np.pi, 25); ring.append(c + np.stack([np.cos(t) * .0235, np.sin(t) * .0215, -.004 * np.abs(np.cos(t)) * (np.cos(t) * s > 0)], 1)); ring.append(np.array([c + [s * .0235, .006, -.004], c + [s * .036, .007, -.030], [s * .073, f[1] + .003, f[2] - .085], [s * .073, f[1] - .012, f[2] - .105]]))
    ring.append(np.stack([np.linspace(b.eyes[1][0] + .022, b.eyes[0][0] - .022, 6), b.eyes[0][1] + .002 + .003 * np.sin(np.linspace(0, np.pi, 6)), np.full(6, far + .008)], 1)); GP, GF, _, _ = tubes(ring, [np.full(len(p), .0016 if len(p) > 9 else .0014) for p in ring], 5, 1); GW = np.zeros((len(GP), n)); GW[:, names.index("head")] = 1
    skin = living(b, (1.0, .93, .86), wide=.0030); flesh = living(b, (1.0, .93, .86), flush=0, wide=1e-5)
    build("mate-f", b, [{"name": "jumper", "tris": True, "P": P, "Q": F, "W": W, "work": plainknit((.115, .088, .045), hem, ends, neck[1] + .014, 5), "count": 2700, "dense": 1.25}, suit, shoes, head(b, skin, "young_caucasian_female", 2500, 2.9), cap_of_hair(b, names, on, tint=dark), hair, fringe, {"name": "glasses", "tris": True, "P": GP, "Q": GF, "W": GW, "work": plain((.012, .011, .012), .25, .1), "dense": 1.4, "snap": False}] + eyeballs(b, n, (names.index("eye_l"), names.index("eye_r")), (.10, .052, .026), .0026, .12, white=1.0) + mouth_clean(b) + limbs(b, np.union1d(h1, h2), hands=1000, skin="young_caucasian_female", dark=0, flesh=flesh), out, extra=extra)


def mouth_clean(b, count=420):
    teeth = lambda P, N, c, W, names: (np.zeros(len(P)), np.tile([.56, .52, .44], (len(P), 1)) * (1 - .3 * smooth(-.2, .8, fbm(P, .008, 3)))[:, None], np.full(len(P), .25), None)
    return [b.part("helper-upper-teeth", "helper-lower-teeth", name="teeth", work=teeth, fine=2, count=count, dense=2.0, snap=False), b.part("helper-tongue", name="tongue", work=plain((.24, .07, .065), .35), fine=2, count=140, dense=1.2, snap=False)]


@figure
def mate_m(out):
    """A black beanie, a short beard, a dark denim jacket over a hood."""
    b = Body({"macrodetails/caucasian-male-young": 1, "macrodetails/universal-male-young-averagemuscle-averageweight": 1, **SCARED}, tall=1.0); J = b.J; f = b.face; extra = {"eye_l": ["head", b.eyes[0]], "eye_r": ["head", b.eyes[1]]}; names = b.names + list(extra); n = len(names); neck = J["neck_01"][1]
    suit, h1 = b.wear("clothes", "male_casualsuit05"); shoes, h2 = b.wear("clothes", "shoes01"); front = lambda P: smooth(.075, .055, np.abs(P[:, 0])) * (P[:, 2] > .02) * smooth(J["pelvis"][1][1] - .02, J["pelvis"][1][1] + .02, P[:, 1])
    def denim(P, N, c): l = c @ LUMA; jeans = P[:, 1] < J["pelvis"][1][1] - .03; jeans = jeans & (np.abs(P[:, 0]) < .3); k = np.where(jeans, 1.0, .85); C = np.array([.023, .030, .047]) * k[:, None] * (.35 + 1.5 * l / max(1e-3, l.mean()) * .65)[:, None]; w = (front(P) * ~jeans)[:, None]; return C * (1 - w) + np.array([.085, .083, .088]) * (.5 + .6 * l / max(1e-3, l.mean()))[:, None] * w
    suit.update(work=old_cloth((1, 1, 1), 1, seed=9, mud=.0201, fold=.0035, moth=2, pattern=denim), fine=2, count=3300, dense=1.15); shoes.update(work=worn((.30, .24, .18), .4, 4, .001), fine=1, count=520, dense=.8)
    # the hood, lying on his back, and its collar round the neck
    bend = lambda P: np.arctan2(P[:, 0], P[:, 2] - neck[2]); close = Close(b, np.ones(13380)); lie = neck + [0, .035, -.095]
    HP, HF = skinned(lambda P: np.minimum(blend(np.maximum(np.abs(close(P) - .024 - .012 * smooth(.03, -.03, P[:, 1] - neck[1])) - .010, np.maximum.reduce([neck[1] - .035 - P[:, 1], P[:, 1] - neck[1] - .040 + .038 * smooth(.2, 1.0, np.cos(bend(P))), np.hypot(P[:, 0], P[:, 2] - neck[2]) - .108])), ball(P, lie, (.115, .055, .055)) + .012 * ridged(P * [1, .8, 1], .05, 6), k=.04), 9), neck - [.20, .06, .22], neck + [.20, .13, .16], .0075, .5); HW = follow(b, HP, HF, n, times=12); grey = lambda P, N, c, W, nm: (.003 * ridged(P, .04, 3), np.array([.070, .069, .074]) * (.6 + .5 * ridged(P, .04, 3) + .12 * noise(P, .003, 4))[:, None], np.full(len(P), .95), None)
    # the beanie: down to the brows, turned up once, a little slack at the crown
    c = J["head"][1]; low = lambda P: f[1] + .050 - .036 * smooth(.03, -.10, P[:, 2] - f[2] + .06); crown = c + [0, .137, -.062]
    def beanie(P): d = close(P); y = P[:, 1] - low(P); body = blend(d - .0085, ball(P, crown, (.070, .056, .082)), k=.030); band = np.maximum(d - .0165 + .0012 * np.cos(y * 70), y - .046); return np.maximum(np.minimum(body, band), -y)
    BP, BF = skinned(beanie, c + [-.14, -.02, -.19], c + [.14, .27, .16], .0055, .5); BW = np.zeros((len(BP), n)); BW[:, names.index("head")] = 1
    def rib(P, N, col, W, nm): a = np.arctan2(P[:, 0], P[:, 2] - c[2]); y = P[:, 1] - low(P); r = np.abs(np.sin(a * 46)); row = .5 + .5 * np.sin(P[:, 1] * 2300); fold = np.exp(-((y - .047) / .0035) ** 2); return .0012 * r - .002 * fold, np.array([.0145, .0145, .0165]) * (.45 + .8 * r * (.7 + .3 * row))[:, None] * (1 - .6 * fold)[:, None] * (1 + .2 * noise(P, .01, 3))[:, None], np.full(len(P), .95), None
    lip = (b.V[b.h.groups["helper-upper-teeth"]].mean(0) + b.V[b.h.groups["helper-lower-teeth"]].mean(0)) / 2
    def beard(P, N):   # round the mouth and over the chin, and a day's growth along the jaw
        q = P - [0, lip[1], 0]; mouth = np.hypot(P[:, 0] * .78, q[:, 1] * 1.0); ring = smooth(.0165, .0205, mouth) * smooth(.0375, .0315, np.hypot(P[:, 0] * .92, (q[:, 1] + .010) * .92)); chin = smooth(-.018, -.024, q[:, 1]) * smooth(-.068, -.058, q[:, 1]) * smooth(.034, .026, np.abs(P[:, 0])); front = smooth(f[2] - .055, f[2] - .035, P[:, 2]); jaw = .26 * smooth(-.004, -.03, q[:, 1]) * smooth(-.095, -.075, q[:, 1]) * (P[:, 2] > f[2] - .13); side = np.maximum(.75 * smooth(f[2] - .066, f[2] - .076, P[:, 2]) * smooth(f[2] - .100, f[2] - .094, P[:, 2]) * smooth(f[1] - .052, f[1] - .035, P[:, 1]), .95 * smooth(f[2] - .118, f[2] - .126, P[:, 2]) * smooth(f[1] - .062, f[1] - .045, P[:, 1])) * smooth(f[1] + .075, f[1] + .065, P[:, 1]) * (np.abs(P[:, 0]) < .083); return np.clip(np.maximum.reduce([ring * front, chin * front, jaw, side]), 0, 1)
    skin = living(b, (.98, .90, .84), (.020, .013, .009), beard, wide=.0040, arch=.006); flesh = living(b, (.98, .90, .84), flush=0, wide=1e-5)
    build("mate-m", b, [suit, shoes, {"name": "hood", "tris": True, "P": HP, "Q": HF, "W": HW, "work": grey, "count": 620}, {"name": "beanie", "tris": True, "P": BP, "Q": BF, "W": BW, "work": rib, "count": 900, "dense": 1.7}, head(b, skin, "young_caucasian_male", 2500, 2.9)] + eyeballs(b, n, (names.index("eye_l"), names.index("eye_r")), (.12, .066, .030), .0026, .12, white=1.0) + mouth_clean(b) + limbs(b, np.union1d(h1, h2), hands=1000, skin="young_caucasian_male", dark=0, flesh=flesh), out, extra=extra)
