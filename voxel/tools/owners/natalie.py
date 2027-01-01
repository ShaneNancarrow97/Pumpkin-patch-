"""Natalie: long wavy black hair with a blunt fringe, gold glasses, winged liner and mauve shadow over blue eyes, flowers
in fine ink on her neck and hands, a big olive jumper tucked into a studded belt, black high-waisted trousers with
turned-up hems and lace-up boots with yellow stitching. Taken from the game's own drawings of her, in few, round, simple
shapes and clean colours, on the loops and weights of the base body."""
import numpy as np
from owner import *
import hair as HR

EYES, HK = 1.462, 1.36
JOINTS = dict(pelvis=(0, .795, 0), spine_01=(0, .885, -.002), spine_02=(0, .965, -.006), spine_03=(0, 1.055, -.010), neck_01=(0, 1.225, -.020), Head=(0, 1.328, -.012), clavicle=(.034, 1.203, .004), upperarm=(.158, 1.182, -.010),
              lowerarm=(.305, 1.006, -.012), hand=(.424, .846, .022), thigh=(.092, .712, .000), calf=(.101, .420, .012), foot=(.106, .122, -.020), ball=(.111, .040, .118), ball_leaf=(.111, .040, .190))
H = dict(
    base="female", ear=(.0085, -.010, .002), ear_k=.84, even=10,
    skull=((0, .0300, -.0150), (.0815, .0930, .0960)),
    mass=[("egg", (0, -.0240, .0220), (.0735, .0690, .0630), .040),
          ("rod", (.0370, -.0520, .0060), (.0, -.0890, .0600), .0255, .0175, .032),
          ("egg", (.0440, -.0340, .0530), (.0300, .0270, .0290), .032),
          ("egg", (0, -.0570, .0520), (.0340, .0230, .0350), .030),
          ("rod", (0, -.085, -.030), (0, -.320, -.042), .0360, .0390, .022)],
    marks=dict(crown=(0, .1235, -.0140), forehead=(0, .0600, .0800), brow=(0, .0250, .0868), root=(0, -.0010, .0845), tip=(0, -.0320, .1060), base=(0, -.0420, .0950), wing=(.0126, -.0365, .0915),
               crease=(0, -.0810, .0780), chin=(0, -.0945, .0780), under=(0, -.1090, .0640), throat=(0, -.1130, .0330), neck=(0, -.1550, .0080), jaw=(.0530, -.0690, -.0020), cheek=(.0680, -.0320, .0470),
               temple=(.0810, .0400, -.0150), back=(0, .0250, -.1110), nape=(0, -.0560, -.0830), side=(.0610, .0620, .0470), collar=(0, -.2100, -.0900), flank=(.0390, -.1300, -.0360)),
    eye=(.0380, 0, .0580), eye_r=.0285, iris=.62,
    lids=dict(up=27, low=17, tilt=2.6, lean=.84, lean_low=1.12, span=54, out=5),
    mouth_w=.0298, mouth_y=-.0600, mouth_up=.0092, mouth_gap=.0105, mouth_bow=.0014, mouth_z=.0880, lip_u=.0060, lip_l=.0080, lip_out=.0040, teeth=.0085)
SKIN, BLUSH, HAIR, SHINE, BROW, INK = [hexa(c) for c in ("#fbcdaa", "#f09a86", "#352d3c", "#83769c", "#33242a", "#8d8696")]
KNIT, KNIT2, KNIT0, TROUSER, LEATHER, SOLE, GOLD, METAL, STITCH, DARK, LACE = [hexa(c) for c in ("#735f38", "#927d51", "#4b3e25", "#4c4552", "#403845", "#4d3b33", "#f0bd58", "#dcd3cb", "#eabf52", "#2c2636", "#322b37")]
IRIS = ((.12, .20, .42), (.25, .47, .78), (.58, .82, .98))
ME = Owner(H, JOINTS, EYES, HK, .006, .96)
FORM, scalp, to_head, of_head, on_head, on_face, S, E, W = ME.form, ME.scalp, ME.to_head, ME.of_head, ME.on_head, ME.on_face, ME.S, ME.E, ME.W


# ---- jumper --------------------------------------------------------------------------------------------------------
BODY = spline([(0, .830, .004, .146, .116), (0, .880, .004, .152, .120), (0, .902, .008, .184, .148), (0, .934, .012, .204, .166), (0, .985, .012, .206, .166), (0, 1.060, .010, .196, .154), (0, 1.125, .000, .182, .134), (0, 1.180, -.008, .150, .108), (0, 1.232, -.016, .082, .072), (0, 1.268, -.018, .058, .056)], 5)
ARM = spline([(.074, 1.182, -.008, .056, .056), (*(S + v(-.010, -.004, 0)), .080, .080), (*(S * .5 + E * .5), .088, .087), (*E, .097, .095), (*(E * .55 + W * .45), .101, .098), (*(E * .28 + W * .72), .090, .087), (*(E * .13 + W * .87), .062, .060), (*(E * .02 + W * .98), .046, .044)], 7)
ARM, ARM_S = longer(ARM, .05)
CUFF = .905


def arm(p):
    d, s, t = sleeve(p, ARM, (0, 0, 1))
    return d, s * ARM_S, t


def jumper(p):
    q = left(p)
    b = sleeve(q, BODY, UP)[0]
    b = smin(b, egg(q, (.064, 1.056, .098), (.072, .070, .058)), .065)
    a, s, t = arm(q)
    a = a - creases(s, t, [(.46, .042, 1.4, .0070, 1.4, .0), (.62, .038, 1.4, .0060, 1.3, .0)])
    return smin(b, a, .055)


def neck_hole(p):
    return egg(p, (0, 1.268, -.012), (.082, .070, .080))


def jumper_cut(p):
    q = left(p)
    _, s, _ = arm(q)
    return np.maximum(np.maximum(.878 - q[:, 1], (s - .945) * .44), -neck_hole(q))


def jumper_mesh():
    P, Q = ME.faces(*FINGERS, "Head", "thigh*", "calf*", "foot*", "ball*")
    pick = lambda p: np.maximum(jumper_cut(p), np.maximum(.912 - p[:, 1], (arm(left(p))[1] - .90) * .44))
    P, Q, used = D.cut_out(P, Q, jumper_cut, jumper, 18, None, pick)
    # The full sleeves are gathered into their cuffs, so that no opening shows from below.
    for loop in D.loops_of(Q):
        side = np.sign(P[loop][:, 0].mean())
        if abs(P[loop][:, 0].mean()) < .25:
            continue
        a, b = E * v(side, 1, 1), W * v(side, 1, 1)
        long, d = np.linalg.norm(b - a), unit(b - a)
        q = P[loop] - a
        t = q @ d
        out = q - t[:, None] * d
        r = np.linalg.norm(out, axis=1, keepdims=True)
        before = loop
        for along, k in ((.012, .80), (.010, .52), (-.004, .30)):              # over the edge, in, and a little back under the cuff
            to = .047 + np.maximum(r - .047, 0) * (k - .30) / .70
            new = a + (t[:, None] + along) * d + out / r * to
            i = np.arange(len(P), len(P) + len(loop))
            P, used = np.concatenate([P, new.astype(F)]), np.concatenate([used, used[loop]])
            Q = np.concatenate([Q, np.stack([np.roll(before, -1), before, i, np.roll(i, -1)], 1)])
            before = i
    return cloth(P, Q, jumper, hang=lambda T: ME.of_body(used, T, ("pelvis", "spine*", "clavicle*", "upperarm*", "lowerarm*")))


def cuffs_mesh():
    d = np.linalg.norm(W - E)
    return twice(barrel(E, W, [(d * .820, .0440), (d * .868, .0560), (d * .915, .0555), (d * .970, .0520), (d * 1.010, .0470), (d * 1.004, .0395), (d * .940, .0370)], 14, (0, 0, 1), .96))


def neckband_mesh():
    a = np.linspace(0, 2 * np.pi, 16, endpoint=False)
    P = np.stack([.078 * np.sin(a), 1.232 + 0 * a, -.012 + .076 * np.cos(a)], 1).astype(F)
    for _ in range(30):                                            # to where the jumper's own shape and the opening meet
        for f in (jumper, neck_hole):
            P = P - slope(f, P) * f(P)[:, None] * .8
    return hoop(P + v(0, .004, 0), lambda C: np.stack([C[:, 0], 0 * C[:, 0] + .05, C[:, 2] + .012], 1), .0110, .0080, 22, 5)


# ---- belt, trousers, pouch -------------------------------------------------------------------------------------------
LEG = spline([(.078, .800, -.002, .112, .098), (.095, .715, .002, .120, .112), (.102, .630, .006, .115, .108), (.104, .530, .010, .103, .099), (.103, .420, .012, .092, .090), (.103, .335, .004, .090, .087), (.104, .270, -.004, .092, .088), (.104, .232, -.008, .093, .089)], 6)
LEG, LEG_S = longer(LEG, .06)


def trousers(p):
    q = left(p)
    y = q[:, 1]
    d, s, a = sleeve(q, LEG, (0, 0, 1))
    d = d - creases(s * LEG_S, a, [(.60, .040, 3.0, .0060, 1.2, .0), (.86, .034, .6, .0070, 1.7, -.02)])
    d = smin(d, egg(q, (0, .766, -.002), (.186, .112, .134)), .050)
    d = smin(d, egg(q, (.074, .730, -.066), (.090, .088, .080)), .045)
    d = smin(d, egg(q, (0, .815, .030), (.128, .070, .098)), .050)
    return smin(d, sleeve(q, spline([(0, .800, .000, .172, .132), (0, .850, .002, .152, .120), (0, .930, .004, .146, .116)], 5), UP)[0], .035)


def trousers_mesh():
    P, Q = ME.faces("foot*", "ball*", "upperarm*", "lowerarm*", *FINGERS)
    f = lambda a, b: (lambda p: np.maximum(p[:, 1] - a, b - p[:, 1]))
    P, Q, used = D.cut_out(P, Q, f(.880, .250), trousers, 18, None, f(.880, .290))
    return cloth(P, Q, trousers, hang=lambda T: ME.of_body(used, T, ("pelvis", "thigh*", "calf*")))


def turnups_mesh():
    a, b = v(.104, .290, -.002), v(.104, .228, -.008)
    return twice(barrel(a, b, [(-.004, .0905), (.004, .0990), (.030, .1010), (.058, .1000), (.064, .0940), (.058, .0820), (.030, .0800)], 16, (0, 0, 1), .97))


BELT = [(x, y - .008, z) for x, y, z in [(0, .858, .1260), (.075, .861, .1110), (.132, .866, .0640), (.158, .870, .0000), (.136, .874, -.0640), (.075, .876, -.1090), (0, .877, -.1230), (-.075, .876, -.1090), (-.136, .874, -.0640), (-.158, .870, .0000), (-.132, .866, .0640), (-.075, .861, .1110)]]


def belt_mesh():
    return hoop(BELT, lambda C: np.stack([C[:, 0], 0 * C[:, 0], C[:, 2]], 1), .0185, .0050, 30, 4, .9)


def buckle_mesh():
    c = np.array([.004, .8500, .1340])
    r = [(-.026, -.021), (-.026, .021), (.026, .021), (.026, -.021)]
    ring_ = hoop([(*(c[:2] + p), c[2]) for a, b in zip(r, r[1:] + r[:1]) for p in (np.array(a) * .97, (np.array(a) * .5 + np.array(b) * .5))], (0, 0, 1), .0042, .0040, 16, 5)
    return together(ring_, band([c + v(-.024, 0, .003), c + v(.022, 0, .004)], (0, 0, 1), .0030, .0026, 2, 5))


BAG, LID = [(-.030, .775), (.036, .775), (.034, .700), (-.028, .700)], [(-.034, .790), (.040, .790), (.040, .752), (.003, .742), (-.034, .752)]


def pouch_mesh():
    spot = lambda z, y: np.stack([np.full(len(z), .22), y, z], 1).astype(F)
    return together(plate(trousers, BAG, spot, (1, 0, 0), .0340, .010, 0., .014, 3), plate(trousers, LID, spot, (1, 0, 0), .0080, .005, .0330, .010, 3))


# ---- boots ---------------------------------------------------------------------------------------------------------
TOE_OUT, SHOE_K = turn(0, 8, 0), 1.06
ANKLE = np.array(JOINTS["foot"], F)
SOLE_LINE = spline([(x, z, 0) for x, z in [(0, -.084), (.037, -.070), (.050, -.022), (.050, .030), (.060, .090), (.064, .138), (.054, .184), (.022, .210), (-.012, .212), (-.043, .190), (-.056, .148), (-.054, .090), (-.044, .030), (-.047, -.022), (-.036, -.070)]], 5, True)[:, :2]


def foot(p):
    return (left(p) - np.array([ANKLE[0], 0, ANKLE[2]], F)) @ TOE_OUT / F(SHOE_K)


def of_foot(q):
    return (np.asarray(q, F) * F(SHOE_K)) @ TOE_OUT.T + np.array([ANKLE[0], 0, ANKLE[2]], F)


SHAFT = spline([(0, .060, -.016, .058, .044), (0, .130, -.022, .056, .046), (0, .200, -.020, .058, .050), (0, .300, -.018, .062, .054)], 5)


def boot(p):
    q = foot(p)
    x, y, z = q.T
    top = np.interp(z, [-.085, -.050, .010, .050, .080, .110, .150, .185, .210], [.130, .142, .146, .128, .114, .104, .096, .084, .066]).astype(F)
    k = np.clip((y - .034) / np.maximum(top - .034, .01), 0, 1.3)
    d = smax(poly(x, z, SOLE_LINE) + .004 + .026 * k ** 2.8, y - top, .036)
    return smin(d, sleeve(q, SHAFT, (0, 0, 1))[0], .036) * SHOE_K


def sole_mesh(side):
    L = SOLE_LINE[::3]
    P, N, T = slab(L, [(0, .005), (.004, .0005), (.036, -.0040), (.045, -.0040), (.049, .0020)])
    k = ease(.13, .21, P[:, 2]) * (P[:, 1] > .02)
    P = P + np.stack([0 * k, .006 * k, 0 * k], 1)
    m = of_foot(P), N @ TOE_OUT.T, T
    return m if side > 0 else other(m)


def boot_mesh(side, cols=11):
    """The foot in rings from heel to toe, and the shaft as a pipe, both laid on one smooth shape."""
    a = np.radians(np.linspace(-14, 194, cols))
    rows = [(-.040, -86), (-.040, -58), (-.040, -28), (-.034, 0), (.000, 0), (.036, 0), (.072, 0), (.106, 0), (.136, 6), (.148, 30), (.148, 58), (.148, 86)]
    P, A = [], []
    for z, lean in rows:
        f = np.radians(lean)
        d = np.stack([np.cos(a) * np.cos(f), np.sin(a) * np.cos(f), np.full(cols, np.sin(f))], 1).astype(F)
        c = np.array([.004 if z > .05 else 0, .046, z], F)
        up = d[:, 1] > .55
        at = c + d * .09
        if z < .05:                                                # under the shaft: stay low, the pipe covers it
            at = c + d * .05
        w = d @ TOE_OUT.T
        P.append(to_surface(boot, of_foot(at), w, 0., .11) if z > .05 else np.where(up[:, None], of_foot(c + d * .05), to_surface(boot, of_foot(at), w, 0., .11))); A.append(w)
    P, A = np.concatenate(P), np.concatenate(A)
    toe = finish(P, net(len(rows), cols), A)
    f = np.linspace(0, 2 * np.pi, 14, endpoint=False)
    hs = [.088, .104, .124, .150, .185, .225, .270]
    d = np.stack([np.sin(f), 0 * f, np.cos(f)], 1).astype(F)
    A = np.concatenate([d @ TOE_OUT.T for _ in hs])
    P = to_surface(boot, np.concatenate([of_foot(v(0, h, -.020) + d * .05) for h in hs]), A, 0., .075)
    m = shaped(together(toe, finish(P, net(len(hs), 14, True), A)), boot, .85, .008)
    return m if side > 0 else other(m)


LACES = [(.0905, .1110), (.0680, .1260), (.0490, .1440), (.0400, .1660), (.0370, .1900), (.0360, .2140)]


def laces_mesh(side):
    out = []
    for z, y in LACES:
        way = np.array([0, .8, .6]) if z > .06 else np.array([0, .25, 1])
        L = to_surface(boot, of_foot([(x, y + .02 * way[1], z + .02 * way[2]) for x in (-.027, -.013, 0, .013, .027)]), way, .0022, .10)
        out.append(band(L, way, .0056, .0040, 3, 4, (.6, .6)))
    c = of_foot([(0, .2300, .0420)])[0]                            # the bow
    for s in (1, -1):
        out.append(band([c, c + v(.018 * s, .010, .010), c + v(.030 * s, -.002, .012), c + v(.018 * s, -.012, .012), c + v(.002 * s, -.002, .006)], (0, .1, 1), .0046, .0030, 7, 4, (0, 0)))
    m = together(*out)
    return m if side > 0 else other(m)


# ---- hair ----------------------------------------------------------------------------------------------------------
TILT, CAP = turn(-34, 0, 0), np.array([0, .0330, -.0130], F)


def cap_frame(q):
    return (q - CAP) @ TILT


def cap_mesh():
    rows = [(-.036, -4, .0020), (-.034, 0, .0130), (-.018, 0, .0170), (.000, 0, .0185), (.014, 12, .0195), (.022, 28, .0205), (.026, 46, .0215), (.028, 64, .0220), (.028, 80, .0215)]
    P, W, T = rounds(scalp, CAP, TILT, 26, rows, .0210)
    P = P - W * (.012 * ease(.030, .060, P[:, 2]) * (P[:, 1] < .118))[:, None]   # it stays well under the fringe
    return on_head((P, W, T))


FRINGE = 7                                                         # how many broad, blunt locks it is cut in


def fringe_mesh():
    cols, rows = FRINGE * 4, 6
    t, s = np.meshgrid(np.linspace(0, 1, rows + 1), np.linspace(-1, 1, cols + 1), indexing="ij")
    t, s = t.ravel(), s.ravel()
    lock = np.abs(np.sin((s + 1) / 2 * FRINGE * np.pi))
    az = np.radians(s * 80)
    low = 12.5 - 5.5 * np.abs(s) ** 3 + 1.6 * (1 - lock) ** 2                # degrees above the eyes' height: a little longer at the temples
    el = np.radians(np.interp(t, np.linspace(0, 1, rows + 1), [76, 60, 45, 31, 18, 0, 0]))
    el = np.where(t > .7, np.radians(low), el)
    c = np.array([0, .0300, .0000])
    d = np.stack([np.cos(el) * np.sin(az), np.sin(el), np.cos(el) * np.cos(az)], 1)
    out = np.interp(t, np.linspace(0, 1, rows + 1), [.0170, .0225, .0215, .0190, .0165, .0140, .0010]) - .0030 * (1 - lock) ** 2 * ease(.2, .6, t) * (t < .95)
    P = to_surface(FORM, c + d * .11, d, out, .10)
    m = finish(P, net(rows + 1, cols + 1), d.astype(F))
    return on_head(m)


def hairband_mesh():
    a = np.radians(np.linspace(-80, 80, 13))
    d = np.stack([np.sin(a), np.cos(a), 0 * a], 1) @ turn(-3, 0, 0).T
    P = to_surface(scalp, np.array([0, .030, .0090]) + d * .11, d, .0195, .10)
    return on_head(band(P, d, .0044, .0034, 14, 4, (0, 0)))


SIDE = [(-.020, .014), (-.008, .014), (.004, .010), (.014, .002), (.024, -.008), (.034, -.012), (.043, -.004), (.050, .022)]


def side_mesh(side):
    z, low = np.array(SIDE, F).T
    n = len(z) - 1

    def at(s, t):
        Z, L = np.interp(t * n, np.arange(n + 1), z), np.interp(t * n, np.arange(n + 1), low)
        return np.stack([np.full(len(s), .10), .062 + (L - .062) * s, Z], 1)
    m = pad(FORM, 5, n, at, (1, 0, .10), lambda s, t: .0095 + 0 * s, .0004, .40)
    return on_head(m if side > 0 else other(m))


def body_hold(p):
    """What the hair lies on: the jumper's body and shoulders (not the arms, which come and go), the neck and the head."""
    q = left(p)
    b = smin(sleeve(q, BODY, UP)[0], egg(q, (.064, 1.056, .098), (.072, .070, .058)), .065)
    b = smin(b, ball(q, S + v(-.014, -.006, 0), .084), .055)
    return smin(b, ME.in_head(FORM)(p), .03)


def faced(rows, ways):
    """Points with the ways they face, given at some of them and eased in between."""
    k, w = np.array([a for a, _ in ways], float), np.array([b for _, b in ways], float)
    at = np.arange(len(rows))
    return np.concatenate([np.asarray(rows, float), np.stack([np.interp(at, k, w[:, c]) for c in range(3)], 1)], 1)


def behind(name, x, z, end, wide, wave, beside, over=0.):
    """A lock that falls down the back: x and z at the crown, the nape, the shoulders, the middle and its end."""
    ys = [1.545, 1.470, 1.385, 1.280, 1.160, 1.030, (1.030 + end) / 2, end]
    at = [0, .8, 1.6, 2.4, 3.2, 4, 4.5, 5]
    X, Z = np.interp(at, range(6), x), np.interp(at, range(6), z)
    side = x[3] / .19
    return HR.Lock(name, faced(np.stack([X, ys, Z], 1), [(0, (side * .8, .35, -1)), (2, (side, .05, -1)), (7, (side * .7, 0, -1))]), wide, .030, wave, .26, body_hold, over, beside)


def before(name, s, xs, ys, zs, wide, thick, wave, free, beside, over=0., limp=1.):
    """A lock that comes forward over the shoulder and hangs down the front."""
    ways = [(0, (1, .10, .1)), (2, (1, .10, .15)), (3, (.75, .60, .30)), (4, (.45, .40, .90)), (len(xs) - 1, (.25, .0, 1))]
    rows = faced(np.stack([xs, ys, zs], 1), ways)
    return HR.Lock(name, rows * [s, 1, 1, s, 1, 1], wide, thick, wave, free, body_hold, over, beside, limp)


# The long hair: five broad locks down the back and one behind each shoulder, two over each shoulder to the front.
# Left and right are cut a little differently.
BACK = [behind("hair_b", (0, 0, .004, .006, -.004, .004), (-.146, -.160, -.150, -.170, -.190, -.170), .845, .078, (.017, .30, .4), ("hair_cl", "hair_cr"), .014),
        behind("hair_cl", (.052, .066, .078, .096, .098, .086), (-.132, -.146, -.142, -.166, -.184, -.166), .872, .074, (.019, .29, 2.6), ("hair_dl",)),
        behind("hair_cr", (-.052, -.066, -.080, -.094, -.100, -.092), (-.132, -.146, -.142, -.166, -.184, -.166), .860, .074, (.019, .31, 5.1), ("hair_dr",)),
        behind("hair_dl", (.088, .112, .134, .162, .168, .152), (-.082, -.092, -.096, -.128, -.142, -.128), .915, .068, (.020, .28, 4.4), ("hair_el",), .008),
        behind("hair_dr", (-.088, -.112, -.136, -.164, -.166, -.146), (-.082, -.092, -.096, -.128, -.142, -.128), .930, .068, (.020, .29, 1.2), ("hair_er",), .008),
        behind("hair_el", (.096, .128, .164, .204, .212, .196), (-.040, -.052, -.054, -.074, -.078, -.066), .985, .056, (.018, .26, 5.8), (), .004),
        behind("hair_er", (-.096, -.128, -.162, -.200, -.210, -.198), (-.040, -.052, -.054, -.074, -.078, -.066), .970, .056, (.018, .27, 3.0), (), .004)]
FRONT = {s: [before(f"hair_f{n}", s, (.092, .118, .128, .134, .126, .112, .100, .094), (1.545, 1.455, 1.365, 1.275, 1.180, 1.080, .985, e1), (-.012, -.030, -.030, .022, .112, .178, .192, .184), .050, .027, (.016, .27, a1), .27, (f"hair_g{n}",), .003),
             before(f"hair_g{n}", s, (.094, .130, .154, .172, .176, .166, .154, .146), (1.535, 1.440, 1.350, 1.262, 1.170, 1.075, .990, e2), (-.030, -.052, -.050, .000, .066, .116, .132, .126), .052, .027, (.017, .28, a2), .27, (f"hair_e{n}",), .003)]
         for s, n, e1, a1, e2, a2 in ((1, "l", .905, .3, .940, 2.2), (-1, "r", .930, 3.4, .915, 5.2))}
LOCKS = BACK + FRONT[1] + FRONT[-1]


def back_mesh():
    return HR.swept(BACK, ME.rig)


def under_mesh():
    """What closes the gaps between the locks: one broad, plain fall of hair close to the back."""
    rows = [(1.520, .104, -.062, .070), (1.440, .124, -.070, .074), (1.360, .140, -.076, .072), (1.270, .156, -.096, .062), (1.170, .160, -.138, .040), (1.080, .150, -.160, .026), (1.000, .136, -.166, .018), (.940, .112, -.164, .008)]
    f = np.linspace(0, 2 * np.pi, 14, endpoint=False)
    P = np.concatenate([np.stack([w * np.sin(f), np.full(14, y), z + d * np.cos(f)], 1) for y, w, z, d in rows]).astype(F)
    C = np.concatenate([np.tile([0, y, z], (14, 1)) for y, w, z, d in rows])
    P, N, T = finish(P, net(len(rows), 14, True), P - C.astype(F))
    return P, N, T, dict(W=HR.between(P, BACK[:5], ME.rig))


def front_mesh(side):
    return HR.swept(FRONT[side], ME.rig)


def brows_mesh():
    P, way = on_face([(.0140, .0362), (.0275, .0404), (.0460, .0410), (.0640, .0325)], .0014)
    return on_head(twice(band(P, way, ([0, .12, .45, .8, 1], [.0030, .0046, .0044, .0028, .0008]), ([0, .5, 1], [.0024, .0028, .0008]), 7, 5, (.5, .3))))


# ---- glasses, earrings, necklace -----------------------------------------------------------------------------------
RIM = [(.0092, .0045), (.0165, .0185), (.0375, .0232), (.0590, .0242), (.0712, .0175), (.0672, -.0060), (.0550, -.0225), (.0370, -.0278), (.0190, -.0222), (.0100, -.0090)]


def rim_z(x):
    return .1030 - (x / .072) ** 2 * .0170


def glasses_mesh():
    rim = hoop([(x, y, rim_z(x)) for x, y in RIM], (0, 0, 1), .0014, .0014, 20, 4)
    bridge = band([(-.0095, .0085, rim_z(.0095)), (-.004, .0125, .1045), (.004, .0125, .1045), (.0095, .0085, rim_z(.0095))], (0, 0, 1), .0013, .0013, 3, 4, (0, 0))
    side = [(.0710, .0178, rim_z(.0710))] + [(float(to_surface(FORM, np.array([[.10, y, z]]), (1, 0, 0), .0040, .10)[0, 0]), y, z) for y, z in ((.0150, .055), (.0110, .020), (.0060, -.012))]
    arm_ = band(side, (1, 0, 0), .0014, .0012, 5, 4, (0, .5))
    return on_head(together(twice(rim), bridge, twice(arm_)))


def earrings_mesh():
    c, r = np.array([.0925, -.0500, .0000]), .0125
    a = np.linspace(0, 2 * np.pi, 10, endpoint=False)
    return on_head(twice(hoop(np.stack([c[0] + 0 * a, c[1] + r * np.cos(a), c[2] + r * np.sin(a)], 1), (1, 0, 0), .0018, .0018, 12, 4)))


def necklace_mesh():
    P0 = np.array([(0, 1.118), (.024, 1.142), (.046, 1.180), (.062, 1.216)])
    P = to_surface(jumper, np.stack([P0[:, 0], P0[:, 1], np.full(4, .15)], 1), (0, .15, 1), .0030, .12)
    P = np.concatenate([P, [(.070, 1.246, .010), (.054, 1.262, -.052), (0, 1.266, -.078)]])
    c = to_surface(jumper, np.array([[0, 1.0930, .17]]), (0, .15, 1), .0040, .12)[0]
    way = unit([0, .22, 1])
    return together(twice(band(P, (0, .3, 1), .0024, .0022, 13, 3, (0, 0))), dome(c, way, .0175, .0050, 14))


# ---- paint: clean colours, soft shade, few lines -------------------------------------------------------------------
def bloom(x, y, r, petals, turn_=0.):
    """A flower in line: how far a spot is from its nearest drawn line."""
    a, d = np.arctan2(y, x) + turn_, np.hypot(x, y) / r
    out = np.full(len(x), 1e9, F)
    for size_, k, off in ((1., petals, 0.), (.58, max(petals - 1, 4), .5)):
        out = np.minimum(out, np.abs(d - size_ * (.78 + .22 * np.abs(np.cos((a + off * 2 * np.pi / k) * k / 2)) ** .6)))
    return np.minimum(out, np.abs(d - .16)) * r


def leaf(x, y, long, wide, at, a):
    ca, sa = np.cos(a), np.sin(a)
    u, w = (x - at[0]) * ca + (y - at[1]) * sa, -(x - at[0]) * sa + (y - at[1]) * ca
    edge = wide * np.sin(np.pi * np.clip(u / long, 0, 1) ** .8)
    return np.where((u > 0) & (u < long), np.minimum(np.abs(np.abs(w) - edge), np.abs(w) + .0002), 1e9)


def neck_ink(q):
    a, y = np.arctan2(q[:, 0], q[:, 2] + .034) * .040, q[:, 1] + .138
    d = np.minimum(bloom(a, y + .004, .0200, 6, .3), bloom(np.abs(a) - .0400, y - .004, .0150, 5, .9))
    for at, an, l in (((.012, .016), .8, .020), ((.014, -.018), -.6, .019), ((.046, -.014), -1.0, .018)):
        d = np.minimum(d, leaf(np.abs(a), y, l, .0045, at, an))
    return d


def paint_skin(p, n):
    q = to_head(p)
    m = left(q)
    c = flat(p, SKIN)
    glow = lambda at, r: np.exp(-((m - np.array(at, F)) ** 2 / np.array(r, F) ** 2).sum(1))
    c = lay(c, BLUSH, .72 * glow((.052, -.034, .066), (.021, .015, .05)) + .40 * glow((0, -.033, .105), (.011, .008, .02)))
    c = lay(c, BLUSH, .55 * ease(.081, .092, m[:, 0]) * ease(.02, -.02, q[:, 1]))
    c = lay(c, hexa("#dca084"), .40 * ease(-.100, -.118, q[:, 1]) * ease(.075, .030, q[:, 2]))
    # Mauve over the lid and into its fold, a lighter touch in the middle.
    r, t, lat = FC.round_eye(H, m)
    up, low = FC.lid_edges(H)
    on = (r < H["eye_r"] * 1.6) & (q[:, 2] > H["eye"][2]) & (t > -.12) & (t < 1.24)
    ends = ease(-.10, .12, t) * ease(1.24, .98, t)
    c = lay(c, hexa("#a274ad"), on * ends * .86 * ease(25, 9, lat - up(t)) * (lat > up(t) - 2))
    c = lay(c, hexa("#6f4c88"), on * ends * .50 * np.exp(-((lat - up(t) - 12) / 3.6) ** 2) * ease(.3, .9, t))
    c = lay(c, hexa("#d9aed0"), on * .55 * np.exp(-((lat - up(t) - 5) / 4.) ** 2 - ((t - .46) / .20) ** 2))
    c = lay(c, hexa("#b98ab4"), on * ends * .36 * np.exp(-((lat - low(t) + 4) / 3.) ** 2) * ease(.3, .9, t))
    c = lay(c, hexa("#c07a76"), on * ease(1.055, 1.02, r / H["eye_r"]))
    lip = HD.lip_mask(H, q)
    c = lay(c, hexa("#e07b72"), .94 * lip)
    c = lay(c, hexa("#f7b3a8"), .55 * lip * np.exp(-((q[:, 1] - H["mouth_y"] + .0125) / .0024) ** 2 - (q[:, 0] / .012) ** 2))
    c = lay(c, hexa("#6b2030"), HD.mouth_mask(H, FORM, q))
    c = lay(c, hexa("#c07e66"), .70 * np.exp(-((m[:, 0] - .0056) ** 2 / .0028 ** 2 + (q[:, 1] + .0415) ** 2 / .0018 ** 2)) * (q[:, 2] > .092))
    return lay(c, INK, .74 * line(neck_ink(q), .0017, .0006) * ease(-.106, -.114, q[:, 1]) * ease(-.05, -.03, q[:, 2]))


def paint_hand(p, n):
    f, q = ME.figure, left(p)
    m = n * np.where(p[:, :1] < 0, np.array([-1, 1, 1], F), np.array([1, 1, 1], F))
    c = ME.finger_glow(p, flat(p, SKIN), BLUSH)
    R = f.R["hand_l"].astype(F)
    back, along = R @ v(0, 1, 0), R @ v(1, 0, 0)
    across = np.cross(back, along)
    k = (q - f.at["hand_l"].astype(F))
    x, y, on = k @ across, k @ along, m @ back
    d = np.minimum(bloom(x, y - .048, .0200, 6, .2), bloom(x + .003, y - .012, .0130, 5, .5))
    for at, an, l in (((.016, .060), .8, .020), ((-.016, .060), 2.3, .020), ((.014, .030), -.7, .018), ((-.014, .030), 3.8, .018)):
        d = np.minimum(d, leaf(x, y, l, .0042, at, an))
    c = lay(c, INK, .72 * line(d, .0018, .0006) * ease(.25, .55, on) * ease(-.030, -.020, y) * ease(.088, .076, y))
    for name in ("thumb", "index", "middle", "ring", "pinky"):     # dark red nails
        a, b = f.at[f"{name}_03_l"].astype(F), f.at[f"{name}_04_leaf_l"].astype(F)
        long, d_ = np.linalg.norm(b - a), unit(b - a)
        up = f.R[f"{name}_03_l"].astype(F) @ (v(0, .85, .53) if name == "thumb" else v(0, 1, 0))
        up = unit(up - (up @ d_) * d_)
        e = q - a
        u, w = (e @ d_) / long, e @ np.cross(d_, up)
        c = lay(c, hexa("#8f2f4a"), .96 * ease(1.08, .94, np.hypot((u - .86) / .42, w / .0072)) * ease(.05, .30, m @ up) * (np.abs(e @ up) < .02))
    return c


def paint_hair(p, n):
    """Black with a violet sheen: a broad band of light round the crown, a softer one lower down."""
    q = to_head(p)
    r = np.sqrt((q[:, 0] / 1.0) ** 2 + (q[:, 2] + .012) ** 2)
    a = np.arctan2(q[:, 0], q[:, 2] + .012)
    high = q[:, 1] + .010 * np.cos(a * 3) - .30 * np.maximum(.06 - r, 0)
    c = lay(flat(p, HAIR), SHINE, .66 * ease(.0125, .0070, np.abs(high - .076)) * (r > .045))
    c = lay(c, SHINE, .34 * ease(.034, .018, np.abs(p[:, 1] - 1.255 + .030 * np.cos(p[:, 0] * 16))))
    return lay(c, hexa("#2a2333"), .45 * ease(1.02, .90, p[:, 1]))


def paint_fringe(p, n):
    q = to_head(p)
    s = np.degrees(np.arctan2(q[:, 0], q[:, 2])) / 80
    lock_ = np.abs(np.sin((s + 1) / 2 * FRINGE * np.pi))
    c = lay(flat(p, HAIR), SHINE, .66 * ease(.0095, .0055, np.abs(q[:, 1] - .0850 - .003 * lock_)) * ease(1, .85, np.abs(s)))
    return lay(c, hexa("#2a2333"), .60 * ease(.15, .05, lock_) * ease(.092, .070, q[:, 1]) + .45 * ease(.062, .054, q[:, 1]))


def paint_jumper(p, n):
    q = left(p)
    b, (a, s, t) = sleeve(q, BODY, UP)[0], arm(q)
    open_ = 1 - ease(1.150, 1.110, q[:, 1]) * (q[:, 0] > .09) * ease(.09, .06, np.abs(b - a - .010))         # under the arm: no fold drawn, for when it lifts
    ridge, fold = worn(jumper, p, n, .016)
    c = lay(lay(flat(p, KNIT), KNIT2, .42 * ridge), KNIT0, .45 * fold * open_)
    c = lay(c, KNIT0, .28 * ease(.96, .88, q[:, 1]))
    return lay(c, KNIT0, .55 * line(b - a - .010, .0050, .001) * (q[:, 0] > .12) * (a > -.03) * (b > -.03) * open_)


def ribbed(p, a, k, c=KNIT):
    return lay(times(flat(p, c), .80 + .26 * (.5 + .5 * np.cos(a * k))), KNIT0, 0 * a)


def paint_cuffs(p, n):
    q = left(p)
    d = unit(W - E)
    u = unit(v(0, 0, 1) - d[2] * d)
    e = q - E
    return ribbed(p, np.arctan2(e @ np.cross(d, u), e @ u), 20)


def paint_neckband(p, n):
    return ribbed(p, np.arctan2(p[:, 0], p[:, 2] + .010), 34)


def paint_trousers(p, n):
    q = left(p)
    x, y, z = q.T
    c = soft(flat(p, TROUSER), p, n, trousers, DARK, hexa("#8a8091"), .016)
    c = lay(c, hexa("#464050"), .20 * ease(.40, .25, y))
    e = np.hypot(x - .195, y - .885) - .098
    lines = np.maximum(line(z - .004, .0040, .0008) * (x > .13), line(p[:, 0], .0040, .0008) * (y > .665))
    lines = np.maximum(lines, line(e, .0040, .0008) * (z > .02) * (y < .850) * (x > .06))
    lines = np.maximum(lines, line(poly(x, y, [(.036, .835), (.128, .835), (.126, .752), (.082, .730), (.038, .752)]), .0040, .0008) * (z < -.03))
    return lay(c, hexa("#403a4a"), .75 * lines)


def paint_turnups(p, n):
    c = lay(flat(p, TROUSER * 1.10), hexa("#8a8091"), .30 * ease(.278, .288, p[:, 1]))
    return lay(c, hexa("#403a4a"), .5 * line(p[:, 1] - .2360, .0036, .0008))


def paint_belt(p, n):
    a = np.arctan2(p[:, 0], p[:, 2])
    r = np.hypot(p[:, 0], p[:, 2])
    mid = np.interp(np.abs(a), np.radians([0, 90, 180]), [.850, .862, .869])
    along = a * .140
    m = np.mod(along + .0150, .030) - .0150
    out = np.hypot(m, p[:, 1] - mid)
    on = (n * np.stack([p[:, 0], 0 * r, p[:, 2]], 1) / np.maximum(r, 1e-6)[:, None]).sum(1) > .5
    c = lay(flat(p, LEATHER), hexa("#6f6577"), .4 * line(np.abs(p[:, 1] - mid) - .0155, .0030, .001))
    c = lay(c, METAL, on * ease(.0088, .0080, out))
    return lay(c, hexa("#2c2632"), on * ease(.0044, .0036, out))


def paint_pouch(p, n):
    q = left(p)
    lid = (poly(q[:, 2], q[:, 1], LID) < .001) & (trousers(q) > .0335)
    c = lay(flat(p, LEATHER), hexa("#6f6577"), .50 * lid)
    c = lay(c, hexa("#352f3a"), .5 * line(poly(q[:, 2], q[:, 1], LID) - .002, .0050, .001) * (q[:, 1] < .775) * (trousers(q) > .028))
    return lay(c, METAL, lid * ease(.0070, .0060, np.hypot(q[:, 1] - .7560, q[:, 2] - .003)) * (n[:, 0] > .4))


def paint_sole(p, n):
    f = foot(p)
    y = f[:, 1] - .006 * ease(.13, .21, f[:, 2]) * (f[:, 1] > .02)
    c = lay(flat(p, SOLE), hexa("#a5733f"), .45 * ease(.016, .034, y) * (np.abs(n[:, 1]) < .5))
    c = lay(c, hexa("#6d4526"), .55 * line(y - .0060, .0030, .0008) * (np.abs(n[:, 1]) < .6))
    welt = ease(.0355, .0375, y)
    c = lay(c, hexa("#4a3426"), .85 * welt)
    along = np.arctan2(f[:, 0], f[:, 2] - .06) * .10
    c = lay(c, STITCH, welt * ease(.36, .48, np.abs(np.mod(along / .0125, 1) - .5) * 2) * (n[:, 1] > -.2))
    return lay(c, hexa("#6d4526"), (n[:, 1] < -.6) * .8)


def paint_boot(p, n):
    x, y, z = foot(p).T
    c = lay(flat(p, LEATHER), hexa("#7a7084"), .34 * np.exp(-((z - .165) / .030) ** 2) * ease(.2, .9, n[:, 1]))
    front = z > np.interp(y, [.09, .13, .27], [.02, -.005, -.010])
    lines = line(z - .112 - .010 * (x / .05) ** 2, .0040, .0008) * (y > .04)
    lines = np.maximum(lines, line(np.abs(x) - np.interp(y, [.09, .27], [.0400, .0430]), .0036, .0008) * front * (y > .085))
    lines = np.maximum(lines, line(z + .046 + .10 * (y - .05), .0036, .0008) * (y < .165))
    c = lay(c, hexa("#2f2935"), .8 * lines)
    for ez, ey in LACES:
        c = lay(c, METAL, ease(.0056, .0046, np.hypot(np.abs(x) - .0290, y - ey + .002)) * front * (np.abs(z - ez) < .045))
    return c


def paint_gold(p, n):
    return times(flat(p, GOLD), .84 + .28 * ease(-.6, .9, n[:, 1]))


def paint_metal(p, n):
    return times(flat(p, METAL), .84 + .24 * ease(-.4, .9, n[:, 1]))


def seen(q):
    """The skin that can be seen: not what lies under the hair."""
    return ~((cap_frame(q)[:, 1] > -.004) & (q[:, 2] < .045)) & ~((q[:, 1] > .085))


def pieces():
    out = [
        made("skin", lambda: ME.skin(seen), paint_skin, share=1.8), made("teeth", ME.teeth, "#fdf7ef", ink=0),
        made("cap", cap_mesh, paint_hair), made("fringe", fringe_mesh, paint_fringe, share=1.2), made("hairband", hairband_mesh, "#2a2333"), made("under", under_mesh, "#2f2838", share=.6), made("back", back_mesh, HR.paint(BACK, HAIR, SHINE, hexa("#2a2333"))),
        made("brows", brows_mesh, BROW), made("glasses", glasses_mesh, paint_gold, ink=0), made("earrings", earrings_mesh, paint_gold, ink=0), made("necklace", necklace_mesh, paint_gold, ink=0),
        made("jumper", jumper_mesh, paint_jumper, dye=1), made("cuffs", cuffs_mesh, paint_cuffs, dye=1), made("neckband", neckband_mesh, paint_neckband, dye=1),
        made("trousers", trousers_mesh, paint_trousers), made("turnups", turnups_mesh, paint_turnups), made("belt", belt_mesh, paint_belt, share=1.2), made("buckle", buckle_mesh, paint_metal), made("pouch", pouch_mesh, paint_pouch),
    ]
    for side, n in ((1, "L"), (-1, "R")):
        g = lambda f, side=side: (lambda: f(side))
        out += [made("eye" + n, g(ME.eye), lambda p, n_, side=side: FC.paint_eye(H, to_head(p), side, IRIS), share=2.2), made("line" + n, lambda side=side: ME.lid_line(side, (3.8, 9.5), .22, 15.), "#241722"),
                made("side" + n, g(side_mesh), paint_hair), made("front" + n, g(front_mesh), HR.paint(FRONT[side], HAIR, SHINE, hexa("#2a2333"))), made("hand" + n, g(ME.hand), paint_hand, share=1.5),
                made("sole" + n, g(sole_mesh), paint_sole), made("boot" + n, g(boot_mesh), paint_boot), made("laces" + n, g(laces_mesh), LACE)]
    return out


# ---- how it all hangs ----------------------------------------------------------------------------------------------
def _swings():
    """What moves by itself (src/owners/owner-hair.js): the locks, the fringe, earrings, the pendant and the pouch."""
    out = [b for l in LOCKS for b in l.bones()]
    for n, x in (("_l", .055), ("_c", 0), ("_r", -.055)):
        a, b = of_head([(x, .098, .062 if x else .074)])[0], of_head([(x * 1.25, .040, .079 if x else .097)])[0]
        out.append((f"fringe{n}", "Head", [float(v_) for v_ in a], dict(tip=[float(v_) for v_ in b], hz=4.2, damp=5., air=.10, fall=.8, stir=.5, hit=.006, most=.20, beside=["fringe_c"] if x else [])))
    for n, s in (("_l", 1), ("_r", -1)):
        top = of_head([(.0925 * s, -.0375, 0)])[0]
        out.append((f"earring{n}", "Head", top, dict(tip=[float(x) for x in top - [0, .034, 0]], hz=.2, damp=2.2, air=.05, fall=1., hit=0., most=1.2)))
    out.append(("pendant", "spine_03", (0, 1.112, .166), dict(tip=[0, 1.076, .172], hz=1.2, damp=4., air=.05, fall=1., hit=.006, most=.6)))
    out.append(("pouch", "pelvis", (.196, .800, .003), dict(tip=[.216, .700, .003], hz=2.6, damp=5., air=.02, fall=1., hit=0., most=.35)))
    return out


ME.swings = _swings()

# What the hair does not pass through: round bars between two bones, and how thick.
ROUND = [dict(start="Head", a=(0, 1.508, -.030), end="Head", b=(0, 1.500, .010), r=.112), dict(start="Head", a=(-.022, 1.425, .044), end="Head", b=(.022, 1.425, .044), r=.080), dict(start="neck_01", a=(0, 1.250, -.030), end="Head", b=(0, 1.400, -.020), r=.062),
         dict(start="spine_01", a=(.066, .900, .010), end="spine_03", b=(.066, 1.130, .012), r=.134), dict(start="spine_01", a=(-.066, .900, .010), end="spine_03", b=(-.066, 1.130, .012), r=.134),
         dict(start="spine_03", a=(-.120, 1.196, -.008), end="spine_03", b=(.120, 1.196, -.008), r=.082), dict(start="spine_02", a=(-.052, 1.056, .098), end="spine_02", b=(.052, 1.056, .098), r=.076),
         dict(start="upperarm_l", a=(.158, 1.182, -.010), end="lowerarm_l", b=(.305, 1.006, -.012), r=.084), dict(start="upperarm_r", a=(-.158, 1.182, -.010), end="lowerarm_r", b=(-.305, 1.006, -.012), r=.084),
         dict(start="pelvis", a=(-.060, .800, .0), end="pelvis", b=(.060, .800, .0), r=.140)]


def fringe_hold(P):
    """The fringe stirs at its edge: the head holds its top."""
    r, q = ME.rig, to_head(P)
    k, x = ease(.092, .046, q[:, 1]) * .92, np.clip(q[:, 0] / .060, -1, 1)
    return r.of(P, Head=1 - k, fringe_l=k * np.maximum(x, 0), fringe_c=k * (1 - np.abs(x)), fringe_r=k * np.maximum(-x, 0))


def hang(name, P, T, done):
    """The weights of a piece that did not bring its own. done: those that are finished, by name."""
    r, on = ME.rig, lambda what, k=5: R.near(P, done[what][0], done[what][1], k)
    if name == "skin":
        return ME.of_neck(P)
    if name in ("eyeL", "eyeR"):
        return r.one(P, "eye_l" if name[-1] == "L" else "eye_r")
    if name == "fringe":
        return fringe_hold(P)
    if name == "earrings":
        return r.one(P, "earring_l") * (P[:, :1] > 0) + r.one(P, "earring_r") * (P[:, :1] <= 0)
    if name == "necklace":
        W, (n, l) = on("jumper", 8), R.islands(T, len(P))
        disc = l == l[np.argmin(np.abs(P[:, 0]) + np.abs(P[:, 1] - 1.0930) * 4 + (P[:, 2] < .1))]
        W[disc] = r.one(P[disc], "pendant")
        return W
    if name == "neckband":
        k = .22
        return on("jumper", 8) * (1 - k) + r.one(P, "neck_01") * k
    if name == "cuffs":
        return r.one(P, "lowerarm_l") * (P[:, :1] > 0) + r.one(P, "lowerarm_r") * (P[:, :1] <= 0)
    if name == "turnups":
        return r.one(P, "calf_l") * (P[:, :1] > 0) + r.one(P, "calf_r") * (P[:, :1] <= 0)
    if name in ("belt", "buckle"):
        return r.one(P, "pelvis")
    if name == "pouch":
        return r.one(P, "pouch")
    if name.startswith("sole"):
        return ME.of_foot(P)
    if name.startswith("boot"):
        return ME.of_foot(P, (.130, .215))
    if name.startswith("laces"):
        return R.stiff(ME.of_foot(P, (.130, .215)), T)
    return r.one(P, "Head")
