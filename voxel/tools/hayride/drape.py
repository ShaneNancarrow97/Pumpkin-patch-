"""An overcoat, hung up and let fall: cloth that has really hung, for the figure that is a coat stand.

  python drape.py OUT.npz [FRAMES]

The coat is cut wide and dropped over a hanger, so that it finds its own folds;
one button holds it, and its sleeves hang from the lower halves of their
armholes. Writes two grids of points, the body (round from one front edge to the
other, by down) and a sleeve each side (round, by down), with how wide and how
long the cloth was cut, for stand.py to make a coat of. y up, in metres from the
root of the neck.
"""
import sys
import bpy
import numpy as np

smooth = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
AROUND, DOWN, LONG, BUTTON, BELT = 156, 124, 1.30, -.44, -.50
# the cut: how wide and how deep the coat is at each height
YS, XS, ZS = np.array([(-1.32, .345, .300), (-1.0, .280, .235), (-.62, .205, .165), (-.44, .182, .138), (-.30, .182, .126), (-.20, .184, .116), (-.14, .180, .106), (-.105, .166, .098), (-.075, .134, .088), (-.045, .088, .077), (-.018, .070, .070)]).T


def grid(n, m, round_=False):
    i, j = np.meshgrid(np.arange(n if round_ else n - 1), np.arange(m - 1), indexing="ij"); i, j = i.ravel(), j.ravel(); k = (i + 1) % n
    return np.c_[i * m + j, i * m + j + 1, k * m + j + 1, k * m + j]


def put(name, P, F):
    me = bpy.data.meshes.new(name); me.from_pydata(np.c_[P[:, 0], -P[:, 2], P[:, 1]].tolist(), [], F.tolist()); o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o); return o


def solid(o, rub=2., off=.004): o.modifiers.new("solid", "COLLISION"); o.collision.thickness_outer = off; o.collision.cloth_friction = rub; o.collision.damping = .6; return o


def form(name, rings, sides=36):
    """Something smooth to hang it on: rings of (centre, half its width, half its depth, lean)."""
    q = np.arange(sides) / sides * 2 * np.pi; P = np.concatenate([np.array(c) + np.c_[np.sin(q) * a, np.sin(q) * lean, np.cos(q) * b] for c, a, b, lean in rings]); m = len(rings); i, j = np.meshgrid(np.arange(m - 1), np.arange(sides), indexing="ij"); i, j = i.ravel(), j.ravel(); k = (j + 1) % sides
    return solid(put(name, P, np.c_[i * sides + j, i * sides + k, (i + 1) * sides + k, (i + 1) * sides + j][:, ::-1]))


def fall(name, P, F, hold, frames, stiff=.9, slack=0.):
    """Held where `hold` is, and dropped."""
    o = put(name, P, F); g = o.vertex_groups.new(name="held")
    for k in np.nonzero(hold > .01)[0]: g.add([int(k)], float(hold[k]), "REPLACE")
    m = o.modifiers.new("cloth", "CLOTH"); s, c = m.settings, m.collision_settings; s.quality = 5; s.mass = .45; s.tension_stiffness = s.compression_stiffness = 45; s.shear_stiffness = 14; s.bending_stiffness = stiff; s.tension_damping = s.compression_damping = 14; s.shear_damping = 8; s.bending_damping = 2; s.air_damping = 3; s.shrink_min = -slack; s.vertex_group_mass = "held"; s.pin_stiffness = 3
    c.distance_min = .004; c.collision_quality = 2; c.use_self_collision = False; m.point_cache.frame_start, m.point_cache.frame_end = 1, frames; sc = bpy.context.scene
    for f in range(1, frames + 1): sc.frame_set(f)
    me = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); q = np.empty(len(me.vertices) * 3); me.vertices.foreach_get("co", q); q = q.reshape(-1, 3); q = np.c_[q[:, 0], q[:, 2], -q[:, 1]]; bpy.data.objects.remove(o); sc.frame_set(1); return q


def main(out, frames=64):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    i, j = np.meshgrid(np.arange(AROUND), np.arange(DOWN), indexing="ij"); y = -.018 - j / (DOWN - 1) * LONG; X, Z = np.interp(y, YS, XS), np.interp(y, YS, ZS); g = np.interp(y, (-1.32, -.62, BUTTON, -.10, -.018), (.02, .02, .05, .44, .52)); a = g + (2 * np.pi - 2 * g) * i / (AROUND - 1)
    cut = np.stack([np.sin(a) * X, y, np.cos(a) * Z], -1); P = cut.reshape(-1, 3).copy(); i, j = i.ravel(), j.ravel(); low = smooth(-.25, -.7, P[:, 1]); r = np.random.default_rng(5); w = np.cumsum(.16 + .50 * r.random(AROUND) ** 1.5); deep = .006 + .016 * smooth(-.6, -1.3, P[:, 1]); P[:, 0] += deep * np.sin(w[i] + j * .02) * low; P[:, 2] += deep * np.cos(w[i] * .9 + 1.3) * low
    # a hanger with something like shoulders, and a slip that keeps it off whatever legs there are
    form("hanger", [((0, v, 0), np.interp(v, YS, XS) - .009, np.interp(v, YS, ZS) - .009, 0) for v in np.linspace(-.05, -.14, 9)] + [((0, y_, 0), .160 - .016 * k, .098 - .004 * k, 0) for k, y_ in enumerate((-.18, -.25, -.34))]); form("slip", [((0, y_, 0), x_, z_, 0) for y_, x_, z_ in ((-.60, .105, .070), (-.72, .130, .085), (-.95, .158, .100), (-1.20, .182, .112), (-1.45, .20, .12))])
    edge = (i == 0) | (i == AROUND - 1); hold = smooth(-.10, -.058, P[:, 1]); button = np.exp(-((P[:, 1] - BUTTON) / .012) ** 2) * (np.minimum(i, AROUND - 1 - i) < 3); hold = np.maximum(hold, (button > .5) * 1.); back = np.abs(a.ravel() - np.pi); belt = (np.abs(P[:, 1] - BELT) < .018) & (back < 1.0); P[belt, 0] *= .72; P[belt, 2] = -.098 + .020 * (back[belt] / 1.0) ** 2; near = (np.abs(P[:, 1] - BELT) >= .018) & (back < 1.1); by = np.exp(-((np.abs(P[:, 1] - BELT) - .018) / .07) ** 2) * near; P[:, 0] *= 1 - .24 * by; hold = np.maximum(hold, belt * 1.)
    body = fall("coat", P, grid(AROUND, DOWN), hold, frames, .55); print("coat", body.min(0).round(3), body.max(0).round(3)); solid(put("hung", body, grid(AROUND, DOWN)), .6, .005); sleeves, cuts = [], []
    # the sleeves: their seams have gone from the top down, and the lower half of each is all that still holds
    n, m = 40, 78; i, j = np.meshgrid(np.arange(n), np.arange(m), indexing="ij"); q = i / n * 2 * np.pi; d = j / (m - 1)
    for x in (1, -1):
        r = .062 - .008 * d; out_ = x * (.226 + .030 * np.sin(np.pi * d) ** 2 + .046 * d); up = -.150 - .89 * d; lean = np.exp(-d * 9) * .038 * np.cos(q); P = np.stack([out_ + x * -np.cos(q) * r, up + lean, .004 + .03 * d + np.sin(q) * r * 1.12], -1).reshape(-1, 3); cuts.append(P.reshape(n, m, 3)); inner = (np.cos(q) > -.15) * np.clip(1 - d * 30, 0, 1); hold = inner.ravel()
        P[:, 0] += .003 * np.sin(j.ravel() * .55 + x); f = grid(n, m, True); sleeves.append(fall("sleeve", P, f if x > 0 else f[:, ::-1], hold, frames, .5, .03).reshape(n, m, 3))
    np.savez_compressed(out, body=body.reshape(AROUND, DOWN, 3).astype(np.float32), cut=cut.astype(np.float32), sleeve_l=sleeves[0].astype(np.float32), sleeve_r=sleeves[1].astype(np.float32), sleeve_cut=np.stack(cuts).astype(np.float32))


if __name__ == "__main__": main(sys.argv[1], int(sys.argv[2]) if len(sys.argv) > 2 else 64)
