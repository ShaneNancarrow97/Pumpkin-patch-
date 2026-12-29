"""Builds an owner for the game: the model for near by and a lighter one for far off, each with its own picture, hung on
one skeleton, with what the face can do (lids half and quite shut, the mouth open).
   python export.py shane|natalie [folder]   ->  shane.bin, shane.webp, shane-far.webp   (SIZE and FAR: the pictures' sizes)"""
import sys, os, json, time, importlib
import numpy as np
from concurrent.futures import ProcessPoolExecutor
from sdf import *
from parts import hexa
from owner import lighter
import rig as R
import atlas

who, OUT = sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else os.path.join(os.path.dirname(os.path.abspath(__file__)), "../../assets/owners")
M = importlib.import_module(who)
PIECES = M.pieces()
SIZE, FAR = int(os.environ.get("SIZE", "1536")), int(os.environ.get("FAR", "512"))
GONE = ("laces", "buttons", "strings", "buckle", "earrings", "teeth")           # too small to be seen from far off


def work(i):
    m = PIECES[i].mesh()
    return m[0].astype(F), m[1].astype(F), m[2].astype(np.int32), m[3] if len(m) > 3 else {}


def colour(job):
    k, i = job
    p = PIECES[i]
    flat_ = None if callable(p.paint) else (hexa(p.paint) if isinstance(p.paint, str) else np.asarray(p.paint, F))
    q, size = JOBS[k][i]
    return k, atlas.paint_one((q, p.paint if flat_ is None else (lambda P, N: np.tile(flat_, (len(P), 1))), size))


def fewer(i, m):
    P, N, T, X = m
    n = int(max(len(T) * .22, 36))
    if len(T) <= 60:
        return m
    V, K, U = lighter(P, T, n)
    from scipy.spatial import cKDTree
    d, j = cKDTree(P).query(V, k=3)
    w = 1 / (d + 1e-6)
    w /= w.sum(1, keepdims=True)
    pick = lambda a: (a[j] * w[..., None]).sum(1).astype(F)
    K = unit_rows(pick(N))
    X = dict(W=pick(X["W"]), moods={k: pick(a) for k, a in X.get("moods", {}).items()})
    return V, K, U, X


class Blob:
    def __init__(self):
        self.parts, self.at = [], 0

    def put(self, a, kind):
        b = np.ascontiguousarray(a, dtype=kind).tobytes()
        here = [self.at, int(np.asarray(a).size)]
        b += b"\0" * (-len(b) % 4)
        self.parts.append(b); self.at += len(b)
        return here


def packed(blob, laid, extras, marks):
    """All pieces as one mesh, its numbers as small as they can be without being seen."""
    P, N, UV = [np.concatenate([q[k] for q in laid]) for k in ("position", "normal", "uv")]
    W = np.concatenate([x["W"][q["from"]] for q, x in zip(laid, extras)])
    at = np.cumsum([0] + [len(q["position"]) for q in laid])
    T = np.concatenate([q["index"] + a for q, a in zip(laid, at)])
    mark = np.concatenate([np.tile(np.array(k, np.uint8) * 255, (len(q["position"]), 1)) for q, k in zip(laid, marks)])
    # Points in the order they are first drawn: kinder to the card's cache.
    order = np.unique(T.ravel(), return_index=True)
    order = order[0][np.argsort(order[1])]
    back = np.full(len(P), -1)
    back[order] = np.arange(len(order))
    T = back[T]
    lo, hi = P.min(0), P.max(0)
    bones, shares = R.four(W[order])
    out = dict(points=len(order), triangles=len(T), low=[round(float(x), 5) for x in lo], high=[round(float(x), 5) for x in hi],
               position=blob.put(np.round((P[order] - lo) / (hi - lo) * 65535), "<u2"), normal=blob.put(np.round(N[order] * 127), "i1"), uv=blob.put(np.round(np.clip(UV[order], 0, 1) * 65535), "<u2"),
               bones=blob.put(bones, "u1"), shares=blob.put(shares, "u1"), marks=blob.put(mark[order], "u1"), index=blob.put(T, "<u2"), moods={})
    assert len(order) < 65536
    for k in ("half", "shut", "talk"):
        D = np.concatenate([x.get("moods", {}).get(k, np.zeros((len(x["W"]), 3), F))[q["from"]] for q, x in zip(laid, extras)])[order]
        i = np.nonzero(np.abs(D).max(1) > 2e-5)[0]
        big = float(np.abs(D).max()) or 1.
        out["moods"][k] = dict(big=round(big, 6), at=blob.put(i, "<u2"), by=blob.put(np.round(D[i] / big * 32767), "<i2"))
    return out


if __name__ == "__main__":
    t0 = time.time()
    with ProcessPoolExecutor(4) as ex:
        mesh = list(ex.map(work, range(len(PIECES))))
    rig, done = M.ME.rig, {}
    for own in (True, False):                                      # those that brought weights first: the rest may lie on them
        for p, (P, N, T, X) in zip(PIECES, mesh):
            if ("W" in X) == own:
                W = X["W"] if own else M.hang(p.name, P, T, done)
                X["W"] = np.asarray(W, F) / np.maximum(np.asarray(W, F).sum(1, keepdims=True), 1e-9)
                done[p.name] = P, X["W"]
    t1 = time.time()
    small = [i for i, p in enumerate(PIECES) if not p.name.startswith(GONE)]
    sets = [(list(range(len(PIECES))), mesh, SIZE), (small, [fewer(i, mesh[i]) for i in small], FAR)]
    JOBS, laid, fine = [{}, {}], [], []
    for k, (ids, ms, size) in enumerate(sets):
        l, f = atlas.unwrap([dict(name=PIECES[i].name, position=m[0], normal=m[1], index=m[2], share=PIECES[i].more.get("share", 1.)) for i, m in zip(ids, ms)], size, 5 if k == 0 else 3)
        laid.append(l); fine.append(f)
        for i, q in zip(ids, l):
            JOBS[k][i] = q, size
    t2 = time.time()
    img = [np.zeros((s[2], s[2], 3), F) for s in sets]
    has = [np.zeros(i.shape[:2], bool) for i in img]
    with ProcessPoolExecutor(4) as ex:
        for k, (r, c, col) in ex.map(colour, sorted(((k, i) for k in (0, 1) for i in JOBS[k]), key=lambda j: -len(JOBS[j[0]][j[1]][0]["index"]))):
            img[k][r, c], has[k][r, c] = col, True
    from PIL import Image
    os.makedirs(OUT, exist_ok=True)
    for k, name in enumerate((who, f"{who}-far")):
        a, _ = atlas.grow(img[k], has[k], 8)
        Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)).save(f"{OUT}/{name}.webp", "WEBP", quality=90, method=6)
    blob = Blob()
    G = [np.asarray(g) for g in rig.turn]
    bones = []
    for i, n in enumerate(rig.names):
        p = rig.parent[i]
        turn_, at = (G[i], rig.at[i]) if p < 0 else (G[p].T @ G[i], G[p].T @ (rig.at[i] - rig.at[p]))
        bones.append(dict(name=n, parent=p, at=[round(float(x), 6) for x in at], turn=[round(float(x), 6) for x in R.quat(turn_)]))
    own = lambda n, p: [round(float(x), 5) for x in G[rig[n]].T @ (np.asarray(p, float) - rig.at[rig[n]])]      # a place in a bone's own measures
    round_ = [{"from": c["start"], "to": c["end"], "at": own(c["start"], c["a"]), "end": own(c["end"], c["b"]), "r": c["r"]} for c in M.ROUND]
    J = M.ME.joints
    head = dict(who=who, bones=bones, springs=[{k: ([round(float(x), 5) for x in v_] if k == "tip" else v_) for k, v_ in s.items()} for s in rig.springs],
                knit=round(float(np.dot(np.where(np.asarray(M.KNIT) < .04045, np.asarray(M.KNIT) / 12.92, ((np.asarray(M.KNIT) + .055) / 1.055) ** 2.4), (.3, .55, .15))), 4), round=round_, hip=J["pelvis"][1], thigh=J["thigh"][1], ankle=J["foot"][1], eyes=float(M.EYES), high=round(float(max(m[0][:, 1].max() for m in mesh)), 4))
    for k, name in enumerate(("near", "far")):
        ids, ms, _ = sets[k]
        head[name] = packed(blob, laid[k], [m[3] for m in ms], [(PIECES[i].more.get("ink", 1), PIECES[i].more.get("dye", 0), int(PIECES[i].name == "skin" or PIECES[i].name.startswith("hand")), 0) for i in ids])
    text = json.dumps(head, separators=(",", ":")).encode()
    text += b" " * (-len(text) % 4)
    with open(f"{OUT}/{who}.bin", "wb") as f:
        f.write(np.uint32(len(text)).tobytes() + text + b"".join(blob.parts))
    print(who, "meshes", round(t1 - t0, 1), "unwrap", round(t2 - t1, 1), "paint", round(time.time() - t2, 1), "| near", head["near"]["triangles"], "triangles", head["near"]["points"], "points,", round(fine[0]), "texels a metre | far", head["far"]["triangles"], head["far"]["points"], round(fine[1]),
          "| bones", len(bones), "|", os.path.getsize(f"{OUT}/{who}.bin") // 1024, "KB,", *[os.path.getsize(f"{OUT}/{n}.webp") // 1024 for n in (who, f"{who}-far")], "KB")
