"""The hands you see the ride with, and hold on with.

  python hands.py MAKEHUMAN_DATA SKINS_DIR OUT_DIR

One left hand and half its forearm, in two builds that share their triangles, so
that the ride can wear either; the right hand is its mirror. The free body's own
hand is smooth and its skin picture small, so tendons, knuckles, creases, veins,
pores and nails are worked onto a copy of it half a million faces strong and
baked down from there. Writes hands.npz for pack.py.
"""
import json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
import numba
import numpy as np
from PIL import Image
from scipy.spatial import cKDTree
from human import Human, triangles
from bake import reset, mesh, normals, unwrap, bake, srgb, linear

SIDE = "_l"
FINGERS = ("thumb", "index", "middle", "ring", "pinky")
BONES = ["lowerarm", "hand"] + [f"{f}_0{i}" for f in FINGERS for i in (1, 2, 3)]
BUILDS = {
    "f": {"macrodetails/caucasian-female-young": 1, "macrodetails/universal-female-young-minmuscle-averageweight": .7, "macrodetails/universal-female-young-minmuscle-minweight": .5, "hands/l-hand-fingers-length-incr": .35, "hands/l-hand-fingers-diameter-decr": .35},
    "m": {"macrodetails/caucasian-male-young": 1, "macrodetails/universal-male-young-averagemuscle-averageweight": .6, "macrodetails/universal-male-young-averagemuscle-minweight": .6, "hands/l-hand-scale-incr": .15},
}


def smooth(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)


@numba.njit(cache=True)
def lattice(q, seed):
    out = np.empty(len(q))
    for n in range(len(q)):
        ix, iy, iz = np.floor(q[n, 0]), np.floor(q[n, 1]), np.floor(q[n, 2]); fx, fy, fz = q[n, 0] - ix, q[n, 1] - iy, q[n, 2] - iz; fx, fy, fz = fx * fx * (3 - 2 * fx), fy * fy * (3 - 2 * fy), fz * fz * (3 - 2 * fz); s = 0.
        for c in range(8):
            a, b, e = c & 1, c >> 1 & 1, c >> 2 & 1; h = ((np.int64(ix) + a) * 73856093 ^ (np.int64(iy) + b) * 19349663 ^ (np.int64(iz) + e) * 83492791 ^ seed * 2654435761) & 0xffffffff
            h = (h ^ h >> 13) * 1274126177 & 0xffffffff; s += (((h ^ h >> 16) & 0xffff) / 65535 * 2 - 1) * (fx if a else 1 - fx) * (fy if b else 1 - fy) * (fz if e else 1 - fz)
        out[n] = s
    return out


def noise(P, scale, seed=0):
    """Repeatable value noise in space, -1 to 1."""
    return lattice(np.ascontiguousarray(np.asarray(P, float) / scale + seed * 17.31), int(seed))


def subdivided(P, Q, U, T, W, level):
    """Catmull-Clark, with texture places and weights carried along: P, quads, uv a corner, W."""
    me = bpy.data.meshes.new("q"); me.from_pydata(P.tolist(), [], Q.tolist()); me.uv_layers.new(name="uv").data.foreach_set("uv", U[T].astype(np.float32).ravel()); o = bpy.data.objects.new("q", me); bpy.context.scene.collection.objects.link(o)
    for b in range(W.shape[1]):
        a = me.attributes.new(f"w{b}", "FLOAT", "POINT"); a.data.foreach_set("value", W[:, b].astype(np.float32))
    s = o.modifiers.new("s", "SUBSURF"); s.levels = s.render_levels = level; s.boundary_smooth = "PRESERVE_CORNERS"; s.uv_smooth = "PRESERVE_BOUNDARIES"
    e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()); m = e.to_mesh(); n = len(m.vertices)
    p = np.empty(n * 3, np.float32); m.vertices.foreach_get("co", p); q = np.empty(len(m.loops), np.int32); m.loops.foreach_get("vertex_index", q); u = np.empty(len(m.loops) * 2, np.float32); m.uv_layers[0].data.foreach_get("uv", u); w = np.empty((n, W.shape[1]), np.float32)
    for b in range(W.shape[1]): v = np.empty(n, np.float32); m.attributes[f"w{b}"].data.foreach_get("value", v); w[:, b] = v
    e.to_mesh_clear(); bpy.data.objects.remove(o); return p.reshape(-1, 3).astype(float), q.reshape(-1, 4), u.reshape(-1, 2).astype(float), w


def picked(img, uv):
    """A picture's colours at these places (v counted from the bottom), smoothly between its points."""
    h, w = img.shape[:2]; x = np.clip(uv[:, 0] * w - .5, 0, w - 1.001); y = np.clip((1 - uv[:, 1]) * h - .5, 0, h - 1.001); i, j = x.astype(int), y.astype(int); a, b = (x - i)[:, None], (y - j)[:, None]
    return (img[j, i] * (1 - a) + img[j, i + 1] * a) * (1 - b) + (img[j + 1, i] * (1 - a) + img[j + 1, i + 1] * a) * b


def corner_mean(n, Q, x):
    """Values at the corners, gathered to the points."""
    s = np.zeros((n, x.shape[1])); c = np.zeros(n); np.add.at(s, Q.ravel(), x); np.add.at(c, Q.ravel(), 1); return s / np.maximum(c, 1)[:, None]


def frame(J):
    """The hand's own directions: along the fingers, out of its back, towards the thumb."""
    wrist = J["hand"][1]; along = J["middle_01"][1] - wrist; along /= np.linalg.norm(along); across = J["index_01"][1] - J["pinky_01"][1]; across -= along * (across @ along); across /= np.linalg.norm(across); back = np.cross(along, across)
    if back @ (J["thumb_03"][2] - wrist) > 0: back = -back   # the thumb lies on the palm's side
    return wrist, along, across, back


def worked(P, Q, W, J, skin, nail):
    """The height added to each point, its colour and how rough it is."""
    N = normals(P, triangles(Q)); wrist, along, across, back = frame(J); d = P - wrist; run = d @ along; dors = smooth(-.1, .55, N @ back); palm = smooth(.05, .6, -(N @ back)); H = np.zeros(len(P)); red = np.zeros(len(P)); blue = np.zeros(len(P)); crease = np.zeros(len(P))
    own = np.argmax(W, 1)
    for f in FINGERS:
        j = [J[f"{f}_0{i}"][1] for i in (1, 2, 3)] + [J[f"{f}_03"][2]]; mine = W[:, [BONES.index(f"{f}_0{i}") for i in (1, 2, 3)]].sum(1); fb = back if f != "thumb" else np.cross(np.cross(j[1] - j[0], back), j[1] - j[0]); fb = fb / np.linalg.norm(fb); up = smooth(-.05, .5, N @ fb); low = smooth(0, .5, -(N @ fb))
        if f != "thumb":
            # the tendon from wrist to knuckle, standing out as it does in a frightened hand
            a, b = wrist + across * (.012 - .008 * FINGERS.index(f)) * 1.1, j[0]; v = b - a; L = np.linalg.norm(v); v /= L; t = (P - a) @ v; e = P - a - np.outer(t, v); e -= np.outer(e @ back, back); r = np.linalg.norm(e, axis=1)
            H += .00105 * np.exp(-(r / .0021) ** 2) * dors * smooth(.012, .035, t) * smooth(L + .004, L - .012, t); H -= .0005 * np.exp(-((r - .0062) / .0026) ** 2) * dors * smooth(.02, .05, t) * smooth(L, L - .02, t)
        for i in range(3):
            if i == 0 and f == "thumb": continue
            k = j[i]; ax = j[i + 1] - k; ax /= np.linalg.norm(ax); t = (P - k) @ ax; near = np.exp(-(t / [.0085, .0062, .0045][i]) ** 2); on = mine if i else np.clip(mine * 2 + W[:, 1] * .8, 0, 1)
            lat = P - k; lat = lat - np.outer(lat @ ax, ax) - np.outer(lat @ fb, fb); lat = np.linalg.norm(lat, axis=1); mid = np.exp(-(lat / [.0075, .0062, .005][i]) ** 2)
            H += [.0014, .0007, .0003][i] * near * mid * up * on; red += [.75, .8, .4][i] * near * up * on
            if i:
                bend = noise(P, .004, i) * .0006; wave = np.cos((t + bend) / (.00155 if i == 1 else .00125) * np.pi) ** 6; g = np.exp(-(t / (.0052 if i == 1 else .0034)) ** 2) * up * on * mid ** .5; H -= .00034 * wave * g; crease += wave * g
            for o in ((0,) if i == 2 else (-.0011, .0013) if i == 1 else (.0135,)):
                g = np.exp(-((t - o + noise(P, .006, 9) * .0005) / .00055) ** 2) * low * mine; H -= .00042 * g; crease += g * .8
        tip = smooth(.012, 0, np.linalg.norm(P - j[3], axis=1)); red += .5 * tip
    # veins, from the wrist to the hollows between the knuckles
    k = [J[f"{f}_01"][1] for f in FINGERS[1:]]; rng = np.random.default_rng(3); V = np.full(len(P), 1.)
    for a, b in (((.013, -.03), (k[0] * .45 + k[1] * .55)), ((-.002, -.05), (k[1] * .5 + k[2] * .5)), ((-.013, -.03), (k[2] * .5 + k[3] * .5)), ((.004, .012), (k[0] * .75 + k[1] * .25))):
        s = wrist + across * a[0] + along * a[1]; path = np.array([s + (b - along * .014 - s) * t + across * (.0045 * np.sin(t * 7 + a[0] * 400) * np.sin(t * np.pi)) for t in np.linspace(0, 1, 500)]); path += back * .012; q = P - np.outer((P - wrist) @ back, back); c = path - np.outer((path - wrist) @ back, back); V = np.minimum(V, cKDTree(c).query(q)[0])
    vein = np.exp(-(V / .0017) ** 2) * dors * (.55 + .45 * noise(P, .014, 21)); H += .00058 * vein; blue += .7 * vein
    # the lines of the palm, and skin that is never smooth
    for off, bow in ((.052, .018), (.066, .012), (.03, -.05)):
        x = d @ across; g = np.exp(-((run - off - bow * np.sin((x + .03) * 30) * .3) / .0008) ** 2) * palm * (np.abs(x) < .035) * smooth(.02, .035, run); H -= .0005 * g; crease += g
    lum = skin @ [.3, .55, .15]; H += np.clip((lum - lum.mean()) * .0016, -.0004, .0004); pores = noise(P, .0011, 4) * .5 + noise(P, .00055, 5) * .5; H += .000075 * pores + .00012 * noise(P, .0032, 6)
    # nails: smooth, a little proud at the sides, dirt at the end of them
    nail = np.clip(nail, 0, 1); H = H * (1 - nail) + nail * .00015
    c = skin.copy(); g = (c @ [.3, .55, .15])[:, None]; c = g + (c - g) * .86; c = c * (1 + np.outer(np.clip(red, 0, 1), [.12, -.16, -.13])); c = c * (1 - np.outer(np.clip(blue, 0, 1), [.24, .1, .02])); c *= (1 - .2 * np.clip(crease, 0, 1) * (1 - nail))[:, None]
    c *= (1 + .07 * noise(P, .009, 7) + .05 * noise(P, .0021, 8))[:, None]
    grime = smooth(.25, .85, noise(P, .017, 11) * .6 + noise(P, .005, 12) * .5) * .5 + .22 * np.clip(crease, 0, 1); c = c * (1 - .5 * grime[:, None]) + np.array([.03, .02, .013]) * .5 * grime[:, None]
    end = np.zeros(len(P))
    for f in FINGERS: j2, j3 = J[f"{f}_03"][1], J[f"{f}_03"][2]; ax = (j3 - j2) / np.linalg.norm(j3 - j2); m = W[:, BONES.index(f"{f}_03")] > .5; end[m] = np.maximum(end[m], ((P - j2) @ ax)[m] / np.linalg.norm(j3 - j2))
    n = nail[:, None]; tip = smooth(1.0, 1.12, end)[:, None]; c = c * (1 - n) + n * (np.array([.58, .33, .27]) * (1 - tip) + np.array([.5, .43, .34]) * tip) * (1 - .3 * smooth(.3, .8, noise(P, .003, 13)))[:, None]
    rough = np.clip(.5 + .1 * pores - .12 * red + .12 * grime, .3, .8) * (1 - nail) + .26 * nail
    return H, np.clip(c, 0, 1), rough


def coloured(name):
    """A material that shows a mesh's own point colours and roughness."""
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; b = nt.nodes["Principled BSDF"]
    a = nt.nodes.new("ShaderNodeAttribute"); a.attribute_name = "col"; nt.links.new(a.outputs["Color"], b.inputs["Base Color"]); r = nt.nodes.new("ShaderNodeAttribute"); r.attribute_name = "rgh"; nt.links.new(r.outputs["Fac"], b.inputs["Roughness"]); return m


def paint(o, C, R):
    a = o.data.attributes.new("col", "FLOAT_COLOR", "POINT"); a.data.foreach_set("color", np.c_[C, np.ones(len(C))].astype(np.float32).ravel()); b = o.data.attributes.new("rgh", "FLOAT", "POINT"); b.data.foreach_set("value", R.astype(np.float32))


def lighter(d, count=2600):
    """For hands that are not yours: each build again with a fifth of the triangles, in the same picture."""
    from scan import far_level
    for key in BUILDS:
        l = {a: np.asarray(d[f"{key}.{a}"]) for a in "PNUF"}; q = far_level(l, count); k = cKDTree(l["P"]).query(q["P"])[1]
        for a in "PNUF": d[f"{key}far.{a}"] = q[a]
        for a in "JW": d[f"{key}far.{a}"] = np.asarray(d[f"{key}.{a}"])[k]


def make(data, skins, out, size=1024):
    h = Human(data); names = [b + SIDE for b in BONES]; W0 = h.W[:, [h.names.index(n) for n in names]]; body = h.G == "body"; made = {}
    keep = body & (W0[h.F].sum(2).min(1) > .5); nailpic = np.asarray(Image.open(f"{data}/textures/mpfb_fingernails.jpg").convert("L").resize((2048, 2048))).astype(float) / 255
    for key, mix in BUILDS.items():
        V = h.shape(mix); J = {b: h.joints(V)[b + SIDE] for b in BONES}; wrist = J["hand"][1]; elbow = J["lowerarm"][1]; ax = (wrist - elbow) / np.linalg.norm(wrist - elbow)
        if key == "f": keep &= ((V[h.F].mean(1) - wrist) @ ax) > -.115
        Q, T = h.F[keep], h.T[keep]; used = np.unique(Q); m = np.full(len(V), -1); m[used] = np.arange(len(used)); made[key] = (V[used], m[Q], T, W0[used] / np.maximum(1e-9, W0[used].sum(1, keepdims=True)), J)
    reset(); index = None; levels = {}
    for key in ("m", "f"):
        P, Q, T, W, J = made[key]; p, q, _, w = subdivided(P, Q, h.U, T, W, 1); F = triangles(q)
        if index is None: index = unwrap(p, F, size, 5)
        o, f, uv = index; n = normals(p, F); order = np.argsort(-w, 1)[:, :4]; ww = np.take_along_axis(w, order, 1); ww = ww / ww.sum(1, keepdims=True); iw = np.floor(ww * 255 + .5).astype(int); iw[:, 0] += 255 - iw.sum(1)
        levels[key] = {"P": p[o], "N": n[o], "U": np.c_[uv[:, 0], 1 - uv[:, 1]], "F": f, "J": order[o].astype(np.uint8), "W": iw[o].astype(np.uint8)}
        if key == "m":
            skin = linear(np.asarray(Image.open(f"{skins}/young_caucasian_male/young_lightskinned_male_diffuse.png").convert("RGB")).astype(float) / 255); hp, hq, hu, hw = subdivided(P, Q, h.U, T, W, 4); c = picked(skin, hu); nail = picked(nailpic[..., None], hu); c = corner_mean(len(hp), hq, c); nail = corner_mean(len(hp), hq, nail)[:, 0]
            H, C, R = worked(hp, hq, hw, J, c, smooth(.35, .7, nail)); hf = triangles(hq); hp = hp + normals(hp, hf) * H[:, None]; high = mesh("high", hp, hf, material=coloured("skin")); paint(high, C, R)
            low = mesh("low", p[o], f, UV=uv, N=n[o]); pic = bake(low, [high], size, reach=.0035, ao=24)
    ao = pic["ao"][..., :1]; colour = srgb(pic["colour"] * (.55 + .45 * ao)); d = {}
    for k, l in levels.items():
        for a, v in l.items(): d[f"{k}.{a}"] = v
    meta = {"bones": [], "builds": {}}; par = lambda b: None if b == "lowerarm" else "lowerarm" if b == "hand" else "hand" if b.endswith("01") else f"{b[:-1]}{int(b[-1]) - 1}"
    for b in BONES: meta["bones"].append([b, BONES.index(par(b)) if par(b) else -1])
    for key in ("m", "f"):
        J = made[key][4]; wrist, along, across, back = frame(J); axes = {}
        for f in FINGERS:
            j = [J[f"{f}_0{i}"][1] for i in (1, 2, 3)] + [J[f"{f}_03"][2]]; way = j[1] - j[0]; way /= np.linalg.norm(way)
            if f == "thumb": a = np.cross(j[1] - j[0], j[3] - j[1]); a = a / np.linalg.norm(a); a = a if np.linalg.norm(a) > .5 else across
            else: a = np.cross(way, -back); a /= np.linalg.norm(a)
            axes[f] = a
        meta["builds"][key] = {"at": [np.round(J[b][1], 5).tolist() for b in BONES], "ends": {f: np.round(J[f"{f}_03"][2], 5).tolist() for f in FINGERS}, "along": np.round(along, 4).tolist(), "across": np.round(across, 4).tolist(), "back": np.round(back, 4).tolist(), "axes": {f: np.round(a, 4).tolist() for f, a in axes.items()}}
    d["meta"] = json.dumps(meta); d["pic.colour"] = (colour * 255 + .5).astype(np.uint8); d["pic.normal"] = (np.clip(pic["normal"], 0, 1) * 255 + .5).astype(np.uint8); d["pic.rough"] = (np.clip(pic["rough"][..., 0], 0, 1) * 255 + .5).astype(np.uint8)
    lighter(d); np.savez_compressed(f"{out}/hands.npz", **d); print("hands", {k: len(l["F"]) for k, l in levels.items()}, len(levels["m"]["P"]), json.dumps(meta["builds"]["m"]["axes"]))
    Image.fromarray(d["pic.colour"]).save(f"{out}/../hands-colour.png"); Image.fromarray(d["pic.normal"]).save(f"{out}/../hands-normal.png")


if __name__ == "__main__": make(*sys.argv[1:4])
