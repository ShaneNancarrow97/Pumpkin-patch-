"""The one in the bathroom. Read into people.py after stand.py, whose tools it uses; her gown has been hung on her by gown.py.

From behind she is hair, and a bathing gown. She is the same from in front."""


def lowered(b, to=(.25, -.96, .055)):
    """Arms let down to the sides, for somebody who mostly stands there."""
    for s, x in (("l", 1), ("r", -1)):
        own = [i for i, n in enumerate(b.names) if n.endswith(f"_{s}") and n.startswith(("upperarm", "lowerarm") + HAND)]; a, c = b.J[f"upperarm_{s}"][1].copy(), b.J[f"hand_{s}"][1].copy(); d0, d1 = norm(c - a), norm(np.array(to) * [x, 1, 1]); v = np.cross(d0, d1); K = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]]); R = np.eye(3) + K + K @ K / (1 + d0 @ d1); move = lambda P: a + (P - a) @ R.T; w = b.W[:, own].sum(1, keepdims=True); b.V = b.V * (1 - w) + move(b.V) * w
        for n, j in b.J.items():
            if n.endswith(f"_{s}") and n.startswith(("upperarm", "lowerarm") + HAND): j[1] = move(j[1][None])[0]; j[2] = None if j[2] is None else move(j[2][None])[0]


def together(b, apart=.088):
    """Feet side by side, and flat on the floor: what falls round them falls straight."""
    for s, x in (("l", 1), ("r", -1)):
        leg = [i for i, n in enumerate(b.names) if n in (f"thigh_{s}", f"calf_{s}", f"foot_{s}", f"ball_{s}")]; foot = [i for i, n in enumerate(b.names) if n in (f"foot_{s}", f"ball_{s}")]; a, c = b.J[f"thigh_{s}"][1].copy(), b.J[f"foot_{s}"][1].copy(); t = -x * (np.arctan2(x * (c - a)[0], -(c - a)[1]) - np.arcsin((apart - abs(a[0])) / np.hypot(*(c - a)[:2]))); R = np.array([[np.cos(t), -np.sin(t), 0], [np.sin(t), np.cos(t), 0], [0, 0, 1]]); turn = lambda P, o, R: o + (P - o) @ R.T; ankle = turn(c[None], a, R)[0]
        w, k = b.W[:, leg].sum(1, keepdims=True), b.W[:, foot].sum(1, keepdims=True); V = b.V * (1 - w) + turn(b.V, a, R) * w; b.V = V * (1 - k) + turn(V, ankle, R.T) * k
        for n, j in b.J.items():
            if n in [b.names[i] for i in leg]:
                for q in (1, 2):
                    if j[q] is not None: j[q] = turn(j[q][None], a, R)[0]; j[q] = turn(j[q][None], ankle, R.T)[0] if n in (f"foot_{s}", f"ball_{s}") else j[q]
    up = -b.V[:13380, 1].min(); b.V[:, 1] += up; b.eyes = [e + [0, up, 0] for e in b.eyes]; b.face = b.face + [0, up, 0]
    for j in b.J.values():
        for q in (1, 2): j[q] = None if j[q] is None else j[q] + [0, up, 0]


def her():
    """Drowned a good while ago, and none the better for it."""
    gaunt = {f"{part}/{s}-{k}": v for s in "lr" for part, k, v in (("cheek", "cheek-inner-decr", 1), ("cheek", "cheek-bones-incr", .7), ("eyes", "eye-push2-in", .35), ("eyes", "eye-bag-incr", .6), ("eyes", "eye-scale-incr", 1), ("eyes", "eye-height2-incr", .7), ("eyes", "eye-height3-incr", .5), ("eyes", "eye-height1-incr", .4))}
    b = Body({**{k: v for k, v in SHE.items() if v}, **LONG, **gaunt, "macrodetails/caucasian-female-young": .55, "macrodetails/caucasian-female-old": .45, "head/head-oval": 1, "chin/chin-jaw-drop-incr": .8, "chin/chin-width-decr": .5, "nose/nose-scale-horiz-decr": .6, "mouth/mouth-scale-horiz-decr": .2, "mouth/mouth-lowerlip-volume-incr": .2, "mouth/mouth-angles-down": .35, "caucasian/eyebrows-left-inner-up": .6, "caucasian/eyebrows-right-inner-up": .6, "caucasian/eye-left-opened-up": 1, "caucasian/eye-right-opened-up": 1}, tall=1.055, long_arms=1.07); nails_long(b, .008); lowered(b); together(b); return b


@figure
def bather(out):
    """She has her back to you. She always has her back to you."""
    b = her(); lip, throat = maw(b); sink(b, .0030, .0090, .0190); J = b.J; f = b.face; nk = J["neck_01"][1]; d = np.load(os.environ.get("GOWN") or os.path.join(out, "..", "gown.npz")); G = d["gown"].astype(float); hem = .085; waist = nk[1] - .40; mid = np.array([0, 0, G[:, -40:, 2].mean()]); mouthed = within(b, pocket(b, throat), throat)
    extra = {"eye_l": ["head", b.eyes[0]], "eye_r": ["head", b.eyes[1]], **hem_bones(mid, waist, hem, .24, 3)}
    for s, x in (("l", 1), ("r", -1)):   # what hangs under a forearm when it is lifted
        a, c = J[f"lowerarm_{s}"][1], J[f"hand_{s}"][1]
        for i, t in enumerate((.02, .36, .72)): extra[f"sleeve_{s}{i + 1}"] = [f"lowerarm_{s}" if i == 0 else f"sleeve_{s}{i}", a + (c - a) * t + np.array([x * .012, 0, -.050 - .030 * t])]
    hangs = {k: [f"{k}{i}" for i in (1, 2, 3, 4)] for k in ("hair_f", "hair_g", "hair_l", "hair_r", "hair_b")}; names = b.names + list(extra) + [n for v in hangs.values() for n in v]
    cloths = sewn(b, names, d, G, nk, mid, waist, hem); hair, table = curtain(b, names, G, hangs); extra.update(table); extra = {k: extra[k] for k in names[len(b.names):]}; face = drowned(b, names, lip, mouthed)
    build("bather", b, cloths + [b.layer(np.r_[np.ones(13380), np.zeros(len(b.V) - 13380)] * ((b.bone("head", "jaw", "neck") > .3) | (b.V[:, 1] > nk[1] - .055) & (np.abs(b.V[:, 0]) < .125)), name="head", picture=skin_of("young_caucasian_female"), work=face, fine=3, count=3600, dense=lambda P: np.where(P[:, 1] > nk[1] + .035, 3.4, 1.4)), cap_of_hair(b, names, scalp(b), .006, INK)] + [hair] + throatful(b, names, lip) + [{**l, "dense": 2.9} for l in eyeballs(b, len(names), (names.index("eye_l"), names.index("eye_r")), (.34, .37, .36), .0011, .62, white=.95)] + mouth_parts(b, 460) + limbs(b, np.array([], int), feet=True, skin="young_caucasian_female", hands=1300, flesh=soaked_flesh(b), dark=.70, dense=1.9), out, size=2048, extra=extra, far=2600)


INK = (.0062, .0060, .0068)


# ---- her gown ----
MOTH = """
..........#..........
#.........#.........#
##.......###.......##
###.....#####.....###
####...#######...####
#####.##.###.##.#####
##oo######.######oo##
.##oo####.#.####oo##.
..########.########..
...#####.###.#####...
....###..###..###....
...##o#..###..#o##...
..##oo#..###..#oo##..
..####...###...####..
...##.....#.....##..."""
PUMPKIN = """
..........##.........
.........##..........
....oo..##..ooo......
...o..o.##.o...o.....
......o.##.o..o......
....#############....
..####.##.#.##.####..
.###.##.#.#.#.##.###.
.##.##.##.#.##.##.##.
##..#..#..#..#..#..##
##..#..#..#..#..#..##
.##.##.##.#.##.##.##.
.###.##.#.#.#.##.###.
..####.##.#.##.####..
....#############...."""
woven = lambda t: np.array([[{".": 0, "#": 1, "o": 2}[c] for c in row.ljust(21, ".")] for row in t.strip("\n").split("\n")])


def border(u, y, round_, high, stitch=.0030):
    """A band woven into the cloth, `high` stitches of it above y 0: moths and pumpkins by turns, between lines. 0 plain, 1 indigo, 2 rust."""
    n = max(2, int(round(round_ / stitch / 27 / 2)) * 2); i = np.floor(u / round_ * n * 27).astype(int) % (n * 27); j = np.floor(y / stitch).astype(int); k, x = i // 27, i % 27; out = np.zeros(len(u), int); m, p = woven(MOTH), woven(PUMPKIN); a = (high - 15) // 2; r = 14 - (j - a); ok = (r >= 0) & (r < 15) & (x >= 3) & (x < 24); out[ok] = np.where(k[ok] % 2 == 0, m[r[ok], x[ok] - 3], p[r[ok], x[ok] - 3])
    for q in (1, 2, high - 3, high - 2): out[j == q] = 1
    for q in (4, high - 5): out[(j == q) & (i % 3 != 0)] = 2
    dot = (x == 0) & (np.abs(j - high // 2) % 4 < 2) & (j > 5) & (j < high - 6); out[dot] = 2; return np.where((j >= 0) & (j < high), out, 0)


def sewn(b, names, d, G, nk, mid, waist, hem):
    """Heavy cream cotton, with lead in its hem, for walking into the sea in. It has been wet for a hundred years, from the bottom up."""
    n = len(names); layers = []; BAN = HAND + ("upperarm", "lowerarm", "thigh", "calf", "foot", "ball", "head", "jaw")
    def cloth(name, G, fine, count, thick, across, long, W_, seed, dense, lined, sleeve):
        from scipy.ndimage import gaussian_filter
        G = np.concatenate([G[-6:], G, G[:6]]); G = gaussian_filter(G, (.75, 1.3, 0))[6:-6]; C = Hung(G, True); n_, m_ = G.shape[:2]; i, j = np.meshgrid(np.arange(fine[0]) / fine[0] * n_, np.linspace(0, m_ - 1, fine[1]), indexing="ij"); i, j = i.ravel(), j.ravel(); P, N = C(i, j); nn_, mm_ = fine
        if (N * (P - P.reshape(nn_, mm_, 3).mean(0)[np.tile(np.arange(mm_), nn_)])).sum(1).mean() < 0: return cloth(name, G[::-1], fine, count, thick, across, long, W_, seed, dense, lined, sleeve)
        F = spread(P, nn_, mm_, True); u, v = i / n_ * across, j / (m_ - 1) * long; bent = curving(P, F, N, 2, 9, 26); W = W_(P, F, v / long); X, FX, inner, FI = doubled(P, N, nn_, mm_, thick, True); ka, kc = threads(P.reshape(nn_, mm_, 3), *count, True); few = (ka[:, None] * mm_ + kc[None]).ravel(); Xp, Fp, innerp, FIp = doubled(P[few], N[few], len(ka), len(kc), thick, True); ua, va = np.r_[ka, nn_] / nn_ * across, -kc / (mm_ - 1) * long
        kp = np.arange(len(few)).reshape(len(ka), len(kc)); allp = np.concatenate([np.arange(len(few))] + [np.tile(q, 3) for q in (kp[:, -1], kp[:, 0][::-1])]); k = np.arange(nn_ * mm_).reshape(nn_, mm_); all_ = np.concatenate([np.arange(len(P))] + [np.tile(r, 3) for r in (k[:, -1], k[:, 0][::-1])]); cols = np.c_[u, v, bent]
        layers.append({"name": name, "tris": True, "P": X, "Q": FX, "W": W[all_], "work": cotton(Told(X, cols[all_]), across, long, seed, sleeve, False), "dense": dense, "low": (Xp, Fp, W[few][allp]), "uv": (sheeted(ua, va, thick, True), np.zeros(len(Fp), int)), "snap": False})
        flat = cutout.cloth(ua, va, True); row = np.tile(kc, len(ka))[FIp].min(1) >= lined * (mm_ - 1); used = np.unique(FIp[row]); m = np.full(len(few), -1); m[used] = np.arange(len(used)); layers.append({"name": f"{name} inside", "tris": True, "P": inner, "Q": FI, "W": W, "work": cotton(Told(inner, cols), across, long, seed, sleeve, True), "dense": .26, "low": (innerp[used], m[FIp[row]], W[few][used]), "uv": (flat[row], np.zeros(row.sum(), int)), "snap": False})
    def cotton(told, across, long, seed, sleeve, inside):
        high = 19 if sleeve else 27; stitch = .0030
        def work(P, N, c, W, nm):
            u, v, b0, b1, b2 = told(P); y = long - v - .010; q = np.c_[np.sin(u / across * 2 * np.pi) * across / 6.28, np.cos(u / across * 2 * np.pi) * across / 6.28, v]; weave = .5 * np.sin(u * 2 * np.pi / .0021) * np.sin(v * 2 * np.pi / .0021); slub = noise(q * [1, 1, .06], .0025, seed) * .6 + noise(q * [.2, .2, 1], .0030, seed + 1) * .5; hollow, ridge = np.clip(-.45 * b0 - .8 * b1 - .35 * b2, 0, 1.3), np.clip(.5 * b0 + .6 * b1, 0, 1.2)
            C = np.array([.400, .365, .285]) * (1 + .10 * slub + .05 * weave + .10 * fbm(q, .11, seed + 2))[:, None]; H = .00012 * weave + .00016 * slub
            # the bands, faded where the cloth has rubbed, and a few of their threads gone
            mark = border(u, y, across, high, stitch) if not inside else 0 * u.astype(int); lost = smooth(.30, .75, fbm(q, .035, seed + 3) + .35 * ridge + .3 * noise(q, .006, seed + 4)); ink = (mark > 0) * (1 - .72 * lost); C = C * (1 - ink[:, None]) + np.where((mark == 2)[:, None], [.150, .052, .022], [.030, .042, .082]) * ink[:, None]; raised = np.abs((y / stitch) % 1 - .5) < .42; H = H + .00035 * (mark > 0) * raised
            if not inside and not sleeve: channel = np.exp(-((v - .030) / .0016) ** 2) + np.exp(-((v - .016) / .0016) ** 2); C = C * (1 - .45 * np.minimum(1, channel))[:, None]; H = H - .0008 * channel
            edge = np.exp(-((y + .002) / .0012) ** 2); C = C * (1 - .5 * edge)[:, None]
            # wet from the hem up: every time it dried it left a line, and something green has started in it
            climb = (.62 if not sleeve else .16) + .10 * fbm(np.c_[q[:, :2], 0 * u], .10, seed + 5) + .03 * noise(np.c_[q[:, :2], 0 * u], .025, seed + 6); wet = smooth(climb + .03, climb - .05, y); deep = smooth(climb, climb * .25, y); C = C * (1 - wet[:, None] * np.array([.42, .38, .40])) * (1 - .45 * deep[:, None] * np.array([.75, .62, .9]))
            for k, w in ((1.0, 1), (.80, .55), (.58, .7), (.30, .5)): line = np.exp(-((y - climb * k - .008 * noise(q, .02, seed + 7 + int(k * 10))) / .0045) ** 2) * (.35 + .65 * smooth(-.3, .5, fbm(q, .05, seed + 8))); C = C * (1 - .50 * w * line)[:, None] + np.array([.030, .018, .006]) * (w * line)[:, None]
            mud = smooth(.16, .0, y + .05 * fbm(q, .04, seed + 9) + .02 * noise(q, .008, seed + 10)) * (1 if not sleeve else .5); C = C * (1 - .62 * mud)[:, None] + np.array([.026, .020, .010]) * .7 * mud[:, None]; weed = smooth(.42, .70, fbm(q * [1, 1, .6], .05, seed + 11) + .35 * deep - .25 * (1 - deep)); C = C * (1 - .6 * weed)[:, None] + np.array([.030, .042, .014]) * .6 * weed[:, None]
            drip = smooth(.45, .90, noise(q * [1, 1, .05], .008, seed + 12)) * smooth(.05, .35, v) * (1 - wet) * .5; C = C * (1 - .30 * drip)[:, None]
            # folds: dark in the bottom of them, worn along the top
            C = C * (1 - .62 * np.minimum(1, hollow))[:, None]; C = C + np.array([.060, .054, .042]) * (np.minimum(1, ridge) * (1 - .6 * wet))[:, None]
            if inside: C = C * .55
            hole = fbm(q, .030, seed + 13, 3) * .5 + .5 + .02 * noise(q, .004, seed + 14); gone = (hole > .972) | (y < .020 * np.clip(noise(q * [1, 1, 0], .05, seed + 15) - .45, 0, 1)); return H, np.clip(C, 0, 1), np.clip(.86 - .40 * wet - .08 * weed + .08 * slub, .26, .92), gone
        return work
    share = lambda P: {k: (l, [.08, .52, .80]) for k, l in zip(SIDES, quarters(P, mid))}
    cloth("gown", G, (384, 216), (104, 34), .0035, 1.95, 1.46, lambda P, F, t: hung(names, P, follow(b, P, F, n, ban=BAN), share(P), (waist - P[:, 1]) / (waist - hem), .02, .30), 211, .92, .52, False)
    for s, x in (("l", 1), ("r", -1)):
        up, low, clav = [names.index(f"{k}_{s}") for k in ("upperarm", "lowerarm", "clavicle")]; a, c = b.J[f"lowerarm_{s}"][1], b.J[f"hand_{s}"][1]; ax = norm(c - a); sh = b.J[f"upperarm_{s}"][1]
        def whose(P, F, t):
            W = np.zeros((len(P), n)); k = (P - a) @ ax; bend = smooth(-.055, .055, k); top = smooth(.10, .0, t) * .8; W[:, clav] = top; W[:, up] = (1 - top) * (1 - bend); W[:, low] = bend * (1 - top); q = P - a - k[:, None] * ax; under = smooth(.045, -.045, q[:, 2] + .012) * smooth(-.02, .09, k); w = W[:, low].copy(); W[:, low] = w * (1 - under); s_ = np.clip(k / np.linalg.norm(c - a), 0, 1)
            for i, (lo, hi) in enumerate(((-1, .36), (.36, .72), (.72, 9))): W[:, names.index(f"sleeve_{s}{i + 1}")] += w * under * (smooth(lo - .1, lo + .1, s_) if i else 1) * (1 - smooth(hi - .1, hi + .1, s_) if i < 2 else 1)
            return W
        cloth(f"sleeve {s}", d[f"sleeve_{s}"].astype(float), (150, 112), (30, 20), .0032, .84, .44, whose, 231 + ord(s), .92, .45, True)
    return layers


# ---- her hair ----
def curtain(b, names, G, hangs):
    """Hair to below the waist, all the way round: laid over the skull from a parting on the crown, and let fall from wherever it is widest. In front it comes down over the face, just as it does over the back of the head."""
    from scipy.ndimage import gaussian_filter1d
    r = np.random.default_rng(41); f = b.face; head_ = b.V[:13380][(b.bone("head", "jaw")[:13380] > .5)]; c = np.array([0, f[1] + .020, head_[:, 2].min() * .5 + head_[:, 2].max() * .5 - .004]); skin_ = b.V[:13380][(b.bone("head", "jaw", "neck")[:13380] > .5) & (np.abs(b.V[:13380, 0]) < .070)]; dirs = norm(head_ - c); far = np.linalg.norm(head_ - c, axis=1); tree = cKDTree(dirs)
    def skull(el, az): D = np.stack([np.cos(el) * np.sin(az), np.sin(el), np.cos(el) * np.cos(az)], -1); return far[tree.query(D, 8)[1]].max(-1), D
    # what is under it below that: how far out, by height and by the way round
    ys = np.arange(c[1] + .02, .70, -.010); na = 96; R = np.zeros((len(ys), na)); rows = G.reshape(-1, 3)
    for pts in (skin_, rows):
        a = np.arctan2(pts[:, 0], pts[:, 2] - c[2]); k = np.round(a / (2 * np.pi) * na).astype(int) % na; q = np.round((ys[0] - pts[:, 1]) / .010).astype(int); ok = (q >= 0) & (q < len(ys)); np.maximum.at(R, (q[ok], k[ok]), np.hypot(pts[:, 0], pts[:, 2] - c[2])[ok])
    from scipy.ndimage import maximum_filter; R = gaussian_filter(maximum_filter(R, (5, 3), mode=("nearest", "wrap")), (1.5, 1.2), mode=("nearest", "wrap")); R[0:3] = R[3]
    def under(y, az): i = np.clip((ys[0] - y) / .010, 0, len(ys) - 1.001); j = (az / (2 * np.pi) * na) % na; i0, j0 = i.astype(int), np.floor(j).astype(int); t, s = i - i0, j - j0; g = lambda a, b_: R[a, b_ % na]; return (g(i0, j0) * (1 - s) + g(i0, j0 + 1) * s) * (1 - t) + (g(i0 + 1, j0) * (1 - s) + g(i0 + 1, j0 + 1) * s) * t
    chin, shoulder = f[1] - .11, b.J["neck_01"][1][1] + .02; lots = []
    for count, lift, wide, long, thick, thin_ in ((46, .0045, .0125, 1.0, .40, False), (52, .0120, .0118, 1.0, .46, False), (26, .0190, .0100, .92, .50, False), (64, .0230, .0026, 1.02, .30, True)):
        az = (np.arange(count) + .5 + .30 * (r.random(count) - .5)) / count * 2 * np.pi; az = np.where(az > np.pi, az - 2 * np.pi, az); az = np.where(np.abs(az) < .035, np.sign(az) * .035, az); m = 54; end = f[1] - (.60 + .17 * r.random(count) ** 1.4) * long - .03 * np.cos(az * 2); el = np.pi / 2 - np.linspace(.03, 1.50, 16) ** .92; path = np.zeros((count, m, 3)); ph = r.random((count, 2)) * 50; li = lift * (.8 + .5 * r.random(count)); W = np.zeros((count, m)); T = np.zeros((count, m, 3))
        group = az + .16 * np.sin(az * 9 + 1.3) * .5   # wet hair runs together into ropes
        for i, e in enumerate(el): rr, D = skull(np.full(count, e), az); shift = .040 * np.cos(az) * np.sin(e) ** 3; path[:, i] = c + D * (rr + li * smooth(0, 4, i))[:, None] + np.array([0, 0, 1.]) * shift[:, None]; T[:, i] = D
        last = path[:, 15] - c; rad = np.hypot(last[:, 0], last[:, 2]); az1 = np.arctan2(last[:, 0], last[:, 2]); y = path[:, 15, 1].copy(); step = (y - end) / (m - 16)
        for i in range(16, m):
            y = y - step; down = smooth(chin + .02, shoulder - .05, y); front = np.abs(az1) < np.pi / 2; to = np.where(front, az1 * .60, np.sign(az1) * (np.pi - (np.pi - np.abs(az1)) * .60)); run = smooth(c[1] - .05, end + .05, y); to = to + (group - az) * 1.0 * run; az_ = az1 * (1 - down) + to * down + .050 * run * np.array([noise(np.array([[ph[k, 0], y[k] * 1.0, 0]]), .16, 7)[0] for k in range(count)]); az_ = np.where(front & (np.abs(az1) < .9), np.sign(az1) * np.maximum(np.abs(az_), .018 + .035 * (1 - down)), az_); rad = np.maximum(under(y, az_) + li + .002, rad - step * .16); D = np.stack([np.sin(az_), 0 * az_, np.cos(az_)], -1); path[:, i] = np.array([0, 0, c[2]]) + D * rad[:, None] + np.array([0, 1., 0]) * y[:, None]; T[:, i] = D
        path = gaussian_filter1d(path, 1.1, axis=1, mode="nearest"); lots.append((path, T, az1, wide, thick, thin_))
    # each of them solid, with one ridge down it and a sharp end
    pick = np.r_[0, 2, 4, 6, 8, 10, 12, 14, 16, 18, 21, 24, 28, 32, 36, 40, 44, 48, 51, 53]; PP, FF, UU, who, kind, WW, at = [], [], [], [], [], [], 0; lock = 0; keys = list(hangs); table = {}; joints = {k: [] for k in keys}
    drop = {"hair_f": (f[1] + .062, f[1] - .115, f[1] - .30, f[1] - .48), "hair_l": (f[1] + .010, f[1] - .140, f[1] - .31, f[1] - .48)}; drop.update(hair_g=drop["hair_f"], hair_r=drop["hair_l"], hair_b=drop["hair_l"])
    def whose(a): x = np.degrees(a); return np.stack([smooth(74, 56, x) * (x >= 0), smooth(-74, -56, x) * (x < 0), smooth(56, 74, x) * smooth(128, 108, x), smooth(-56, -74, x) * smooth(-128, -108, x), smooth(108, 128, np.abs(x))], 1)
    for path, T, az1, wide, thick, thin_ in lots:
        S, O = path[:, pick], T[:, pick]; t = np.linspace(0, 1, path.shape[1])[pick]; tang = norm(np.gradient(S, axis=1)); side = norm(np.cross(tang, O)); O = np.cross(side, tang); roll = (r.normal(0, .26, len(S))[:, None] + .25 * np.sin(t[None] * 5 + r.random((len(S), 1)) * 6))[..., None]; side, O = side * np.cos(roll) + O * np.sin(roll), O * np.cos(roll) - side * np.sin(roll); w = wide * (.75 + .55 * r.random(len(S)))[:, None] * np.interp(t, (0, .10, .26, .62, .84, .95, 1), (.18, .62, 1, 1.05, .72, .32, .02))[None]; ring = [(-1, 0), (-.42, .62), (.20, 1), (1, 0), (.05, -.45)] if not thin_ else [(-1, 0), (0, 1), (1, 0)]; k = len(ring); m = len(pick)
        V = np.stack([S + side * (w * x)[..., None] + O * (w * thick * h)[..., None] for x, h in ring], 2); i, j = np.meshgrid(np.arange(m - 1), np.arange(k if k == 5 else 2), indexing="ij"); i, j = i.ravel(), j.ravel(); q = (j + 1) % k; one = np.concatenate([np.c_[i * k + j, i * k + q, (i + 1) * k + q], np.c_[i * k + j, (i + 1) * k + q, (i + 1) * k + j]]); n_ = len(S); off = np.arange(n_)[:, None, None] * (m * k); FF.append((one[None] + off).reshape(-1, 3) + at); PP.append(V.reshape(-1, 3)); at += n_ * m * k
        across = np.array([x for x, _ in ring]) * .46 + .5; UU.append(np.c_[np.tile(np.repeat(t * (.93 if not thin_ else .80) + .01, k), n_), np.tile(across, n_ * m)]); who.append(np.repeat(np.arange(n_) + lock, m * k)); lock += n_; kind.append(np.repeat(r.integers(0, 6, n_), m * k)); share = whose(az1); W = np.zeros((n_, m, len(names)))
        for a, key in enumerate(keys):
            ys_ = drop[key]; joints[key].append((S, share[:, a]))
            for z, yj in enumerate(ys_): on = smooth(yj + .030, yj - .030, S[..., 1]); off_ = smooth(ys_[z + 1] + .030, ys_[z + 1] - .030, S[..., 1]) if z < 3 else 0 * on; W[..., names.index(f"{key}{z + 1}")] += share[:, a, None] * on * (1 - off_)
        W[..., names.index("head")] += np.clip(1 - W.sum(-1), 0, 1); WW.append(np.repeat(W[:, :, None], k, 2).reshape(-1, len(names)))
    for key in keys:
        for z, yj in enumerate(drop[key]):
            p, w = np.zeros(3), 0
            for S, s in joints[key]: d = np.exp(-((S[..., 1] - yj) / .02) ** 2) * s[:, None]; p += (S * d[..., None]).sum((0, 1)); w += d.sum()
            p = p / w; table[f"{key}{z + 1}"] = ["head" if z == 0 else f"{key}{z}", np.array([p[0], yj, p[2]])]
    P, F = np.concatenate(PP), np.concatenate(FF); N = normals(P, F); print("hair", len(F), "triangles", lock, "locks"); return {"name": "hair", "strip": True, "P": P, "Q": F, "W": np.concatenate(WW), "UV": np.concatenate(UU), "kind": np.concatenate(kind), "who": np.concatenate(who), "tint": INK, "rough": .30}, table


def throatful(b, names, lip):
    """And there is some of it in her mouth."""
    r = np.random.default_rng(7); made = []
    for k in range(11): x = (r.random() - .5) * .030; a = lip + [x * .5, .004 + .010 * r.random(), -.062]; c = lip + [x * .8, -.004 - .012 * r.random(), -.027 - .010 * r.random()]; path = a + np.linspace(0, 1, 9)[:, None] * (c - a) + np.c_[.003 * np.sin(np.linspace(0, 5, 9) + k), .004 * np.sin(np.linspace(0, np.pi, 9)), np.zeros(9)]; made.append(tubes([path], [np.r_[np.full(7, .0021), .0014, .0004]], 4, .8, k))
    P, F, W, at = [], [], [], 0; ji, hi = names.index("jaw"), names.index("head")
    for p, t, *_ in made: P.append(p); F.append(t + at); at += len(p); s = smooth(-.050, -.018, p[:, 2] - lip[2]); w = np.zeros((len(p), len(names))); w[:, ji] = s * .85; w[:, hi] = 1 - s * .85; W.append(w)
    return [{"name": "mouthful", "tris": True, "P": np.concatenate(P), "Q": np.concatenate(F), "W": np.concatenate(W), "work": plain(INK, .22, .5), "dense": .8, "snap": False}]


# ---- and what is under it ----
def soaked_flesh(b):
    """Skin that has been too long in the bath."""
    pale = dead_skin(b, (.80, .82, .78), .16, eyes=False, wet=.26, veins=.9); tips = [(b.J[f"{h}_03_{s}"][1] * .5 + b.J[f"{h}_03_{s}"][2] * .5) for s in "lr" for h in HAND[1:]]
    def work(P, N, c, W, nm):
        H, C, R, g = pale(P, N, np.maximum(c, np.median(c, 0) * .8), W, nm); d = np.min([np.linalg.norm(P - t, axis=1) for t in tips], 0); on = smooth(.030, .012, d); q = P + .0012 * np.stack([noise(P, .006, 60 + k) for k in range(3)], 1); w = ridged(q * [1, .32, 1], .0036, 61); return H + .0007 * on * (w - .5), C * (1 - .40 * on * smooth(.55, .25, w))[:, None] + np.array([.10, .10, .095]) * (on * smooth(.5, .9, w) * .5)[:, None], R, g
    return work


def drowned(b, names, lip, mouthed):
    """White as soap, and creased by the water; eyes that have not shut since."""
    f = b.face; neck = b.J["neck_01"][1]
    def work(P, N, c, W, nm):
        c = np.maximum(c, np.median(c, 0) * .72); l = c @ LUMA; l = l / np.median(l); blot = fbm(P, .038, 14); pore = noise(P, .0015, 3); C = np.array([.46, .47, .445]) * (.50 + .50 * l)[:, None] * (1 + .10 * blot[:, None] * [1, .8, .7]); C = C * (1 - smooth(.25, .8, fbm(P, .030, 15))[:, None] * [.16, .22, .13]); H = .00012 * pore + .0005 * np.clip(l - 1, -1, .4); R = .36 + .05 * noise(P, .004, 8) + .06 * blot; n1, n2 = noise(P, .011, 51), noise(P, .0036, 52); q = np.stack([P - x for x in b.eyes]); e3 = np.linalg.norm(q * [.80, 1.05, .6], axis=2); e = e3.min(0); y = P[:, 1] - f[1]; X = np.abs(P[:, 0]); front = P[:, 2] > lip[2] - .050
        # creases, as on fingers: round the eyes and the mouth, across the brow
        m = np.hypot((P[:, 0] - lip[0]) * .62, P[:, 1] - lip[1]); ring = ridged(np.c_[np.arctan2(P[:, 1] - lip[1], P[:, 0]) * .016, m * .30, 0 * m], .0042, 62); brow = ridged(P * [.28, 1, .28] + .002 * n1[:, None], .0060, 63); near_m, near_b = smooth(.040, .018, m) * smooth(.008, .014, m) * front, smooth(.022, .040, y) * front; lids = ridged(P * [.35, 1, .35], .0030, 64) * smooth(.030, .018, e) * smooth(.0105, .0135, e); cr = near_m * smooth(.55, .25, ring) * .8 + near_b * smooth(.50, .22, brow) * .7 + smooth(.55, .25, lids) * smooth(.030, .018, e) * smooth(.0105, .0135, e) * .5; H = H - .00040 * cr; C = C * (1 - .30 * cr)[:, None]
        socket = smooth(.0330, .0150, e + .0042 * n1 + .0016 * n2); rim = smooth(.0165, .0120, e + .0010 * n2); lips = smooth(.0155, .0095, m + .0018 * n1) * front; hole = mouthed(P, N); under = smooth(.0, -.012, y) * smooth(-.040, -.020, y) * smooth(.030, .015, e) * .6; hollow = np.exp(-(((X - .048) / .016) ** 2 + ((y + .055) / .026) ** 2)) * .55; vein = smooth(.90, .99, ridged(P * [1, 1.2, 1] + .002 * n1[:, None], .024, 57)) * .42; run = smooth(.50, .95, noise(P * [1, .05, 1], .0050, 53)) * smooth(-.105, -.020, y) * smooth(.0, -.018, y) * smooth(.036, .016, np.abs(X - .031) * 1.4) * front
        for k, tone in ((vein * .42, [.19, .20, .29]), (hollow, [.20, .20, .22]), (socket * .62, [.110, .062, .080]), (under, [.12, .07, .10]), (rim * .85, [.150, .018, .022]), (lips * .80, [.070, .060, .110]), (run * .62, [.030, .022, .020]), (hole, [.0030, .0012, .0014])): C = C * (1 - k)[:, None] + np.array(tone) * k[:, None]
        # wet hair has stuck to it
        stuck = 0 * m
        for k, (x0, y0, x1, y1, bow) in enumerate(((-.012, .075, -.052, -.066, .012), (.030, .075, .058, -.070, .008), (-.034, .078, -.010, -.098, .012), (.010, .080, .020, .012, -.010))): t = np.clip((y0 - y) / (y0 - y1), 0, 1); at = x0 + (x1 - x0) * t + bow * np.sin(t * np.pi) + .0016 * np.sin(t * 13 + k); d = np.abs(P[:, 0] - at); stuck = np.maximum(stuck, smooth(.0009, .0003, d + .0007 * smooth(.6, 1, t) + .0006 * np.clip(noise(P, .012, 90 + k), 0, 1)) * (y < y0) * (y > y1) * front * (e > .0125))
        C = C * (1 - .93 * stuck)[:, None] + np.array(INK) * .93 * stuck[:, None]; low = smooth(neck[1] + .05, neck[1] - .01, P[:, 1]); C = C * (1 - .45 * low)[:, None]; return H + .0005 * stuck, C, np.clip(R - .10 * lips - .08 * rim + .55 * hole - .05 * stuck, .12, .95), None
    return work


@figure
def bather_form(out):
    """How she is built, height by height, for her gown to hang on: nobody ever sees this."""
    from scipy.spatial import ConvexHull
    b = her(); V = b.V[:13380]; J = b.J; on = b.bone("spine", "clavicle", "pelvis", "thigh", "calf", "foot")[:13380] + b.bone("neck", "head")[:13380] > .55; nk = J["neck_01"][1]; ys = np.arange(nk[1] + .072, .06, -.012); a = np.arange(72) / 72 * 2 * np.pi; U = np.c_[np.sin(a), np.cos(a)]; R, Z = [], []
    only = lambda y: V[on & (np.abs(V[:, 1] - y) < .013) & ((y < nk[1] + .012) | (b.bone("neck", "head")[:13380] > .5))]; zc = gaussian_filter(np.array([(lambda q: (q[:, 2].min() + q[:, 2].max()) / 2)(only(y)) for y in ys]), 2.5, mode="nearest")
    low = np.abs(ys - 1.25).argmin(); zc = np.where(ys < 1.25, zc[low] * .6 + zc[np.abs(ys - .9).argmin()] * .4, zc); zc[:low] += (zc[low] - zc[low - 1]) * smooth(1.40, 1.25, ys[:low])   # a gown hangs straight, whatever the back in it does
    for y, z in zip(ys, zc): q = only(y)[:, [0, 2]] - [0, z]; h = ConvexHull(q).equations; k = h[:, :2] @ U.T; R.append(np.min(np.where(k > 1e-6, -h[:, 2:3] / np.maximum(k, 1e-6), 9), 0))
    from scipy.ndimage import maximum_filter; R = gaussian_filter(maximum_filter(np.array(R), (3, 3), mode=("nearest", "wrap")), (1.2, 1.0), mode=("nearest", "wrap")); arms = {}
    for s in "lr":
        p = [J[f"upperarm_{s}"][1], J[f"lowerarm_{s}"][1], J[f"hand_{s}"][1]]; arms[f"arm_{s}"] = np.stack(p); mine = b.bone(*[f"{k}_{s}" for k in ("upperarm", "lowerarm", "hand")])[:13380] > .6; L = [np.linalg.norm(p[1] - p[0]), np.linalg.norm(p[2] - p[1])]; rr = []
        for t in np.linspace(0, 1, 12): d = t * sum(L); c, x = (p[0] + norm(p[1] - p[0]) * d, norm(p[1] - p[0])) if d < L[0] else (p[1] + norm(p[2] - p[1]) * (d - L[0]), norm(p[2] - p[1])); q = V[mine] - c; near = np.abs(q @ x) < .02; rr.append(np.percentile(np.linalg.norm(q[near] - (q[near] @ x)[:, None] * x, axis=1), 90) if near.sum() > 4 else .04)
        arms[f"rad_{s}"] = np.array(rr)
    np.savez(os.path.join(out, "..", "bather-form.npz"), y=ys, r=R, z=zc, neck=nk[1], **arms); print("neck", nk.round(3), "widest", R.max().round(3), "tall", V[:, 1].max().round(3), "face", b.face.round(3), {k: v.round(3).tolist() for k, v in arms.items() if k.endswith("_l")})
