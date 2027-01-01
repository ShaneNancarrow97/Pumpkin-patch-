"""Everybody who should not be in the wood.

  python people.py MAKEHUMAN_DATA MAKEHUMAN_SYSTEM_ASSETS OUT_DIR NAME...

Each figure is put together from layers: the free body's head, hands and feet
in a starved shape, free clothes that have been slept in underground, and what
is sculpted here (a rotten pumpkin, a sack, hair, a shroud). Every layer is
worked fine first: folds, wrinkles, veins, dirt and holes; then thinned, given
one picture between them, and baked. A body is always dressed: whatever its
clothes cover is removed. Writes NAME.npz for pack.py, with its bones.
"""
import json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
import numpy as np
from PIL import Image
import numba
from scipy.spatial import cKDTree
from human import Human, triangles
from hands import noise, picked, smooth, subdivided
from bake import reset, mesh, normals, thin, unwrap, bake, srgb, linear

DATA = SYSTEM = None
LUMA = np.array([.3, .55, .15])
norm = lambda v: v / np.maximum(1e-9, np.linalg.norm(v, axis=-1, keepdims=True))


def fbm(P, scale, seed=0, octaves=4):
    s, w = np.zeros(len(P)), 0
    for i in range(octaves): s += noise(P, scale / 2 ** i, seed + i * 7) / 2 ** i; w += 1 / 2 ** i
    return s / w


def ridged(P, scale, seed=0): return 1 - np.abs(noise(P + noise(P, scale * 2.3, seed + 3)[:, None] * scale * .5, scale, seed))


class Body:
    """The free body in one shape, with the ride's own set of bones."""
    def __init__(self, mix, tall=1.0, long_arms=1.0):
        h = self.h = Human(DATA); self.V = h.shape(mix) * tall; self.names = list(h.names) + ["jaw"]; J = h.joints(self.V); self.J = {n: [J[n][0], J[n][1].copy(), J[n][2].copy()] for n in h.names}
        rows = json.load(open(f"{DATA}/rigs/standard/rig.default.json")); rows = rows.get("bones", rows)
        def under(b):
            while b:
                if b == "jaw": return True
                b = rows[b]["parent"]
            return False
        lower = h.weights("default", [b for b in rows if under(b)]).sum(1); lower[h.groups["helper-lower-teeth"]] = 1; lower[h.groups["helper-tongue"]] = 1; lower[h.groups["helper-upper-teeth"]] = 0
        W = np.c_[h.W, np.zeros(len(h.W))]; k = self.names.index("head")
        for g in ("helper-lower-teeth", "helper-upper-teeth", "helper-tongue", "helper-l-eye", "helper-r-eye"): W[h.groups[g]] = 0; W[h.groups[g], k] = 1
        lower = np.clip(lower, 0, 1); W[:, -1] = W.sum(1) * lower; W[:, :-1] *= (1 - lower)[:, None]; self.W = W / np.maximum(1e-9, W.sum(1, keepdims=True))
        eye = (self.V[h.groups["helper-l-eye"]].mean(0) + self.V[h.groups["helper-r-eye"]].mean(0)) / 2; self.eyes = [self.V[h.groups[g]].mean(0) for g in ("helper-l-eye", "helper-r-eye")]; head = self.J["head"][1]
        self.J["jaw"] = ["head", np.array([0, eye[1] - .028 * tall, eye[2] - .082 * tall]), eye - [0, .11 * tall, .0]]; self.face = eye
        if long_arms != 1:   # arms drawn out from the shoulder, along themselves
            for s, x in (("_l", 1), ("_r", -1)):
                a, b = self.J["upperarm" + s][1].copy(), self.J["hand" + s][1].copy(); ax = (b - a) / np.linalg.norm(b - a); on = self.W[:, [i for i, n in enumerate(self.names) if n.endswith(s) and n.startswith(("upperarm", "lowerarm", "hand", "thumb", "index", "middle", "ring", "pinky"))]].sum(1)
                reach = np.linalg.norm(b - a) * (long_arms - 1); move = lambda P: np.outer(np.clip((P - a) @ ax / np.linalg.norm(b - a), 0, 1) * reach, ax); self.V = self.V + move(self.V) * on[:, None]
                for n, j in self.J.items():
                    if n.endswith(s) and n.startswith(("lowerarm", "hand", "thumb", "index", "middle", "ring", "pinky", "upperarm")): j[1] = j[1] + move(j[1][None])[0]; j[2] = j[2] + move(j[2][None])[0]

    def bone(self, *starts): return self.W[:, [i for i, n in enumerate(self.names) if n.startswith(starts)]].sum(1)

    def layer(self, keep, name="skin", **more):
        """Faces of the body itself, by a mask over its points."""
        h = self.h; f = keep[h.F].min(1) > .5; Q, T = h.F[f], h.T[f]; used = np.unique(Q); m = np.full(len(self.V), -1); m[used] = np.arange(len(used))
        return {"name": name, "P": self.V[used], "Q": m[Q], "U": h.U, "T": T, "W": self.W[used], **more}

    def part(self, *groups, name="part", **more):
        h = self.h; f = np.isin(h.G, groups); Q, T = h.F[f], h.T[f]; used = np.unique(Q); m = np.full(len(self.V), -1); m[used] = np.arange(len(used))
        return {"name": name, "P": self.V[used], "Q": m[Q], "U": h.U, "T": T, "W": self.W[used], **more}

    def wear(self, kind, item, **more):
        """A free garment laid on this shape: (layer, points of the body it hides)."""
        base = f"{SYSTEM}/{kind}/{item}/{item}"; V, U, F, T = [], [], [], []
        for l in open(base + ".obj"):
            if l.startswith("vt "): U.append([float(x) for x in l.split()[1:3]])
            elif l.startswith("f "): c = [x.split("/") for x in l.split()[1:]]; c = c if len(c) == 4 else c + c[-1:]; F.append([int(x[0]) - 1 for x in c]); T.append([int(x[1]) - 1 for x in c])
        scale, rows, hide, at = [1, 1, 1], [], [], None
        for l in open(base + ".mhclo"):
            t = l.split()
            if not t or t[0].startswith("#"): continue
            if t[0] in ("x_scale", "y_scale", "z_scale"): k = "xyz".index(t[0][0]); scale[k] = abs(self.V[int(t[1]), k] - self.V[int(t[2]), k]) / float(t[3]); continue
            if t[0] in ("verts", "delete_verts"): at = t[0]; continue
            if at == "verts" and t[0].lstrip("-").isdigit(): rows.append([float(x) for x in t] if len(t) > 1 else [float(t[0])] * 3 + [1, 0, 0, 0, 0, 0])
            elif at == "delete_verts" and t[0].isdigit():
                i = 0
                while i < len(t):
                    if i + 2 < len(t) and t[i + 1] == "-": hide += range(int(t[i]), int(t[i + 2]) + 1); i += 3
                    else: hide.append(int(t[i])); i += 1
            else: at = None
        R = np.array([r[:9] for r in rows]); I = R[:, :3].astype(int); w = R[:, 3:6]; P = (self.V[I] * w[..., None]).sum(1) + R[:, 6:9] * scale; W = (self.W[I] * np.abs(w)[..., None]).sum(1); W /= np.maximum(1e-9, W.sum(1, keepdims=True))
        pic = f"{base}_diffuse.png"; return {"name": item, "P": P, "Q": np.array(F), "U": np.array(U), "T": np.array(T), "W": W, "picture": pic, **more}, np.array(sorted(set(hide)), int)


def bare(b, hidden, extra=None):
    """What of the body may be seen at all: head and neck, hands and forearms, feet and shins, and of those only what no garment hides."""
    keep = np.zeros(len(b.V)); keep[:13380] = 1; keep[hidden] = 0; ok = (b.bone("head", "jaw", "neck") > .35) | (b.bone("hand", "thumb", "index", "middle", "ring", "pinky", "lowerarm") > .5) | (b.bone("foot", "ball", "calf") > .5)
    return keep * ok * (extra if extra is not None else 1)


def torn(P, hem, depth, scale, seed):
    """True where cloth has rotted away: ragged from `hem` (0 at the edge, metres away from it)."""
    return hem < depth * (.5 + .8 * fbm(P, scale, seed)) + depth * .5 * noise(P * [1, .12, 1], scale * .3, seed + 5) + depth * .35 * noise(P * [1, .05, 1], .006, seed + 6)


@numba.njit(cache=True)
def atlas(p, F, size):
    """For every point of the picture: the triangle it lies in, and where in it."""
    tri = np.full((size, size), -1, np.int32); bar = np.zeros((size, size, 3), np.float32); best = np.full((size, size), -1e9)
    for t in range(len(F)):
        a, b, c = p[F[t, 0]], p[F[t, 1]], p[F[t, 2]]; d = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])
        if abs(d) < 1e-9: continue
        ea = np.hypot(c[0] - b[0], c[1] - b[1]) / abs(d); eb = np.hypot(c[0] - a[0], c[1] - a[1]) / abs(d); ec = np.hypot(b[0] - a[0], b[1] - a[1]) / abs(d)
        for y in range(max(0, int(min(a[1], b[1], c[1])) - 1), min(size - 1, int(max(a[1], b[1], c[1])) + 2) + 1):
            for x in range(max(0, int(min(a[0], b[0], c[0])) - 1), min(size - 1, int(max(a[0], b[0], c[0])) + 2) + 1):
                v = ((x - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (y - a[1])) / d; w = ((b[0] - a[0]) * (y - a[1]) - (x - a[0]) * (b[1] - a[1])) / d; u = 1 - v - w; q = min(u / ea, v / eb, w / ec)   # how far inside, in points
                if q > -.9 and q > best[y, x]: best[y, x] = q; tri[y, x] = t; s = max(u, 0.) + max(v, 0.) + max(w, 0.); bar[y, x, 0] = max(u, 0.) / s; bar[y, x, 1] = max(v, 0.) / s; bar[y, x, 2] = max(w, 0.) / s
    return tri, bar


BAND, KINDS = 1 / 8, 6


def strands(size, tint, rough, seed=1):
    """Six locks side by side, root to tip along the picture: (rows, columns, colour, relief, roughness); 1 where there is no hair."""
    h = int(size * BAND); y, x = np.mgrid[0:h, 0:size]; y, x = y.ravel(), x.ravel(); v = (y + .5) / h * KINDS; k = np.floor(v); s, t = v - k, (x + .5) / size; at = np.c_[s * 7 + .5 * noise(np.c_[k * 9, t * 3, 0 * t], 1, seed) + k * 40, t * 1.6, 0 * t]; H = noise(at * [1, 1, 1], .55, seed + 1) * .6 + noise(at * [1, 1.5, 1], .22, seed + 2) * .55; e = .5 * noise(at * [1, 0, 1] + [0, 3, 0], .42, seed + 3) + .5; gone = (t > .60 + .42 * e) | (np.abs(s - .5) > .46 - .16 * smooth(.35, 1, t) - .05 * e) | ((t > .12) & (H < -.56 + .30 * t))
    step = KINDS * 7 / h; G = H.reshape(h, size); sy = np.gradient(G, axis=0).ravel() / step * .16; C = np.clip(np.array(tint) * (1 + .75 * H + .3 * noise(at, 1.7, seed + 5))[:, None], 0, 1); M = np.stack([0 * sy, -sy, np.ones(len(sy))], 1); return y, x, C, norm(M) * .5 + .5, np.where(gone, 1.0, np.clip(rough + .10 * H, .1, .92))


def near(tree, P, N, k=3):
    d, i = tree.query(np.c_[P, N * .03], k, workers=int(os.environ.get("THREADS", "4"))); w = 1 / (d + 1e-5) ** 2; return i, (w / w.sum(1, keepdims=True))[..., None]


def flattened(lows, layers, P, F, dense, size):
    """The picture shared out by cutout.py: "uv" on a layer is where its corners lie, and which of its pieces each triangle is in."""
    from cutout import opened, shared
    c, k, at = [], [], 0
    for a, l in zip(lows, layers): u, own = l["uv"] if "uv" in l else opened(a[0], a[1], normals(a[0], a[1])); c.append(u); k.append(own + at); at = k[-1].max() + 1
    o, f, uv, sharp = shared(P, F, np.concatenate(c), np.concatenate(k), dense, size); print("pixels to a centimetre:", {l["name"]: round(float(sharp * np.mean(a[3])), 1) for l, a in zip(layers, lows)}, "pieces", at); return o, f, uv


def build(name, b, layers, out, size=1024, extra=None, far=None, mid=None):
    """Work every layer, thin it, and paint them all into one picture, point by point: each point of it knows
    its place on the figure, so nothing is thrown at anything and nothing can miss. `far` is how many triangles
    are left of it at a distance; a layer with "close" set is not there at all from afar (hairs), and one with "N" brings its own normals.
    `mid` (triangles, every how many hairs, how much wider) makes a third, for what there is a crowd of."""
    reset(); lows, fine = [], []; names = list(b.names); J = dict(b.J)
    for n, (par, at) in (extra or {}).items(): names.append(n); J[n] = [par, np.asarray(at, float), None]
    B = len(names)
    locks_ = [l for l in layers if l.get("strip")]; layers = [l for l in layers if not l.get("strip")]
    for i, l in enumerate(layers):
        P, Q, W = l["P"], l["Q"], l["W"]; W = np.c_[W, np.zeros((len(W), B - W.shape[1]))] if W.shape[1] < B else W; U, T = l.get("U"), l.get("T")
        if U is None: U, T = np.zeros((1, 2)), np.zeros_like(Q)
        if l.get("tris"): hp, hf, hw = P, Q, W; base = l.get("low") or (P, Q, W)   # "low": somebody has already made it plainer
        else:
            hp, hq, hu, hw = subdivided(P, Q, U, T, W, l.get("fine", 2)); hf = triangles(hq); p1, q1, _, w1 = subdivided(P, Q, U, T, W, 1) if l.get("count", 9e9) > 2 * len(Q) else (P, Q, None, W); base = (p1, triangles(q1), w1)
        tint = None
        if l.get("picture") and not l.get("tris"):
            img = linear(np.asarray(Image.open(l["picture"]).convert("RGB")).astype(float) / 255); c = picked(img, hu); s = np.zeros((len(hp), 3)); k = np.zeros(len(hp)); np.add.at(s, hq.ravel(), c); np.add.at(k, hq.ravel(), 1); tint = s / np.maximum(k, 1)[:, None]
        N = l["N"] if "N" in l else normals(hp, hf); tree = cKDTree(np.c_[hp, N * .03]); H, _, _, gone = l["work"](hp, N, tint, hw, names)
        less = bool(l.get("count")) and len(base[1]) > l["count"]; lp, lf = thin(base[0], base[1], l["count"]) if less else (base[0], base[1]); ln = normals(lp, lf); k, q = near(tree, lp, ln); lw = base[2] if l.get("tris") and not less else (hw[k] * q).sum(1)
        if l.get("snap", True): lp = lp + ln * ((hp[k] * q).sum(1) - lp + (N[k] * H[k][..., None] * q).sum(1) * 1 * np.ones(3) * ln).sum(1, keepdims=True).clip(-.02, .02)
        if gone is not None:
            stays = ~((gone[k].all(1))[lf].all(1)); lf = lf[stays]
            if "uv" in l: l["uv"] = tuple(x[stays] for x in l["uv"])
        used = np.unique(lf); m = np.full(len(lp), -1); m[used] = np.arange(len(used)); lp, lf, lw = lp[used], m[lf], lw[used]
        lows.append((lp, lf, lw, l["dense"](lp) if callable(l.get("dense")) else l.get("dense", 1), np.array([i * 8., 0, 0]), l["glow"](lp) if callable(l.get("glow")) else np.full(len(lp), l.get("glow", 0)))); fine.append((tree, N, tint))
    P = np.concatenate([a[0] for a in lows]); W = np.concatenate([a[2] for a in lows]); off = np.concatenate([np.repeat(a[4][None], len(a[0]), 0) for a in lows]); dense = np.concatenate([np.zeros(len(a[0])) + a[3] for a in lows]); starts = np.cumsum([0] + [len(a[0]) for a in lows]); F = np.concatenate([a[1] + s for a, s in zip(lows, starts)]); N = np.concatenate([l["N"] if "N" in l else normals(a[0], a[1]) for a, l in zip(lows, layers)]); G = np.concatenate([a[5] for a in lows]); whose = np.repeat(np.arange(len(lows)), [len(a[0]) for a in lows])
    o, f, uv = flattened(lows, layers, P, F, dense, size) if any("uv" in l for l in layers) else unwrap(P * dense[:, None] + off, F, size, 4); w = W[o]; uv[:, 1] = BAND + .004 + uv[:, 1] * (1 - BAND - .004) if locks_ else uv[:, 1]; tri, bar = atlas(uv * size - .5, f, size); ys, xs = np.nonzero(tri >= 0); t = f[tri[ys, xs]]; q = bar[ys, xs].astype(float)[..., None]
    at = (P[o][t] * q).sum(1); nn = norm((N[o][t] * q).sum(1)); ww = (w[t] * q).sum(1); own = whose[o[t[:, 0]]]; e1, e2 = P[o][f[:, 1]] - P[o][f[:, 0]], P[o][f[:, 2]] - P[o][f[:, 0]]; u1, u2 = uv[f[:, 1]] - uv[f[:, 0]], uv[f[:, 2]] - uv[f[:, 0]]; det = u1[:, 0] * u2[:, 1] - u2[:, 0] * u1[:, 1]; det = np.where(np.abs(det) < 1e-12, 1e-12, det)[:, None]
    du = ((e1 * u2[:, 1:] - e2 * u1[:, 1:]) / det)[tri[ys, xs]]; dv = ((e2 * u1[:, :1] - e1 * u2[:, :1]) / det)[tri[ys, xs]]; tx = norm(du - nn * (du * nn).sum(1, keepdims=True)); ty = norm(dv - nn * (dv * nn).sum(1, keepdims=True)); H, C, R, M = np.zeros(len(at)), np.zeros((len(at), 3)), np.zeros(len(at)), nn.copy()
    for i, l in enumerate(layers):
        k = np.nonzero(own == i)[0]
        if not len(k): continue
        tree, hn, tint = fine[i]; j, v = near(tree, at[k], nn[k]); M[k] = norm((hn[j] * v).sum(1)); H[k], C[k], R[k], cut = l["work"](at[k], M[k], None if tint is None else (tint[j] * v).sum(1), ww[k], names); R[k] = np.where(cut, 1.0, np.minimum(R[k], .92)) if cut is not None else np.minimum(R[k], .92)
    # the fine relief, as slopes across the picture
    grid = np.full((size, size), -1); grid[ys, xs] = np.arange(len(ys))
    def slope(dy, dx):
        a, c = grid[np.clip(ys + dy, 0, size - 1), np.clip(xs + dx, 0, size - 1)], grid[np.clip(ys - dy, 0, size - 1), np.clip(xs - dx, 0, size - 1)]; a, c = np.where(a < 0, np.arange(len(ys)), a), np.where(c < 0, np.arange(len(ys)), c); d = np.linalg.norm(at[a] - at[c], axis=1); step = np.median(d[d > 0]); return np.where((d > 1e-6) & (d < 5 * step), (H[a] - H[c]) / np.maximum(d, .3 * step), 0)
    M = norm(M - tx * np.clip(slope(0, 1), -1.6, 1.6)[:, None] - ty * np.clip(slope(1, 0), -1.6, 1.6)[:, None]); M = np.stack([(M * tx).sum(1), (M * ty).sum(1), np.maximum(.08, (M * nn).sum(1))], 1); M = norm(M) * .5 + .5
    solid = mesh("solid", P[o], f, UV=uv, N=N[o]); half = max(512, size // 2); ao = bake(solid, [], half, ao=40, what=("ao",))["ao"][::-1, :, 0][ys * half // size, xs * half // size]; C = srgb(np.clip(C, 0, 1) * (.3 + .7 * ao)[:, None])
    P, N, G = P[o], N[o], G[o]; tris = f; seen = f[~np.array([bool(l.get("close")) for l in layers])[whose[o[f[:, 0]]]]]; used = np.unique(seen); m = np.full(len(P), -1); m[used] = np.arange(len(used)); plain_ = (P[used], N[used], uv[used], m[seen])
    for l in locks_:
        y, x, c, m, q = strands(size, l["tint"], l["rough"]); grid[:int(size * BAND)] = -1; grid[y, x] = len(ys) + np.arange(len(y)); ys, xs = np.r_[ys, y], np.r_[xs, x]; C = np.concatenate([C, srgb(c)]); M = np.concatenate([M, m]); R = np.r_[R, q]; tris = np.concatenate([tris, l["Q"] + len(P)]); lw = np.c_[l["W"], np.zeros((len(l["P"]), B - l["W"].shape[1]))]
        P, N, w, G = np.concatenate([P, l["P"]]), np.concatenate([N, normals(l["P"], l["Q"])]), np.concatenate([w, lw]), np.r_[G, np.zeros(len(l["P"]))]; uv = np.concatenate([uv, np.c_[l["UV"][:, 0] * .996 + .002, (l["UV"][:, 1] + l["kind"]) / KINDS * BAND]])
    from scipy.ndimage import distance_transform_edt
    back = distance_transform_edt(grid < 0, return_distances=False, return_indices=True); fill = grid[back[0], back[1]][::-1]; whole = lambda x: (np.clip(x[fill], 0, 1) * 255 + .5).astype(np.uint8)
    order = np.argsort(-w, 1)[:, :4]; ww = np.take_along_axis(w, order, 1); ww /= np.maximum(1e-9, ww.sum(1, keepdims=True)); iw = np.floor(ww * 255 + .5).astype(int); iw[:, 0] += 255 - iw.sum(1)
    used = sorted({int(x) for x in np.unique(order[iw > 0])}); need = set(used) | {names.index(n) for n in (extra or {})}
    for k in list(need):
        p = J[names[k]][0]
        while p: need.add(names.index(p)); p = J[p][0]
    need = sorted(need, key=lambda k: (len(chain(J, names[k])), k)); back = np.full(B, 0); back[need] = np.arange(len(need))
    def level(P, N, uv, f, J, W, G): return dict(P=P, N=N, U=np.c_[uv[:, 0], 1 - uv[:, 1]], F=f, J=J, W=W, C=np.c_[np.full((len(P), 3), 255), np.round(G * 255)].astype(np.uint8))
    from scan import far_level
    bj, bw = back[order].astype(np.uint8), np.clip(iw, 0, 255).astype(np.uint8); L = {"near": level(P, N, uv, tris, bj, bw, G)}; q = far_level(dict(zip("PNUF", plain_)), far or (1500 if locks_ else 1700)); k = cKDTree(np.c_[P, N * .02]).query(np.c_[q["P"], q["N"] * .02])[1]; part = [(q["P"], q["N"], q["U"], q["F"], bj[k], bw[k], G[k])]
    for l in locks_:   # from afar every third lock, and those a little fuller
        m = np.nonzero(l["who"] % 3 == 0)[0]; at0 = len(P) - len(l["P"]); mm = np.full(len(l["P"]), -1); mm[m] = np.arange(len(m)); lf = mm[l["Q"]]; part.append((l["P"][m], N[at0 + m], uv[at0 + m], lf[lf.min(1) >= 0], bj[at0 + m], bw[at0 + m], G[at0 + m]))
    shift = np.cumsum([0] + [len(a[0]) for a in part]); L["far"] = level(*[np.concatenate([a[i] + (shift[n] if i == 3 else 0) for n, a in enumerate(part)]) for i in range(7)])
    if mid:   # a thinner shell, half of what stands on it, and a few of the hairs, each doing the work of several
        from scipy.sparse import coo_matrix
        from scipy.sparse.csgraph import connected_components
        q = far_level(dict(zip("PNUF", plain_)), mid[0]); k = cKDTree(np.c_[P, N * .02]).query(np.c_[q["P"], q["N"] * .02])[1]; part = [(q["P"], q["N"], q["U"], q["F"], bj[k], bw[k], G[k])]
        small = f[np.array([bool(l.get("close")) for l in layers])[whose[o[f[:, 0]]]]]; g = o[small]; e = np.r_[g[:, :2], g[:, 1:]]; n = o.max() + 1; _, own_ = np.unique(connected_components(coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), shape=(n, n)), directed=False)[1][g[:, 0]], return_inverse=True); one = np.bincount(own_)[own_] == 1
        rank = np.empty(own_.max() + 1, int); alone = np.bincount(own_) == 1; rank[alone] = np.arange(alone.sum()); rank[~alone] = np.arange((~alone).sum()); keep = np.where(one, rank[own_] % mid[1] == 0, rank[own_] % 2 == 0); kept = small[keep]; used_ = np.unique(kept); m = np.full(len(P), -1); m[used_] = np.arange(len(used_)); wider = P.copy(); h = small[keep & one]; c = (P[h[:, 0]] + P[h[:, 1]]) / 2
        for i in (0, 1): wider[h[:, i]] = c + (P[h[:, i]] - c) * mid[2]
        part.append((wider[used_], N[used_], uv[used_], m[kept], bj[used_], bw[used_], G[used_])); shift = np.cumsum([0] + [len(a[0]) for a in part]); L["mid"] = level(*[np.concatenate([a[i] + (shift[n] if i == 3 else 0) for n, a in enumerate(part)]) for i in range(7)])
    meta = {"bones": [[names[k], int(back[names.index(J[names[k]][0])]) if J[names[k]][0] else -1, np.round(J[names[k]][1], 4).tolist()] for k in need], "ends": {n: np.round(J[n][2], 4).tolist() for n in ("head", "hand_l", "hand_r", "middle_03_l", "middle_03_r", "ball_l", "ball_r", "jaw") if n in J and J[n][2] is not None}, "eyes": [np.round(e, 4).tolist() for e in b.eyes]}
    d = {f"{k}.{a}": v for k, l in L.items() for a, v in l.items()}; d["meta"] = json.dumps(meta); d["pic.colour"] = whole(C); d["pic.normal"] = whole(M); d["pic.rough"] = whole(R)
    np.savez_compressed(f"{out}/{name}.npz", **d); print(name, {l["name"]: len(a[1]) for l, a in zip(layers, lows)}, {k: (len(l["P"]), len(l["F"])) for k, l in L.items()}, len(need), "bones", "tall", round(float(P[:, 1].max()), 2), "cut", round(float((R > .97).mean()), 3))


def chain(J, n):
    c = []
    while n: c.append(n); n = J[n][0]
    return c


# ---- how each stuff is worked: (points, normals, picture's colour, weights, bone names) -> height, colour, roughness, gone ----
def dead_skin(b, tint=(.62, .66, .58), keep=.3, dark=1.0, eyes=True, wet=.42, veins=1.0):
    """Skin with nothing under it: sunk eyes, veins, blotches, earth in the creases."""
    def work(P, N, c, W, names):
        l = c @ LUMA; g = l[:, None]; c = g + (c - g) * keep; c = c * np.array(tint) * 1.12; H = np.clip((l - l.mean()) * .012, -.0014, .0011)
        e = np.min([np.linalg.norm((P - x) * [.86, 1, .8], axis=1) for x in b.eyes], 0); sock = np.exp(-(e / .021) ** 2); H -= .0045 * np.exp(-((e - .017) / .010) ** 2) * (e > .0125)
        if eyes: c = c * (1 - .86 * dark * sock)[:, None] + np.array([.05, .012, .012]) * .4 * sock[:, None]
        v = smooth(.93, .985, ridged(P, .021, 5)) * smooth(-.2, .4, fbm(P, .06, 9)); v = v * veins; c = c * (1 - .5 * v)[:, None] + np.array([.03, .02, .05]) * .4 * v[:, None]; H += .0007 * v
        blot = smooth(.1, .75, fbm(P, .045, 14)); c = c * (1 - blot[:, None] * [.32, .42, .38]); wr = ridged(P * [1, 2.6, 1], .011, 22); H += .0009 * (wr - .6) * smooth(.35, .8, b_near(P, b)); c *= (1 - .22 * smooth(.75, .55, wr))[:, None]
        earth = smooth(.2, .8, fbm(P, .03, 31) + .35 * smooth(-.2, -.9, N[:, 1])); c = c * (1 - .55 * earth[:, None]) + np.array([.018, .012, .007]) * .55 * earth[:, None]; H += .00025 * noise(P, .0013, 3)
        return H, np.clip(c, 0, 1), np.clip(wet + .22 * earth + .06 * noise(P, .004, 8) - .1 * sock, .16, .9), None
    return work


def b_near(P, b): return np.exp(-(np.linalg.norm(P - b.face - [0, -.03, -.01], axis=1) / .16) ** 2)


def old_cloth(tint=(.5, .5, .5), keep=.4, hem=None, tear=.16, seed=1, mud=.55, fold=.004, moth=.82, pattern=None, lift=1.0):
    """Clothes that have been buried in: faded, stiff with mud from the ground up, rotted at the hems."""
    def work(P, N, c, W, names):
        c = np.full((len(P), 3), .35) if c is None else c; l = c @ LUMA; g = l[:, None]; c = (g + (c - g) * keep) * np.array(tint) * lift
        if pattern is not None: c = pattern(P, N, c)
        H = np.clip((l - l.mean()) * .006, -.0012, .0012); f = ridged(P * [1, .45, 1], .085, seed) ** 2; H += fold * (f - .35) + fold * .45 * (ridged(P * [1, .7, 1], .034, seed + 4) - .5); c *= (.72 + .5 * f)[:, None]
        low = smooth(mud, .02, P[:, 1] + .16 * fbm(P, .12, seed + 2)); spot = smooth(.15, .8, fbm(P, .09, seed + 8)); dirt = np.clip(low + .5 * spot, 0, 1); c = c * (1 - .72 * dirt[:, None]) + np.array([.042, .027, .015]) * .72 * dirt[:, None]; pale = smooth(.35, .9, fbm(P, .055, seed + 17)); c = c + np.array([.07, .075, .06]) * .5 * pale[:, None]
        gone = fbm(P, .04, seed + 21, 3) * .5 + .5 + .035 * noise(P * [1, .3, 1], .005, seed + 25) + .02 * noise(P * [.3, 1, .3], .004, seed + 26) > moth + .01
        if hem is not None: gone |= torn(P, hem(P), tear, .07, seed + 11)
        H += .0003 * noise(P, .0021, seed); return H, np.clip(c, 0, 1), np.clip(.86 - .25 * low + .08 * noise(P, .02, seed + 6), .35, 1), gone
    return work


def plain(colour, rough, spot=.2, seed=0):
    return lambda P, N, c, W, names: (np.zeros(len(P)), np.clip(np.array(colour) * (1 + spot * fbm(P, .02, seed))[:, None], 0, 1), np.full(len(P), rough), None)


def mouth_parts(b, count=520):
    """Teeth gone brown, a dark tongue."""
    def teeth(P, N, c, W, names): r = fbm(P, .008, 3); y = smooth(-.2, .8, r); return np.zeros(len(P)), np.array([.3, .25, .15]) * (1 - .75 * y)[:, None] + np.array([.03, .015, .01]) * .7 * y[:, None], np.full(len(P), .3), None
    return [b.part("helper-upper-teeth", "helper-lower-teeth", name="teeth", work=teeth, fine=2, count=count, dense=2.5, snap=False), b.part("helper-tongue", name="tongue", work=plain((.07, .015, .018), .3), fine=2, count=160, dense=1.5, snap=False)]


FIGURES = {}


def figure(f): FIGURES[f.__name__.replace("_", "-")] = f; return f


for f_ in ("figures.py", "household.py", "stand.py", "bather.py", "uninvited.py"): exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), f_)).read())   # the wood's, and the house's


if __name__ == "__main__":
    DATA, SYSTEM, out = sys.argv[1:4]
    for n in sys.argv[4:]: FIGURES[n](out)
