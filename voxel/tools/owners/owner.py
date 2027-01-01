"""What Shane and Natalie have in common: a head reshaped from a base head and made larger than life, a body put into
their own pose that lends its loops and weights to their clothes, their hands, and how skin and cloth are finished."""
from functools import cached_property
import numpy as np
from sdf import *
from parts import *
from loft import *
from base import triangles
import dress as D
import face as FC
import head as HD
import rig as R

FINGERS = ("hand*", "thumb*", "index*", "middle*", "ring*", "pinky*")
UP = (1, 0, 0)


class Owner:
    """H: the head's table (head.py). joints: where the left and the middle joints go. eyes: how high the eyes are, big: how
    much larger than life the head is, z: how far forwards."""
    def __init__(self, H, joints, eyes, big, z=0., hand=1., **more):
        self.H, self.joints, self.big, self.hands, self.more = H, joints, F(big), hand, more
        self.zero, self.form = np.array([0, eyes, z], F), HD.form(H)
        self.swings = ()                                           # bones that swing by themselves: (name, parent, where, how)
        self.S, self.E, self.W = [np.array(joints[k], F) for k in ("upperarm", "lowerarm", "hand")]

    @cached_property
    def head(self):
        return HD.Head(self.H["base"], self.H)

    @cached_property
    def figure(self):
        return D.Figure(self.H["base"], self.joints, hand=self.hands, **self.more)

    @cached_property
    def rig(self):
        eyes = [(n, "Head", self.of_head(np.array(self.H["eye"]) * [s, 1, 1]), None) for n, s in (("eye_l", 1), ("eye_r", -1))]
        return R.Rig(self.figure, eyes + list(self.swings))

    # The head's own measures (unscaled, nought between the ears at the height of the eyes) and back.
    def to_head(self, p):
        return (p - self.zero) / self.big

    def of_head(self, P):
        return (np.asarray(P, F) * self.big + self.zero).astype(F)

    def in_head(self, sdf):
        return lambda p: sdf(self.to_head(p)) * self.big

    def on_head(self, mesh):
        P, N, T = mesh
        return self.of_head(P), N, T

    def scalp(self, q):
        return egg(q, *self.H["skull"])

    def on_face(self, pts, out, z=.075, turn_=7.):
        """Places (x, y) laid on the front of the face, `out` off it, and the way each looks."""
        P0 = np.array([(*p, z) if len(p) < 3 else p for p in pts], F)
        way = unit_rows(np.stack([P0[:, 0] * turn_, 0 * P0[:, 0], np.ones(len(P0))], 1).astype(F))
        return to_surface(self.form, P0, way, out, .06), way

    def skin(self, seen=None):
        """Face, ears and neck. seen(q): which of its points (in head units) can be seen at all."""
        h = self.head
        Q = h.b.Q[h.keep]
        if seen is not None:
            Q = Q[seen(h.P.astype(F))[Q].any(1)]
        N, T = HD.face_normals(h), triangles(Q, h.P)
        used, i = np.unique(T, return_inverse=True)
        moods = {k: ((A - h.P)[used] * self.big).astype(F) for k, A in dict(half=self.lids(.5), shut=self.lids(1.), talk=self.jaw(h.P)).items()}
        return self.of_head(h.P[used]), N[used], i.reshape(-1, 3).astype(np.int32), dict(moods=moods)

    def lids(self, close):
        """The head's points with its eyes that far closed."""
        P = self.head.P.copy()
        self.head.set_lids(P, close)
        return P

    def jaw(self, P, w=None, deg=8.5):
        """Places in the head (its own measures) with the mouth open: the jaw turns about its hinge by the ears."""
        H, P = self.H, np.asarray(P, np.float64)
        if w is None:
            upper, lower = HD.lip_lines(H)
            t = np.minimum(np.abs(P[:, 0]) / H["mouth_w"], 1)
            edge = lower(t) - H["lip_l"]
            w = ease(edge + .003, edge - .014, P[:, 1]) * ease(.078, .030, np.abs(P[:, 0])) * ease(-.02, .03, P[:, 2]) * ease(-.150, -.110, P[:, 1])
            if len(P) == len(self.head.P):                         # the lips by which of them they are
                for r, u, top in self.head.lips:
                    w[r] = np.where(top, 0, np.maximum(1 - np.abs(u) ** 2.4, 0) ** .5)
                r = np.array(self.head.L.back)
                w[r] = np.where(self.head.b.P[r, 1] > np.median(self.head.b.P[r, 1]), 0, .8)
        a = np.radians(deg) * w
        y, z = P[:, 1] + .014, P[:, 2] + .012
        return np.stack([P[:, 0], y * np.cos(a) - z * np.sin(a) - .014, y * np.sin(a) + z * np.cos(a) - .012], 1)

    def with_jaw(self, mesh, w=1.):
        """Something on the chin (in model measures already), that goes along when the mouth opens."""
        P, N, T = mesh
        q = self.to_head(P)
        return P, N, T, dict(moods=dict(talk=((self.jaw(q, np.full(len(q), w)) - q) * self.big).astype(F)))

    def teeth(self):
        return self.on_head(HD.teeth(self.H, self.form))

    def eye(self, side):
        return self.on_head(FC.eyeball(self.H, side, 7, 18))

    def lid_line(self, side, thick=(3.4, 6.6), wing=.06, lift=0.):
        P, N, T = self.on_head(FC.lash_line(self.H, side, thick, wing, lift))
        at = lambda k: self.of_head(FC.lash_line(self.H, side, thick, wing, lift, close=k)[0]) - P
        return P, N, T, dict(moods=dict(half=at(.5), shut=at(1.)))

    # How things hang on the bones.
    def of_body(self, used, T, bones, rounds=3):
        """A garment cut from the body keeps the body's weights, evened out along its own mesh."""
        return R.soften(self.rig.body(self.figure, self.figure.b.W[used], bones), T, rounds)

    def of_neck(self, P):
        """Face and head as one; the neck turns between it and the chest."""
        q = self.to_head(P)
        h = np.maximum(ease(-.152, -.108, q[:, 1]), ease(.010, .028, q[:, 2]) * ease(-.142, -.128, q[:, 1]))
        n = (1 - h) * ease(-.235, -.185, q[:, 1])
        return self.rig.of(P, Head=h, neck_01=n, spine_03=1 - h - n)

    def of_foot(self, P, shaft=None):
        """Foot and toes, and with shaft=(from, to) the part of it that goes with the shin."""
        a, b = self.joints["foot"], self.joints["ball"]
        t = ((left(P) - np.array(a, F)) @ (d := np.array([b[0] - a[0], 0, b[2] - a[2]], F))) / float(d @ d)
        up = ease(*shaft, P[:, 1]) if shaft else np.zeros(len(P), F)
        toe = ease(.78, 1.16, t) * (1 - up)
        s = P[:, 0] > 0
        return self.rig.of(P, **{n + e: w * (s if e == "_l" else ~s) for n, w in (("foot", 1 - toe - up), ("ball", toe), ("calf", up)) for e in ("_l", "_r")})

    def faces(self, *without):
        """The posed body's points, and its faces but for those of these bones."""
        f = self.figure
        return f.P, f.b.Q[f.b.bone(*without)[f.b.Q].max(1) < .5]

    def hand(self, side, faces=700, above=.045):
        """A hand with a little of its wrist: fewer tendons and rounder fingers than the base."""
        f = self.figure
        d = unit(self.W - self.E)
        P = f.P.astype(np.float64)
        on = (P[:, 0] * side > 0) & (f.b.bone(*FINGERS, "lowerarm*") > .5)
        k = (left(P.astype(F)) - self.W) @ d
        q = f.b.Q[(on & (k > -above))[f.b.Q].all(1)]
        e, _ = D.edges_of(q)
        for _ in range(2):
            P = P + .45 * (D.even_weights(P, e, 1, 1.) - P)
        P = P + mesh_normals(P.astype(F), triangles(q, P)) * .0016
        used, i = np.unique(triangles(q, P), return_inverse=True)
        V, N, T = lighter(P[used], i.reshape(-1, 3), faces)
        s = "_l" if side > 0 else "_r"
        W = self.rig.body(f, f.b.W[used], [k + s if k[-1] != "*" else k for k in ("lowerarm", "hand")] + [b for b in self.rig.names if b.endswith(s) and b.split("_")[0] in ("thumb", "index", "middle", "ring", "pinky")])
        return V, N, T, dict(W=R.near(V, P[used], W, 4))

    def finger_glow(self, p, c, blush):
        """Warm knuckles and fingertips."""
        q = left(p)
        for name in ("thumb", "index", "middle", "ring", "pinky"):
            for k, a, r in (("02", .26, .012), ("03", .20, .010), ("04_leaf", .30, .011)):
                c = lay(c, blush, a * np.exp(-(((q - self.figure.at[f"{name}_{k}_l"].astype(F)) ** 2).sum(1) / r ** 2)))
        return c


# ---- shapes ----------------------------------------------------------------------------------------------------------
def left(p):
    """Every place as if it were on the left."""
    q = p.copy()
    q[:, 0] = np.abs(q[:, 0])
    return q


def longer(line_, by):
    """A tube's line drawn on past its end (so that its flat end never pulls at a hem), and how much longer that makes it."""
    d = unit(line_[-1, :3] - line_[-2, :3])
    long = lambda l: np.sqrt((np.diff(l[:, :3], axis=0) ** 2).sum(1)).sum()
    more = np.concatenate([line_, np.concatenate([line_[-1, :3] + d * by, line_[-1, 3:]])[None]]).astype(F)
    return more, float(long(more) / long(line_))


def lighter(P, T, n):
    """The same shape in about n triangles, still shaded as it was."""
    import fast_simplification as fs
    from scipy.spatial import cKDTree
    N = mesh_normals(P.astype(F), T)
    V, U = fs.simplify(P.astype(F), T.astype(np.int32), target_count=n, agg=3)
    V, U = np.asarray(V, F), np.asarray(U, np.int32)
    d, j = cKDTree(P).query(V, k=4)
    w = 1 / (d + 1e-5)
    M = unit_rows((N[j] * w[..., None]).sum(1).astype(F))
    return V, M, face_out(V, M, U)


def cloth(P, Q, sdf, share=.6, hang=None):
    """A garment's triangles, shaded by its own broad shape rather than by every fold of the mesh. hang(T) -> weights."""
    T = triangles(Q, P)
    N, M = mesh_normals(P, T), slope(sdf, P, .008)
    N = np.where((np.abs(sdf(P)) < .003)[:, None], unit_rows(N * (1 - share) + M * share), N)
    return (P, N.astype(F), T, dict(W=hang(T))) if hang else (P, N.astype(F), T)


def shaped(mesh, sdf, share=.7, e=.006):
    """A mesh shaded partly by the shape it lies on."""
    P, N, T = mesh
    return P, unit_rows(N * (1 - share) + slope(sdf, P, e) * share).astype(F), T


# ---- paint: clean colours, soft shade, few lines -----------------------------------------------------------------------
def flat(p, c):
    return np.tile(np.asarray(c, F), (len(p), 1))


def worn(sdf, p, n, h=.012):
    return ease(.12, .60, 1 + sdf(p - n * h) / h), ease(.10, .75, 1 - sdf(p + n * h) / h)


def inner(sdf, p, n):
    """1 on the inside of a garment's edge."""
    return ease(.1, -.3, (slope(sdf, p, .004) * n).sum(1)) * (sdf(p) < -.002)


def soft(c, p, n, sdf, deep, light, h=.014, a=(.30, .40)):
    """A lighter edge where a form stands out, and a deeper tone where two meet."""
    ridge, fold = worn(sdf, p, n, h)
    return lay(lay(c, light, a[0] * ridge), deep, a[1] * fold)


def made(name, f, paint, **more):
    """A piece whose mesh a function draws straight away."""
    return Piece(name, None, (0, 0, 0), (0, 0, 0), 1, 0, paint, made=f, **more)
