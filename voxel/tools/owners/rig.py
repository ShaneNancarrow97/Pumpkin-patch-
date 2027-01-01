"""An owner's skeleton and how everything they wear hangs on it. The bones are those the clips are drawn for (same names,
same own axes), stretched to the owner's own joints; on top come the eyes and what swings by itself: hair, cords, an
earring, a pouch. Every point follows four of them at most."""
import json, os
import numpy as np
from sdf import *
from dress import edges_of, even_weights

HERE = os.path.dirname(os.path.abspath(__file__))
UPRIGHT = ("root", "pelvis", "spine_01", "spine_02", "spine_03", "neck_01", "Head", "clavicle_l", "clavicle_r")   # standing is standing: these keep the clips' own axes


def matrix(q):
    x, y, z, w = q
    return np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]])


def quat(m):
    """A turn as x, y, z, w."""
    t = np.trace(m)
    if t > 0:
        s = np.sqrt(t + 1) * 2
        q = [(m[2, 1] - m[1, 2]) / s, (m[0, 2] - m[2, 0]) / s, (m[1, 0] - m[0, 1]) / s, s / 4]
    else:
        i = int(np.argmax(np.diag(m)))
        j, k = (i + 1) % 3, (i + 2) % 3
        s = np.sqrt(1 + m[i, i] - m[j, j] - m[k, k]) * 2
        q = [0, 0, 0, (m[k, j] - m[j, k]) / s]
        q[i], q[j], q[k] = s / 4, (m[j, i] + m[i, j]) / s, (m[k, i] + m[i, k]) / s
    q = np.array(q)
    return q / np.linalg.norm(q)


class Rig:
    """names, parent, at (where each joint is) and turn (its axes, as columns) in the pose the clothes were cut in."""
    def __init__(self, figure, extra=()):
        S = json.load(open(f"{HERE}/base/skeleton.json"))["bones"]
        G, self.names, self.parent, self.at, self.turn = [], [], [], [], []
        for b in S:
            g = matrix(b["turn"]) if b["parent"] < 0 else G[b["parent"]] @ matrix(b["turn"])
            G.append(g)
            n = b["name"]
            self.names.append(n); self.parent.append(b["parent"])
            self.at.append(np.zeros(3) if n == "root" else np.asarray(figure.at[n], np.float64))
            self.turn.append(g if n in UPRIGHT else figure.R[n] @ g)
        self.springs = []
        for name, parent, at, more in extra:                       # these simply stand upright
            self.names.append(name); self.parent.append(self.names.index(parent)); self.at.append(np.asarray(at, np.float64)); self.turn.append(np.eye(3))
            if more:
                self.springs.append(dict(name=name, **more))
        self.n = len(self.names)

    def __getitem__(self, name):
        return self.names.index(name)

    def one(self, P, name):
        W = np.zeros((len(P), self.n), F)
        W[:, self[name]] = 1
        return W

    def of(self, P, **shares):
        """Weights from shares a bone (each a number or one a point)."""
        W = np.zeros((len(P), self.n), F)
        for name, k in shares.items():
            W[:, self[name]] += np.asarray(k, F)
        return W / np.maximum(W.sum(1, keepdims=True), 1e-9)

    def body(self, figure, w, bones):
        """The base body's own weights, kept to these bones (a name ending in * takes all that begin so); what the others
        had goes to their nearest parent that may have it."""
        ok = [any(n == b or (b.endswith("*") and n.startswith(b[:-1])) for b in bones) for n in self.names]
        W = np.zeros((len(w), self.n), F)
        for i, n in enumerate(figure.b.names):
            j = n
            while j not in self.names or not ok[self.names.index(j)]:
                k = figure.b.parent[figure.b.names.index(j)]
                if k < 0:
                    j = next(b for b, o in zip(self.names, ok) if o)
                    break
                j = figure.b.names[k]
            W[:, self.names.index(j)] += w[:, i]
        return W / np.maximum(W.sum(1, keepdims=True), 1e-9)


def islands(T, n):
    """Which of a mesh's separate things each point belongs to."""
    from scipy.sparse import coo_matrix
    from scipy.sparse.csgraph import connected_components
    e = np.concatenate([T[:, [0, 1]], T[:, [1, 2]]])
    return connected_components(coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), (n, n)), directed=False)


def stiff(W, T):
    """Every separate thing moves as one piece (a button, a lace)."""
    k, l = islands(T, len(W))
    M = np.zeros((k, W.shape[1]), np.float64)
    np.add.at(M, l, W)
    return (M / np.maximum(M.sum(1, keepdims=True), 1e-9))[l].astype(F)


def near(P, base_P, base_W, k=5):
    """The weights of what lies under each point."""
    from scipy.spatial import cKDTree
    d, j = cKDTree(base_P).query(P, k=k)
    w = 1 / (d ** 2 + 1e-7)
    w /= w.sum(1, keepdims=True)
    return (base_W[j] * w[..., None]).sum(1).astype(F)


def soften(W, T, rounds=3, k=.5):
    e = np.concatenate([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]])
    return even_weights(W.astype(np.float64), np.unique(np.sort(e, 1), axis=0), rounds, k).astype(F)


def four(W):
    """The four that matter most, as bytes that add up to 255."""
    i = np.argsort(-W, 1)[:, :4]
    w = np.take_along_axis(W, i, 1)
    w = w / w.sum(1, keepdims=True)
    b = np.floor(w * 255 + .5).astype(int)
    b[:, 0] += 255 - b.sum(1)
    return np.where(b > 0, i, 0).astype(np.uint8), b.astype(np.uint8)
