"""Clothes cut from the base body's own loops: the body is put into the owner's pose and size, the faces a garment
covers are taken, laid on the garment's own shape, evened out and cut along clean lines. So the loops at elbows, knees and
shoulders stay where a drawn character has them, and the weights come from the body underneath."""
import numpy as np
from sdf import *
from base import Body, triangles

CHAIN = dict(pelvis="spine_01", spine_01="spine_02", spine_02="spine_03", spine_03="neck_01", neck_01="Head", clavicle="upperarm", upperarm="lowerarm", lowerarm="hand", hand="middle_01",
             thigh="calf", calf="foot", foot="ball", ball="ball_leaf")
for f in ("index", "middle", "ring", "pinky"):
    CHAIN.update({f"{f}_01": f"{f}_02", f"{f}_02": f"{f}_03", f"{f}_03": f"{f}_04_leaf"})
CHAIN.update(thumb_01="thumb_02", thumb_02="thumb_03", thumb_03="thumb_04_leaf")


def swing(a, b):
    """The smallest turn that takes direction a to b."""
    a, b = np.asarray(a, np.float64), np.asarray(b, np.float64)
    a, b = a / np.linalg.norm(a), b / np.linalg.norm(b)
    c, w = np.cross(a, b), float(a @ b)
    K = np.array([[0, -c[2], c[1]], [c[2], 0, -c[0]], [-c[1], c[0], 0]])
    return np.eye(3) + K + K @ K / (1 + w)


def about(axis, deg):
    a = np.asarray(axis, np.float64)
    a = a / np.linalg.norm(a)
    K = np.array([[0, -a[2], a[1]], [a[2], 0, -a[0]], [-a[1], a[0], 0]])
    t = np.radians(deg)
    return np.eye(3) + np.sin(t) * K + (1 - np.cos(t)) * K @ K


class Figure:
    """The base body in the owner's pose. J: where the left (or middle) joints go; hand: how large the hands are;
    curl: how far the fingers bend at their three joints; girth: how much thicker each bone is than it is long."""
    def __init__(self, who, J, hand=1., curl=(14, 22, 14), girth=None, thumb=(6, 10, 10)):
        self.b = b = Body(who)
        self.at, self.R = {}, {}
        girth = girth or {}
        side = {"_l": np.array([1, 1, 1.]), "_r": np.array([-1, 1, 1.])}
        new = {n: np.array(p, np.float64) for n, p in J.items()}
        out = np.zeros((len(b.P), 3))
        B = b.P.astype(np.float64)
        for i, n in enumerate(b.names):                            # parents come first
            stem, s = (n[:-2], side[n[-2:]]) if n[-2:] in side else (n, side["_l"])
            up = b.names[b.parent[i]] if b.parent[i] >= 0 else None
            old = b.at[n].astype(np.float64)
            if stem in new:
                here = new[stem] * s
            elif up is None:
                here = old
            else:                                                  # carried by its parent
                here = self.at[up] + self.M[up] @ (old - b.at[up])
            self.at[n] = here
            self.M = getattr(self, "M", {})
            finger = stem.split("_")[0] in ("index", "middle", "ring", "pinky", "thumb")
            if finger:
                up_R = self.R[up]
                k = int(stem.split("_")[1]) - 1 if "leaf" not in stem else None
                if k is None:
                    R = up_R
                else:
                    d = b.at[CHAIN[stem] + n[-2:]].astype(np.float64) - old
                    d = up_R @ d / np.linalg.norm(d)
                    # The knuckles bend about the hand's own cross line; the thumb about its own.
                    H = self.R["hand" + n[-2:]]
                    if stem.startswith("thumb"):
                        ax, deg = H @ np.array([.35, .60 * s[0] * 0 + .75, -.55]) * 1., thumb[k]
                        ax = ax * s[0]
                    else:
                        ax, deg = H @ np.array([0, 0, -1.]) * s[0], curl[k] * (1.15 if stem.startswith("pinky") else 1.08 if stem.startswith("ring") else .9 if stem.startswith("index") else 1)
                    R = about(ax, deg) @ up_R
                self.R[n], self.M[n] = R, R * hand
            elif stem == "hand":
                a = b.at["lowerarm" + n[-2:]], b.at[n]
                R = self.R["lowerarm" + n[-2:]]
                self.R[n], self.M[n] = R, R * hand
            elif stem in CHAIN and stem in new and CHAIN[stem] in new:
                kid = CHAIN[stem] + (n[-2:] if n[-2:] in side else "")
                a, c = b.at[kid].astype(np.float64) - old, new[CHAIN[stem]] * s - here
                R, l = swing(a, c), np.linalg.norm(c) / np.linalg.norm(a)
                u = a / np.linalg.norm(a)
                g = girth.get(stem, l)
                self.R[n], self.M[n] = R, R @ (np.eye(3) * g + np.outer(u, u) * (l - g))
            else:
                self.R[n] = self.R[up] if up else np.eye(3)
                self.M[n] = self.M[up] if up else np.eye(3)
            w = b.W[:, i:i + 1].astype(np.float64)
            if w.any():
                out += w * (here + (B - old) @ self.M[n].T)
        self.P = out.astype(F)
        self.T = triangles(b.Q, self.P)
        self.N = mesh_normals(self.P, self.T)

    def weights(self, P, near=None, k=8):
        """The weights of the body under each point: from its nearest places, the nearer the more. near: which of the
        body's points may lend theirs."""
        from scipy.spatial import cKDTree
        i = np.arange(len(self.P)) if near is None else np.nonzero(near)[0]
        d, j = cKDTree(self.P[i]).query(P, k=k)
        w = 1 / (d ** 2 + 1e-6) ** 1.2
        w /= w.sum(1, keepdims=True)
        return (self.b.W[i[j]] * w[..., None]).sum(1)


def even_weights(W, E, rounds=4, k=.5):
    """Lets the weights run into each other along a mesh's edges."""
    n = len(W)
    deg = np.maximum(np.bincount(E.ravel(), minlength=n), 1)[:, None]
    for _ in range(rounds):
        s = np.zeros_like(W)
        np.add.at(s, E[:, 0], W[E[:, 1]]); np.add.at(s, E[:, 1], W[E[:, 0]])
        W = W + (s / deg - W) * k
    return W


def edges_of(Q):
    e = np.concatenate([Q[:, [0, 1]], Q[:, [1, 2]], Q[:, [2, 3]], Q[:, [3, 0]]])
    e = np.sort(e, 1)
    e = e[e[:, 0] != e[:, 1]]
    return np.unique(e, axis=0, return_counts=True)


def loops_of(Q):
    """The open edges of a sheet of quads, as closed loops of points in the order its faces run."""
    e = np.concatenate([Q[:, [0, 1]], Q[:, [1, 2]], Q[:, [2, 3]], Q[:, [3, 0]]])
    e = e[e[:, 0] != e[:, 1]]
    have = {(a, b) for a, b in e.tolist()}
    go = {}
    for a, b in have:
        if (b, a) not in have:
            go.setdefault(a, []).append(b)
    out = []
    while go:
        a = next(iter(go))
        loop = [a]
        while True:
            nx = go.get(loop[-1])
            if not nx:
                break
            b = nx.pop()
            if not go[loop[-1]]:
                del go[loop[-1]]
            if b == loop[0]:
                break
            loop.append(b)
        out.append(np.array(loop))
    return out


def tidy(Q, near):
    """Takes away faces that hang on by a corner or stick out alone, so that every edge is one clean loop."""
    while True:
        E, n = edges_of(Q)
        lone = {tuple(e) for e in E[n == 1].tolist()}
        c = np.zeros(len(Q), int)
        for a, b in ((0, 1), (1, 2), (2, 3), (3, 0)):
            c += [tuple(sorted((int(x), int(y)))) in lone for x, y in Q[:, [a, b]]]
        # A point where the sheet only touches itself.
        P_ = {}
        for a, b in E[n == 1].tolist():
            P_[a] = P_.get(a, 0) + 1; P_[b] = P_.get(b, 0) + 1
        bad = {p for p, k in P_.items() if k > 2}
        drop = (c >= 3) | np.array([any(int(p) in bad for p in q) for q in Q]) & (c >= 2)
        if not drop.any():
            return Q
        Q = Q[~drop]


def biggest(Q, least=.2):
    """The sheet without its crumbs: only pieces of at least that share of the largest one."""
    from scipy.sparse import coo_matrix
    from scipy.sparse.csgraph import connected_components
    n = int(Q.max()) + 1
    e = np.concatenate([Q[:, [0, 1]], Q[:, [1, 2]], Q[:, [2, 3]]])
    _, l = connected_components(coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), (n, n)), directed=False)
    c = np.bincount(l[Q[:, 0]], minlength=l.max() + 1)
    return Q[c[l[Q[:, 0]]] >= c.max() * least]


def cut_out(P, Q, field, lay, rounds=14, rim=None, pick=None):
    """A garment from a body's faces. field(p): below nought where the garment is; lay(p): the distance to its shape.
    pick(p): the same for choosing faces, where that wants another line than the finished edge (a hem is best drawn out
    from whole loops above it). rim=(how thick, how far back, how many steps): the edge is turned in. Returns points,
    quads and which of the first body's points each came from."""
    c = P[Q].mean(1)
    Q = biggest(tidy(Q[(pick or field)(c) < 0], None))
    used, Q = np.unique(Q, return_inverse=True)
    Q = Q.reshape(-1, 4)
    P = P[used].astype(np.float64)
    E, count = edges_of(Q)
    lone = E[count == 1]
    edge = np.zeros(len(P), bool)
    edge[lone] = True
    deg = np.maximum(np.bincount(E.ravel(), minlength=len(P)), 1)[:, None]
    deg_ = np.maximum(np.bincount(lone.ravel(), minlength=len(P)), 1)[:, None]

    def mean(A, E, deg):
        s = np.zeros_like(A)
        np.add.at(s, E[:, 0], A[E[:, 1]]); np.add.at(s, E[:, 1], A[E[:, 0]])
        return s / deg

    def to_line(A):
        """Along the cloth to where the field is nought."""
        for _ in range(3):
            g = slope_raw(field, A)
            n = slope(lay, A.astype(F))
            g = g - (g * n).sum(1, keepdims=True) * n
            f = field(A.astype(F))
            A = A - np.clip(f, -.03, .03)[:, None] * g / np.maximum((g * g).sum(1, keepdims=True), .25)
            A = settle(lay, A.astype(F), 2, .02)
        return A
    P = settle(lay, P.astype(F), 6, .05).astype(np.float64)
    for i in range(rounds):
        M = mean(P, E, deg)
        L = mean(P, lone, deg_)
        P = P + np.where(edge[:, None], (L - P) * .5, (M - P) * .5)
        P = settle(lay, P.astype(F), 2, .02).astype(np.float64)
        P[edge] = to_line(P[edge])
    P = P.astype(F)
    if rim:
        thick, back, steps = rim
        N = slope(lay, P, .002)
        for loop in loops_of(Q):
            m = len(loop)
            g = slope_raw(field, P[loop])
            n = N[loop]
            g = g - (g * n).sum(1, keepdims=True) * n
            g = g / np.maximum(np.linalg.norm(g, axis=1, keepdims=True), 1e-6)
            before = loop
            for s in range(steps):
                a = (s + 1) / steps
                new = P[loop] - n * thick * (min(1, a * 1.0) + max(0, a - .5) * 1.8) - g * back * max(0, a - .5) * 2
                k = len(P)
                P = np.concatenate([P, new.astype(F)])
                N = np.concatenate([N, N[loop]])
                used = np.concatenate([used, used[loop]])
                now = np.arange(k, k + m)
                a_, b_ = before, np.roll(before, -1)
                c_, d_ = np.roll(now, -1), now
                Q = np.concatenate([Q, np.stack([b_, a_, d_, c_], 1)])
                before = now
    return P, Q, used


def slope_raw(f, p, e=.0015):
    g = np.empty((len(p), 3), np.float64)
    p = np.asarray(p, F)
    for k in range(3):
        o = np.zeros(3, F)
        o[k] = e
        g[:, k] = (f(p + o) - f(p - o)) / (2 * e)
    return g


def quads_out(P, Q, N):
    """Triangles of a sheet of quads, all facing the way its normals do."""
    T = triangles(Q, P)
    return face_out(P, N, T)
