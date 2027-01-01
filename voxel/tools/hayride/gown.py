"""A bathing gown, hung on whoever it was made for and let fall: cloth that has really hung, for bather.py to make one of.

  python people.py DATA SYSTEM PARTS bather-form      # how she is built: PARTS/../bather-form.npz
  python gown.py bather-form.npz gown.npz [FRAMES]

It is a sack: gathered on to a band at the neck, the same in front as behind, and falling from there to the ankles with
nothing to hold it in; its sleeves open like bells. Writes grids of points, the gown (round, by down) and a sleeve each side, and what they were cut from.
y up, in metres, as she stands.
"""
import sys
import bpy
import numpy as np
from drape import fall, form, grid, put, smooth, solid

AROUND, DOWN, HEM = 240, 150, .105


def main(src, out, frames=54):
    d = np.load(src); ys, R, zc = d["y"], d["r"], d["z"]; nk = float(d["neck"]) + .034; n = R.shape[1]; turn = np.arange(n) / n * 2 * np.pi
    # as deep in front as behind, and no narrower further down than where it was widest: nobody is to know which way she faces
    back = (n // 2 - np.arange(n)) % n; R = np.maximum(R, R[:, back] * .97)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    def round_(y, a):   # how far out she is, at this height and this way round
        k = np.clip(np.interp(-y, -ys, np.arange(len(ys))), 0, len(ys) - 1.001); i = k.astype(int); t = k - i; q = (a / (2 * np.pi) * n) % n; j = q.astype(int) % n; s = q - np.floor(q); j1 = (j + 1) % n; return (R[i, j] * (1 - s) + R[i, j1] * s) * (1 - t) + (R[i + 1, j] * (1 - s) + R[i + 1, j1] * s) * t
    def body_(name, y0, y1, slack, step=3):
        rows = [i for i in range(0, len(ys), step) if y1 <= ys[i] <= y0]; P = np.concatenate([np.c_[np.sin(turn) * (R[i] - slack), np.full(n, ys[i]), np.cos(turn) * (R[i] - slack) + zc[i]] for i in rows]); m = len(rows); i, j = np.meshgrid(np.arange(m - 1), np.arange(n), indexing="ij"); i, j = i.ravel(), j.ravel(); k = (j + 1) % n; return solid(put(name, P, np.c_[i * n + j, (i + 1) * n + j, (i + 1) * n + k, i * n + k]), .7, .004)
    body_("her", nk - .02, .10, .002)
    # down over the shoulders, as far apart everywhere as the threads are; from the shoulders on it falls straight
    yy = np.linspace(nk + .004, HEM, 900); a0 = np.linspace(0, 2 * np.pi, 48, endpoint=False); wide = np.maximum.accumulate(np.stack([round_(yy, np.full(900, q)) for q in a0], 1), 0); run = np.r_[0, np.cumsum(np.sqrt(np.diff(yy) ** 2 + np.diff(wide.mean(1)) ** 2))]; y = np.interp(np.linspace(0, run[-1], DOWN), run, yy)
    rng = np.random.default_rng(8); pleats = lambda k: (lambda c: (c - c[0]) / (c[-1] - c[0]) * 2 * np.pi * k)(np.r_[0, np.cumsum(.35 + rng.random(AROUND // 6) ** 1.5)]); at = np.linspace(0, AROUND, AROUND // 6 + 1); fine, broad = [np.interp(np.arange(AROUND), at, pleats(k)) for k in (38, 17)]; slow = np.arange(AROUND) / AROUND * 2 * np.pi
    i, j = np.meshgrid(np.arange(AROUND), np.arange(DOWN), indexing="ij"); a = slow[i]; Y = y[j]; r = np.stack([np.interp(slow, np.r_[a0, 2 * np.pi], np.r_[w, w[0]]) for w in wide[np.clip(np.searchsorted(-yy, -y), 0, 899)]], 1)
    scoop = .034 * np.clip(np.cos(a), 0, 1) * smooth(nk - .15, nk, Y); Y = Y - scoop; r = np.maximum(r, np.where(scoop > 0, round_(Y.ravel(), a.ravel()).reshape(Y.shape), 0))   # it is cut lower in front: a chin has to go somewhere
    low = np.clip((nk - .15 - Y) / (nk - .15 - HEM), 0, 1) ** 1.5; near = smooth(nk - .34, nk - .06, Y); own = 1 + .45 * np.sin(slow[i] * 3 + 1) * np.sin(slow[i] * 5 + j * .008); wave = (.0035 + .0035 * (1 - near)) * near * np.sin(fine[i]) + (.007 + .034 * low) * (1 - near) * own * np.sin(broad[i] + .5 * np.sin(j * .035 + slow[i] * 4))
    q = r + .010 + .085 * low + wave + np.abs(wave).mean() * .5; centre = np.interp(-Y, -ys, zc); cut = np.stack([np.sin(a) * q, Y, np.cos(a) * q + centre], -1); hold = smooth(nk - .030, nk - .010, Y + scoop)
    f = grid(AROUND, DOWN, True); gown = fall("gown", cut.reshape(-1, 3), f, hold.ravel(), frames, .22).reshape(AROUND, DOWN, 3); print("gown", gown.min((0, 1)).round(3), gown.max((0, 1)).round(3)); deep_ = np.nonzero(gown[:, :, 1].max(0) < 1.27)[0][0]; solid(put("hung", gown[:, deep_:].reshape(-1, 3), grid(AROUND, DOWN - deep_, True)), .5, .0045); sleeves, cuts = [], []
    N, M = 72, 74; i, j = np.meshgrid(np.arange(N), np.arange(M), indexing="ij"); t = j / (M - 1)
    for s, x in (("l", 1), ("r", -1)):
        top, elbow, wrist = d[f"arm_{s}"]; rad = d[f"rad_{s}"]; down = lambda a, b: (b - a) / np.linalg.norm(b - a); lens = [np.linalg.norm(elbow - top), np.linalg.norm(wrist - elbow)]; whole = sum(lens); arm = [(top + (elbow - top) * k, .0) for k in np.linspace(.05, 1, 7)] + [(elbow + (wrist - elbow) * k, 0) for k in np.linspace(.12, 1.25, 8)]; rr = np.interp(np.linspace(.05, 1.15, 15), np.linspace(0, 1, len(rad)), rad); form(f"arm {s}", [(c, v, v, 0) for (c, _), v in zip(arm, rr)], 20)
        long = whole * .830; c = np.where((t * long < lens[0])[..., None], top + down(top, elbow) * (t * long)[..., None], elbow + down(elbow, wrist) * (t * long - lens[0])[..., None]); k = smooth(.34, .0, t)[..., None]; nn = np.array([x * .90, -.44, .0]) * k + np.array([x * .16, -1., 0]) * (1 - k); nn /= np.linalg.norm(nn, axis=-1, keepdims=True); fore = np.array([0, 0, 1.]); up = np.cross(nn, fore); up /= np.linalg.norm(up, axis=-1, keepdims=True); up = up * x      # (up: away from the floor at the shoulder, away from her lower down)
        # it hangs beside her, so it is narrow that way and wide the other
        q = i / N * 2 * np.pi; flat = np.interp(t, (0, .12, .4, 1), (.052, .058, .060, .074)); deep = np.interp(t, (0, .12, .4, .7, 1), (.056, .068, .084, .112, .150)); rng = np.random.default_rng(3); ph = np.cumsum(.5 + rng.random(N)); ph = ph / ph[-1] * 2 * np.pi * 9; wave = np.interp(t, (0, .08, .4, 1), (.002, .005, .009, .017)) * np.sin(ph[i] + .5 * np.sin(j * .07)); c = c + np.array([x * 1., 0, 0]) * (.026 * smooth(.05, .5, t))[..., None] - np.array([x * .034, .012, 0]) * smooth(.16, 0, t)[..., None]
        P = c + up * (np.cos(q) * (flat + wave))[..., None] + fore * (np.sin(q) * (deep + wave))[..., None]; cuts.append(P.copy()); hold = np.clip(1 - j / 3.5, 0, 1); f = grid(N, M, True); g = fall(f"sleeve {s}", P.reshape(-1, 3), f if x > 0 else f[:, ::-1], hold.ravel(), frames, .22).reshape(N, M, 3); print("sleeve", s, g.min((0, 1)).round(3), g.max((0, 1)).round(3)); sleeves.append(g)
    np.savez_compressed(out, gown=gown.astype(np.float32), cut=cut.astype(np.float32), sleeve_l=sleeves[0].astype(np.float32), sleeve_r=sleeves[1].astype(np.float32), sleeve_cut=np.stack(cuts).astype(np.float32), neck=nk, hem=HEM)


if __name__ == "__main__": main(sys.argv[1], sys.argv[2], int(sys.argv[3]) if len(sys.argv) > 3 else 54)
