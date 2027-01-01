"""The free MakeHuman body (CC0), read straight from its own files.

Only its data is used: the base mesh, the shape targets, the joints and the
weights. Everything the ride shows of it is dressed: whatever clothes cover is
taken off the mesh again (people.py), and only faces, hands, arms and feet stay.
Metres, y up, facing +z, the figure's own left at +x.
"""
import glob, gzip, json, os
import numpy as np


class Human:
    def __init__(self, data):
        self.data = data; V, U, F, T, G = [], [], [], [], []; group = ""
        for l in open(f"{data}/3dobjs/base.obj"):
            if l.startswith("v "): V.append([float(x) for x in l.split()[1:4]])
            elif l.startswith("vt "): U.append([float(x) for x in l.split()[1:3]])
            elif l.startswith("g "): group = l.split()[1]
            elif l.startswith("f "): c = [x.split("/") for x in l.split()[1:]]; F.append([int(x[0]) - 1 for x in c]); T.append([int(x[1]) - 1 for x in c]); G.append(group)
        self.base = np.array(V) / 10; self.U = np.array(U); self.F = np.array([f if len(f) == 4 else f + f[-1:] for f in F]); self.T = np.array([t if len(t) == 4 else t + t[-1:] for t in T]); self.G = np.array(G)
        self.groups = {k: np.concatenate([np.arange(a, b + 1) for a, b in v]) for k, v in json.load(open(f"{data}/mesh_metadata/basemesh_vertex_groups.json")).items()}
        rows = json.load(open(f"{data}/rigs/standard/rig.game_engine.json")); self.rig = rows.get("bones", rows); self.names = [n for n in self.rig if n != "Root"]
        self.W = self.weights("game_engine", self.names)

    def weights(self, rig, names):
        w = json.load(open(f"{self.data}/rigs/standard/weights.{rig}.json"))["weights"]; W = np.zeros((len(self.base), len(names)))
        for i, n in enumerate(names):
            for v, x in w.get(n, []): W[v, i] = x
        return W

    def target(self, name):
        """One shape target, by the end of its path: 'hands/l-hand-scale-incr'."""
        f = [p for p in glob.glob(f"{self.data}/targets/**/*.target.gz", recursive=True) if p.endswith(f"/{name}.target.gz")]
        if len(f) != 1: raise SystemExit(f"{name}: {len(f)} targets")
        D = np.zeros_like(self.base)
        for l in gzip.open(f[0], "rt"):
            if l[:1].isdigit(): i, x, y, z = l.split()[:4]; D[int(i)] = [float(x), float(y), float(z)]
        return D / 10

    def shape(self, mix):
        V = self.base.copy()
        for k, w in mix.items(): V += self.target(k) * w
        return V - [0, V[self.groups["joint-ground"], 1].mean(), 0]

    def point(self, V, row):
        if row["strategy"] == "CUBE": return V[self.groups[row["cube_name"]]].mean(0)
        if row["strategy"] == "MEAN": return V[row["vertex_indices"]].mean(0)
        if row["strategy"] == "VERTEX": return V[row["vertex_index"]]
        raise SystemExit(row["strategy"])

    def joints(self, V):
        """{bone: (parent, head, tail)} on this shape."""
        return {n: (self.rig[n]["parent"] if self.rig[n]["parent"] != "Root" else None, self.point(V, self.rig[n]["head"]), self.point(V, self.rig[n]["tail"])) for n in self.names}


def triangles(Q):
    """Quads (or triangles given as quads with a doubled corner) to triangles."""
    a = Q[:, [0, 1, 2]]; b = Q[Q[:, 2] != Q[:, 3]][:, [0, 2, 3]]; return np.concatenate([a, b])
