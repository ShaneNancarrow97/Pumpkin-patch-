"""Long hair as a few broad, waving locks. A Lock knows how it falls, its mesh, its paint, the line of bones that lets it
swing (src/owners/owner-hair.js moves them) and which of those bones every point of it follows."""
import numpy as np
from sdf import *
from loft import even, net, fan, finish, together
from parts import lay
from owner import flat

SIDES, RINGS, LINE = 12, 17, 64
WIDE = ([0, .08, .28, .60, .78, .90, .97, 1], [.46, .80, 1, 1, .84, .56, .26, .05])
THICK = ([0, .10, .32, .70, .88, .97, 1], [.30, .74, 1, .94, .66, .32, .10])
PARTS = [0, .22, .43, .64, .83, 1]                                 # where its bones meet, from where it leaves the head to its end
LIMP = dict(hz=(2.7, 1.8, 1.3, 1.05, .95), damp=(3.0, 2.6, 2.3, 2.1, 2.0), air=(.16, .24, .32, .40, .46), stir=(.5, 1.1, 1.6, 2.0, 2.3), most=(.50, .66, .72, .74, .74))


def off(body, P, way, out, reach=.22):
    """Points no nearer to a body than `out`: those inside are moved out along their own way."""
    P, way = np.asarray(P, F), unit_rows(np.asarray(way, F))
    out = np.broadcast_to(np.asarray(out, F), len(P))
    lo, hi = np.zeros(len(P), F), np.full(len(P), reach, F)
    for _ in range(18):
        mid = (lo + hi) / 2
        inside = body(P + mid[:, None] * way) < out
        lo, hi = np.where(inside, mid, lo), np.where(inside, hi, mid)
    return np.where((body(P) < out)[:, None], P + hi[:, None] * way, P)


class Lock:
    """name; rows of points down its middle, each with the way it faces (x, y, z, wx, wy, wz); half as wide and as thick as
    it gets; wave = (how far to a side, how long, where it begins); free: how far down it leaves the head; body: what it
    lies on (a distance), `over` how much further off; beside: the locks it hangs next to."""
    def __init__(self, name, rows, wide, thick, wave, free, body=None, over=0., beside=(), limp=1.):
        self.name, self.wide, self.thick, self.beside, self.limp = name, wide, thick, beside, limp
        L, t = even(np.asarray(rows, np.float64), LINE)
        C, U = L[:, :3].astype(np.float64), unit_rows(L[:, 3:]).astype(np.float64)
        far = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(C, axis=0), axis=1))])
        d = unit_rows(np.gradient(C, axis=0))
        side = unit_rows(np.cross(d, U))
        amp, long, begin = wave
        a, k = 2 * np.pi * far / long + begin, ease(.10, .42, t) * (1 - .30 * ease(.86, 1, t))
        C = C + side * (amp * k * np.sin(a))[:, None] + U * (.42 * amp * k * np.cos(a))[:, None]
        if body is not None:
            low = t > free - .04
            C[low] = off(body, C[low], U[low], thick * .80 + over)
            for _ in range(5):                                     # eased over what it lies on
                C[1:-1] = C[1:-1] * .5 + (C[:-2] + C[2:]) * .25
        self.C, self.U, self.t, self.a, self.free = C, U, t, a, free
        d = unit_rows(np.gradient(C, axis=0))
        self.side = unit_rows(np.cross(d, U))
        self.out = np.cross(self.side, d)
        self.far = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(C, axis=0), axis=1))])
        self.parts = [free + (1 - free) * p for p in PARTS]
        self.links = len(PARTS) - 1

    def at(self, t, what=None):
        what = self.C if what is None else what
        return np.stack([np.interp(t, self.t, what[:, k]) for k in range(3)], -1)

    def mesh(self):
        """Lens-shaped across, with a soft ridge down its middle so that the light runs along it."""
        t = np.concatenate([np.linspace(0, .80, RINGS - 5), [.86, .915, .955, .985, 1]])
        C, S, O = self.at(t), self.at(t, self.side), self.at(t, self.out)
        w, h = np.interp(t, *WIDE) * self.wide, np.interp(t, *THICK) * self.thick
        f = np.linspace(0, 2 * np.pi, SIDES, endpoint=False)
        u, z = np.sin(f), np.cos(f)
        z = np.where(z > 0, z * (1 + .20 * np.cos(2 * np.pi * u)), z * .62)
        P = (C[:, None] + S[:, None] * (u[None, :, None] * w[:, None, None]) + O[:, None] * (z[None, :, None] * h[:, None, None])).reshape(-1, 3)
        n, rows = len(P), len(t)
        P = np.concatenate([P, [C[0], C[-1] + (C[-1] - C[-2]) * .4]]).astype(F)
        T = np.concatenate([net(rows, SIDES, True), fan(np.arange(SIDES)[::-1], n), fan(np.arange(SIDES) + (rows - 1) * SIDES, n + 1)])
        mid = np.concatenate([np.repeat(C, SIDES, 0), [C[0] + (C[1] - C[0]) * .5], [C[-2]]]).astype(F)
        return finish(P, T, P - mid)

    def spot(self, P):
        """How far down the lock each point is, how far across (-1..1) and how far from its middle."""
        d2 = ((np.asarray(P)[:, None] - self.C[None]) ** 2).sum(-1)
        i = np.clip(d2.argmin(1), 1, len(self.C) - 2)
        best, t = np.full(len(P), 1e9), np.zeros(len(P))
        for j in (i - 1, i):
            A, B = self.C[j], self.C[j + 1]
            k = np.clip(((P - A) * (B - A)).sum(1) / np.maximum(((B - A) ** 2).sum(1), 1e-12), 0, 1)
            e = ((P - A - (B - A) * k[:, None]) ** 2).sum(1)
            t = np.where(e < best, self.t[j] + (self.t[j + 1] - self.t[j]) * k, t)
            best = np.minimum(e, best)
        r = P - self.at(t)
        return t, (r * self.at(t, self.side)).sum(1) / np.maximum(np.interp(t, *WIDE) * self.wide, 1e-4), np.sqrt(best)

    # ---- bones ----
    def bones(self):
        out = []
        for k in range(self.links):
            a, b = self.at(np.array([self.parts[k], self.parts[k + 1]]))
            more = {q: round(float(v[k]) * (self.limp if q in ("stir",) else 1 / self.limp if q == "hz" else 1), 4) for q, v in LIMP.items()}
            out.append((f"{self.name}{k + 1}", "Head" if k == 0 else f"{self.name}{k}", [float(x) for x in a], dict(tip=[float(x) for x in b], hit=round(self.thick * .80, 4), beside=[f"{n}{k + 1}" for n in self.beside], **more)))
        return out

    def weights(self, P, rig, t=None):
        """Eased from one bone to the next, half and half where they meet; the head holds the top."""
        t = self.spot(P)[0] if t is None else t
        e, W = self.parts, np.zeros((len(P), rig.n), F)
        mids = [e[0] - (e[1] - e[0]) * .55] + [(e[k] + e[k + 1]) / 2 for k in range(self.links)]
        ids = [rig["Head"]] + [rig[f"{self.name}{k + 1}"] for k in range(self.links)]
        W[t <= mids[0], ids[0]] = 1
        W[t > mids[-1], ids[-1]] = 1
        for k in range(len(mids) - 1):
            on = (t > mids[k]) & (t <= mids[k + 1])
            s = (t[on] - mids[k]) / (mids[k + 1] - mids[k])
            s = s * s * (3 - 2 * s) * .6 + s * .4
            W[on, ids[k]] += (1 - s).astype(F); W[on, ids[k + 1]] += s.astype(F)
        return W


def swept(locks, rig):
    """Several locks as one mesh, with their weights."""
    M = [l.mesh() for l in locks]
    return (*together(*M), dict(W=np.concatenate([l.weights(m[0], rig) for l, m in zip(locks, M)])))


def between(P, locks, rig, k=2):
    """The weights of what lies behind the locks: a share of the nearest ones."""
    S = [l.spot(P) for l in locks]
    d = np.stack([s[2] for s in S], 1)
    near, W, sum_ = np.argsort(d, 1)[:, :k], np.zeros((len(P), rig.n), F), np.zeros(len(P))
    for i, l in enumerate(locks):
        w = np.where((near == i).any(1), 1 / (d[:, i] ** 2 + 4e-4), 0)
        W += l.weights(P, rig, S[i][0]) * w[:, None].astype(F)
        sum_ += w
    return W / np.maximum(sum_, 1e-9)[:, None].astype(F)


def paint(locks, base, shine, deep):
    """One clean colour a lock, a broad gleam on every wave that faces the light, a line of shade where strands part."""
    def f(p, n):
        S = [l.spot(p) for l in locks]
        i = np.stack([s[2] for s in S], 1).argmin(1)
        t, u = np.choose(i, [s[0] for s in S]), np.choose(i, [s[1] for s in S])
        a = np.choose(i, [np.interp(s[0], l.t, l.a) for s, l in zip(S, locks)])
        out = (np.stack([l.at(s[0], l.out) for s, l in zip(S, locks)], 0)[i, np.arange(len(p))] * n).sum(1)
        c = flat(p, base) * (1 + .05 * np.sin(i * 2.4))[:, None].astype(F)
        # Long and slim, along the ridge of the lock, where a wave turns up to the light.
        crest, mid = np.cos(a - .5), np.abs(u + .10)
        gleam = ease(.42, .26, mid + .30 * (1 - ease(-.30, .60, crest))) * ease(-.05, .20, crest) * ease(.04, .14, t) * (1 - .50 * ease(.40, .90, t)) * ease(.10, .35, out)
        c = lay(c, shine, .60 * gleam)
        c = lay(c, deep, .55 * ease(.13, .05, np.abs(np.abs(u) - .5)) * ease(.10, .20, t) * ease(.98, .80, t) * ease(.0, .3, out))
        return lay(c, deep, .55 * ease(.10, -.25, out) + .30 * ease(.72, 1., t))
    return f
