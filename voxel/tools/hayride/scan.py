"""Makes the trees and props of the hayride and the Hollow House from Poly Haven's scans (all CC0).

  python scan.py SCANS_DIR OUT_DIR NAME…

Each NAME is a row of WORK below. OUT_DIR gets NAME.npz: one or more levels of
detail (P, N, U, F: y up, metres, v counted from the top) and the baked colour,
relief and roughness pictures. pack.py puts them all into the game's files.
"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
import numpy as np
from PIL import Image
from bake import reset, gltf, weld, thin, normals, unwrap, mesh, scanned, bake, srgb

# name: scan, how it is made, triangles near and far, picture size
WORK = {
    "oak-a": dict(scan="island_tree_01", tree=("island_tree_01", "island_tree_01_branches"), near=4200, far=1000, twigs=(330, 120), size=1024),
    "oak-b": dict(scan="island_tree_02", tree=("island_tree_02", "island_tree_02_branches"), near=3800, far=900, twigs=(300, 110), size=1024),
    "oak-c": dict(scan="tree_small_02", tree=("tree_small_02_trunk", "tree_small_02_branches"), near=3000, far=800, twigs=(300, 110), size=1024),
    "bank": dict(scan="root_cluster_01", near=3600, far=700, size=1024, reach=.05),
    "roots-a": dict(scan="pine_roots", node="pine_roots_a", near=1300, far=300, size=512),
    "roots-b": dict(scan="pine_roots", node="pine_roots_b", near=1300, far=300, size=512),
    "stump-a": dict(scan="tree_stump_01", near=1700, far=350, size=512),
    "stump-b": dict(scan="tree_stump_02", near=1700, far=350, size=512),
    "log-a": dict(scan="dead_tree_trunk_02", near=2300, far=450, size=1024),
    "log-b": dict(scan="dead_tree_trunk", near=1300, far=300, size=512),
    "rocks": dict(scan="rock_moss_set_01", near=2800, far=1200, size=512, split=True),
    "statue": dict(scan="gothic_statue", near=6500, far=1400, size=1024, reach=.02),
    "gate-l": dict(scan="large_iron_gate", node="large_iron_gate_left_door", near=3600, far=900, size=512, reach=.015),
    "gate-r": dict(scan="large_iron_gate", node="large_iron_gate_right_door", near=3600, far=900, size=512, reach=.015),
    "wheelchair": dict(scan="wheelchair_01", near=6500, far=1500, size=1024, reach=.012),
    "lantern": dict(scan="Lantern_01", drop="glass", near=4200, far=700, size=512, reach=.004),
    "torch": dict(scan="small_plastic_torch", drop="glass", near=3600, far=400, size=1024, reach=.003),
    "hat": dict(scan="fishermans_hat", near=1500, far=300, size=512, reach=.008),
    "tyre": dict(scan="old_tyre", near=1100, far=260, size=512, reach=.01),
    "hatchet": dict(scan="hatchet", near=900, far=200, size=512, reach=.004),
    "rat": dict(scan="street_rat", near=2200, far=400, size=512, reach=.006),
    "gasmask": dict(scan="old_gas_mask", near=3000, far=600, size=512, reach=.006),
    # these keep the scan's own unwrapping: leaves cut out as shapes
    "fern": dict(scan="fern_02", keep=True, size=512, thin=(.4, .11)),
    "shrub": dict(scan="shrub_03", keep=True, size=512, thin=(.26, .07)),
    "nettle": dict(scan="nettle_plant", keep=True, size=512, thin=(.09, .03)),
    "branches": dict(scan="dry_branches_medium_01", keep=True, size=512, thin=(.07, .02)),
    # --- the Hollow House's furniture (tools/hayride/pack.py puts these into packs of their own)
    "clock": dict(scan="vintage_grandfather_clock_01", node="vintage_grandfather_clock_01_Body", drop="glass", near=4600, far=900, size=1024, reach=.012),
    "chair": dict(scan="WoodenChair_01", near=4200, far=800, size=512, reach=.012),
    "table": dict(scan="round_wooden_table_01", near=2600, far=500, size=512, reach=.012),
    "cabinet": dict(scan="GothicCabinet_01", near=3600, far=700, size=1024, reach=.012),
    "commode": dict(scan="GothicCommode_01", near=1900, far=450, size=512, reach=.012),
    "armchair": dict(scan="ArmChair_01", near=3400, far=700, size=512, reach=.012),
    "rocker": dict(scan="Rockingchair_01", near=3600, far=700, size=512, reach=.012),
    "frame-a": dict(scan="fancy_picture_frame_02", drop="canvas", near=2800, far=420, size=512, reach=.008),
    "frame-b": dict(scan="fancy_picture_frame_01", drop="canvas", near=936, far=200, size=512, reach=.008),
    "mirror": dict(scan="ornate_mirror_01", near=3000, far=420, size=512, reach=.008),
    "bust": dict(scan="marble_bust_01", home=True, near=4200, far=800, size=512, reach=.01),
    "candelabrum": dict(scan="brass_candleholders", node="brass_candleholder_03", drop="flame", home=True, near=5200, far=900, size=512, reach=.006),
    "candlestick": dict(scan="brass_candleholders", node="brass_candleholder_01", drop="flame", home=True, near=1100, far=260, size=512, reach=.006),
    "chandelier": dict(scan="Chandelier_03", drop="glass", near=6200, far=1500, size=512, reach=.008),
    "barrel": dict(scan="wine_barrel_01", near=1800, far=400, size=512, reach=.012),
    "barber": dict(scan="BarberShopChair_01", near=3800, far=800, size=512, reach=.012),
    "bookcase": dict(scan="wooden_bookshelf_worn", near=3000, far=600, size=512, reach=.012),
}
STRIP = .1      # the share of a tree's picture kept for its twigs' bark, which runs on down the picture


def join(parts):
    P, N, U, F, n = [], [], [], [], 0
    for p in parts: P.append(p["P"]); N.append(p["N"]); U.append(p["U"]); F.append(p["F"] + n); n += len(p["P"])
    return dict(P=np.concatenate(P), N=np.concatenate(N), U=np.concatenate(U), F=np.concatenate(F))


def far_level(lo, count):
    """A thinner copy that keeps the near one's texture coordinates."""
    o = mesh("far", lo["P"], lo["F"], lo["U"]); m = o.modifiers.new("d", "DECIMATE"); m.ratio = min(1, count / len(lo["F"]))
    dg = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); me.calc_loop_triangles()
    P = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get("co", P); P = P.reshape(-1, 3); P = np.c_[P[:, 0], P[:, 2], -P[:, 1]]
    L = np.empty(len(me.loop_triangles) * 3, np.int32); me.loop_triangles.foreach_get("loops", L); V = np.empty(len(me.loops), np.int32); me.loops.foreach_get("vertex_index", V)
    uv = np.empty(len(me.loops) * 2, np.float32); me.uv_layers[0].data.foreach_get("uv", uv); uv = uv.reshape(-1, 2)
    Nv = normals(P.astype(float), V[L].reshape(-1, 3))
    key = np.c_[V, np.round(uv * 8192).astype(np.int64)]; _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True)
    bpy.data.objects.remove(o)
    return dict(P=P[V[first]].astype(float), N=Nv[V[first]], U=uv[first].astype(float), F=inv.ravel()[L].reshape(-1, 3))


def grown(rows, P, trunk, count):
    """The twigs worth having, each springing from the trunk or from one already chosen: none hangs in the air."""
    from scipy.spatial import cKDTree
    import heapq
    r = np.random.default_rng(5); ends, mids, whose = [], [], []
    for i, (_, idx, axis, t, long, c) in enumerate(rows):
        lo, hi = P[idx][np.argsort(t)[:3]].mean(0), P[idx][np.argsort(t)[-3:]].mean(0); ends.append((lo, hi))
        for e in np.linspace(t.min(), t.max(), max(2, int(long / .05))):
            mids.append(P[idx][np.argsort(np.abs(t - e))[:4]].mean(0)); whose.append(i)
    whose = np.array(whose); tree = cKDTree(np.array(mids)); bole = cKDTree(trunk)
    kin = [[] for _ in rows]                                   # who springs from whom, and by which end
    for i, (lo, hi) in enumerate(ends):
        for k, e in enumerate((lo, hi)):
            for j in {int(whose[q]) for q in tree.query_ball_point(e, .045)} - {i}: kin[j].append((i, k))
    heap, seen, out = [], set(), []
    score = lambda i: -rows[i][0] * (.55 + .9 * r.random())
    for i, (lo, hi) in enumerate(ends):
        d = [bole.query(e)[0] for e in (lo, hi)]
        if min(d) < .05: heapq.heappush(heap, (score(i), i, int(np.argmin(d))))
    while heap and len(out) < count:
        _, i, k = heapq.heappop(heap)
        if i in seen: continue
        seen.add(i); out.append((*rows[i], k))
        for j, e in kin[i]:
            if j not in seen: heapq.heappush(heap, (score(j), j, e))
    return out


def tubes(part, trunk, count, sides, most):
    """Twigs: the largest of a scan's thousands of little tubes, each rebuilt as a light one."""
    from scipy.sparse import coo_matrix
    from scipy.sparse.csgraph import connected_components
    P, F = weld(part["P"], part["F"]); n = len(P)
    _, lab = connected_components(coo_matrix((np.ones(len(F) * 2), (np.r_[F[:, 0], F[:, 1]], np.r_[F[:, 1], F[:, 2]])), shape=(n, n)), False)
    order = np.argsort(lab, kind="stable"); cut = np.flatnonzero(np.diff(lab[order])) + 1; rows = []
    for idx in np.split(order, cut):
        if len(idx) < 8: continue
        Q = P[idx]; c = Q.mean(0); _, s, vt = np.linalg.svd(Q - c, full_matrices=False); t = (Q - c) @ vt[0]; long = np.ptp(t)
        rows.append((long * (1 + 6 * s[1] / max(s[0], 1e-9)), idx, vt[0], t, long, c))
    r = np.random.default_rng(7); pick = grown(rows, P, trunk, count)
    A, NN, UU, FF, base = [], [], [], [], 0
    for _, idx, axis, t, long, c, root in pick:
        rings = max(2, min(most, int(np.ceil(long / .16)) + 1)); edges = np.linspace(t.min(), t.max(), rings); half = (edges[1] - edges[0]) * .55; C, R = [], []
        for e in edges:
            near = np.abs(t - e) <= half; q = P[idx][near] if near.sum() >= 3 else P[idx][np.argsort(np.abs(t - e))[:4]]
            C.append(q.mean(0) + axis * (e - ((q - c) @ axis).mean())); R.append(np.median(np.linalg.norm(np.cross(q - q.mean(0), axis), axis=1)))
        C, R = np.array(C), np.maximum(np.array(R), .0035)
        # from the end it springs from, tapering away
        if root: C, R = C[::-1], R[::-1]
        R = np.minimum.accumulate(np.maximum(R, R.max() * np.linspace(.85, .45, rings))) * 1.1; R[-1] *= .5
        T = np.gradient(C, axis=0); T /= np.maximum(1e-9, np.linalg.norm(T, axis=1, keepdims=True)); up = np.cross(T[0], [.3, .8, .5]); up /= np.linalg.norm(up); run = r.random()
        for k in range(rings):
            up = up - T[k] * (up @ T[k]); up /= max(1e-9, np.linalg.norm(up)); w = np.cross(T[k], up)
            if k: run += np.linalg.norm(C[k] - C[k - 1]) * .55
            for j in range(sides + 1):
                a = j / sides * 2 * np.pi; d = up * np.cos(a) + w * np.sin(a); A.append(C[k] + d * R[k]); NN.append(d); UU.append((1 - STRIP * .92 + STRIP * .86 * j / sides, run))
        for k in range(rings - 1):
            for j in range(sides):
                a, b = base + k * (sides + 1) + j, base + (k + 1) * (sides + 1) + j; FF += [(a, a + 1, b), (a + 1, b + 1, b)]
        base += rings * (sides + 1)
    F = np.array(FF, np.int64); P2 = np.array(A); g = np.cross(P2[F[:, 1]] - P2[F[:, 0]], P2[F[:, 2]] - P2[F[:, 0]])
    if (g * np.array(NN)[F[:, 0]]).sum(1).mean() < 0: F = F[:, ::-1]
    return dict(P=P2, N=np.array(NN), U=np.array(UU), F=F)


def read(path, size, srgb=False):
    im = Image.open(path).convert("RGB").resize((size, size), Image.LANCZOS); return np.asarray(im, np.float32) / 255


def make(name, scans, out):
    w = WORK[name]; reset(); parts, tex = gltf(f"{scans}/{w['scan']}/{w['scan']}.gltf"); size = w["size"]
    if w.get("node"): parts = [p for p in parts if p["node"] == w["node"]]
    if w.get("drop"): parts = [p for p in parts if w["drop"] not in p["material"]]
    if w.get("home"):                                          # set out on a table with others: brought to the middle, and stood on the floor
        A = np.concatenate([p["P"] for p in parts]); c = (A.min(0) + A.max(0)) / 2; c[1] = A[:, 1].min()
        for p in parts: p["P"] = p["P"] - c
    levels = {}
    if w.get("keep"):
        t = tex[parts[0]["material"]]; pieces = []
        for i, p in enumerate(parts):
            c = p["P"].mean(0) * [1, 0, 1]; q = dict(P=p["P"] - c, N=p["N"], U=np.c_[p["U"][:, 0], 1 - p["U"][:, 1]], F=p["F"])
            
            for lod, share in (("near", w["thin"][0]), ("far", w["thin"][1])):
                l = far_level(q, len(q["F"]) * share); l["U"][:, 1] = 1 - l["U"][:, 1]; levels[f"{lod}{i}"] = l
        arm = read(t["arm"], size); pics = dict(colour=read(t["colour"], size), normal=read(t["normal"], size), rough=arm[..., 1])
        return save(name, out, levels, pics)
    trunk = join([p for p in parts if p["material"] == w["tree"][0]]) if w.get("tree") else join(parts)
    if w.get("split"):                                        # a set of rocks: spread out, then thinned as one
        for i, p in enumerate(parts): p["P"] = p["P"] - p["P"].mean(0) * [1, 0, 1] + [i * 4, 0, 0]
        trunk = join(parts)
    P, F = thin(trunk["P"], trunk["F"], w["near"]); vm, F2, uv = unwrap(P, F, size); N = normals(P, F)
    if w.get("tree"): uv = uv * [1 - STRIP * 1.15, 1]
    lo = dict(P=P[vm], N=N[vm], U=uv, F=F2)
    low = mesh("low", lo["P"], lo["F"], lo["U"], lo["N"]); high = mesh("high", trunk["P"], trunk["F"], np.c_[trunk["U"][:, 0], 1 - trunk["U"][:, 1]], trunk["N"], scanned("scan", tex[(w.get("tree") or [parts[0]["material"]])[0]]))
    reach = w.get("reach", .04); b = bake(low, [high], size, reach)
    ao = np.clip(b["ao"][..., :1], 0, 1); pics = dict(colour=srgb(b["colour"]) * (1 - .55 * (1 - ao)), normal=b["normal"], rough=b["rough"][..., 0])
    far = far_level(lo, w["far"])
    if w.get("tree"):
        t = tex[w["tree"][1]]; x0 = int(size * (1 - STRIP)); wide = size - x0; branch = join([p for p in parts if p["material"] == w["tree"][1]])
        for k, src, ch in (("colour", t["colour"], None), ("normal", t["normal"], None), ("rough", t["arm"], 1)):
            pic = read(src, size); pic = pic[:, 60:60 + wide]; pics[k][:, x0:] = pic if ch is None else pic[..., ch]
        near_t, far_t = tubes(branch, trunk["P"], w["twigs"][0], 3, 4), tubes(branch, trunk["P"], w["twigs"][1], 3, 3)
        lo, far = join([lo, near_t]), join([far, far_t])
    for l in (lo, far): l["U"] = np.c_[l["U"][:, 0], 1 - l["U"][:, 1]]
    levels = {"near": lo, "far": far}
    if w.get("split"):
        # back to one level a rock
        levels = {}
        for lod, m in (("near", lo), ("far", far)):
            which = np.round(m["P"][m["F"]].mean(1)[:, 0] / 4).astype(int)
            for i in np.unique(which):
                f = m["F"][which == i]; used = np.unique(f); mp = np.full(len(m["P"]), -1); mp[used] = np.arange(len(used)); levels[f"{lod}{i}"] = dict(P=m["P"][used] - [i * 4, 0, 0], N=m["N"][used], U=m["U"][used], F=mp[f])
    save(name, out, levels, pics)


def save(name, out, levels, pics):
    os.makedirs(out, exist_ok=True); d = {}
    for k, m in levels.items():
        for a in "PNU": d[f"{k}.{a}"] = m[a].astype(np.float32)
        d[f"{k}.F"] = m["F"].astype(np.uint32)
    for k, a in pics.items(): d["pic." + k] = (np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)
    np.savez_compressed(f"{out}/{name}.npz", **d)
    print(name, {k: (len(m["P"]), len(m["F"])) for k, m in levels.items()}, flush=True)


if __name__ == "__main__":
    a = sys.argv[1:]
    for n in a[2:]: make(n, a[0], a[1])
