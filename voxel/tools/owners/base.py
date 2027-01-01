"""The two base characters (Quaternius, "Universal Base Characters", CC0): their quads, bones and weights, kept in
base/*.npz without any picture. Only the head and the hands of them are ever seen; the rest lends its loops and weights
to the clothes. Model space: y up, z forward, x to the character's left, metres."""
import os
import numpy as np
from sdf import *

HERE = os.path.dirname(os.path.abspath(__file__))


class Body:
    """points, faces (four corners each; a triangle repeats its last), uv a corner of a face, weights (points x bones)."""
    def __init__(self, who):
        z = np.load(f"{HERE}/base/{who}.npz")
        self.P, self.Q, self.uv = z["position"].astype(F), z["faces"].astype(np.int32), z["uv"].astype(F)
        self.names = [str(n) for n in z["names"]]
        self.parent = z["parent"].astype(int)
        self.rest = z["rest"].astype(F)                            # every bone's whole matrix at rest
        self.W = np.zeros((len(self.P), len(self.names)), F)
        np.put_along_axis(self.W, z["bones"].astype(int), z["weights"].astype(F), 1)
        self.at = {n: self.rest[i, :3, 3].copy() for i, n in enumerate(self.names)}

    def bone(self, *names):
        """How much of every point belongs to these bones (a name ending in * takes all that begin so)."""
        k = [i for i, n in enumerate(self.names) if any(n == q or (q.endswith("*") and n.startswith(q[:-1])) for q in names)]
        return self.W[:, k].sum(1)

    def edges(self, faces=None):
        q = self.Q if faces is None else self.Q[faces]
        e = np.concatenate([q[:, [0, 1]], q[:, [1, 2]], q[:, [2, 3]], q[:, [3, 0]]])
        e = np.unique(np.sort(e, 1), axis=0)
        return e[e[:, 0] != e[:, 1]]


def triangles(Q, P=None):
    """Faces of four corners -> triangles, split along the shorter way when the points are given."""
    four = Q[:, 2] != Q[:, 3]
    a, b, c, d = Q[four].T
    if P is not None:
        flip = ((P[a] - P[c]) ** 2).sum(1) > ((P[b] - P[d]) ** 2).sum(1)
    else:
        flip = np.zeros(len(a), bool)
    one = np.where(flip[:, None], np.stack([a, b, d], 1), np.stack([a, b, c], 1))
    two = np.where(flip[:, None], np.stack([b, c, d], 1), np.stack([a, c, d], 1))
    return np.concatenate([one, two, Q[~four][:, :3]]).astype(np.int32)
