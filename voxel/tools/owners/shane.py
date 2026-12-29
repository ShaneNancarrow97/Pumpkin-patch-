"""Shane: a snug black beanie over chestnut hair, moustache and goatee, a black denim jacket open over a hoodie, cargo
trousers and black skate shoes with a white wave. Taken from the game's own drawings of him, in few, round, simple
shapes and clean colours, on the loops and weights of the base body."""
import numpy as np
from owner import *

EYES, HK = 1.478, 1.36                                             # how high his eyes are, and how much larger than life his head is
JOINTS = dict(pelvis=(0, .790, 0), spine_01=(0, .885, -.004), spine_02=(0, .965, -.008), spine_03=(0, 1.065, -.012), neck_01=(0, 1.245, -.022), Head=(0, 1.346, -.012), clavicle=(.040, 1.222, .004), upperarm=(.178, 1.205, -.012),
              lowerarm=(.330, 1.020, -.014), hand=(.456, .852, .022), thigh=(.096, .710, -.002), calf=(.107, .415, .010), foot=(.112, .118, -.022), ball=(.117, .038, .124), ball_leaf=(.117, .038, .200))
H = dict(
    base="male", ear=(.0075, -.007, .002), ear_k=.86, even=10,
    skull=((0, .0300, -.0130), (.0820, .0930, .0960)),
    mass=[("egg", (0, -.0330, .0230), (.0725, .0780, .0640), .040),
          ("rod", (.0440, -.0580, .0060), (.0, -.0980, .0640), .0265, .0205, .030),
          ("egg", (.0430, -.0370, .0560), (.0290, .0270, .0270), .030),
          ("egg", (0, -.0640, .0570), (.0380, .0250, .0360), .030),
          ("rod", (0, -.085, -.030), (0, -.320, -.044), .0400, .0440, .022)],
    marks=dict(crown=(0, .1240, -.0120), forehead=(0, .0660, .0790), brow=(0, .0250, .0880), root=(0, -.0010, .0870), tip=(0, -.0360, .1120), base=(0, -.0480, .0970), wing=(.0146, -.0410, .0945),
               crease=(0, -.0905, .0840), chin=(0, -.1050, .0835), under=(0, -.1190, .0680), throat=(0, -.1210, .0320), neck=(0, -.1650, .0120), jaw=(.0575, -.0760, .0000), cheek=(.0660, -.0330, .0480),
               temple=(.0815, .0420, -.0100), back=(0, .0280, -.1090), nape=(0, -.0560, -.0820), side=(.0620, .0650, .0470), collar=(0, -.2100, -.0900), flank=(.0420, -.1300, -.0350)),
    eye=(.0370, 0, .0600), eye_r=.0262, iris=.62,
    lids=dict(up=28, low=18, tilt=1.0, lean=.90, lean_low=1.10, span=54, out=5),
    mouth_w=.0335, mouth_y=-.0710, mouth_up=.0085, mouth_gap=.0105, mouth_z=.0900, lip_u=.0046, lip_l=.0068, lip_out=.0032, teeth=.0085)
SKIN, BLUSH, HAIR, BROW, BEARD = [hexa(c) for c in ("#f9c6a2", "#f0a084", "#64432f", "#4b3022", "#6f4a34")]
DENIM, DENIM2, HOOD, TROUSER, KNIT, CANVAS = [hexa(c) for c in ("#57505f", "#6b6373", "#443d4b", "#4c4552", "#423b49", "#3d3644")]
PIPING, METAL, WHITE, CORD, DARK = [hexa(c) for c in ("#9c7350", "#dcd3cb", "#f8f2e9", "#cbbfb2", "#2c2636")]
IRIS = ((.20, .10, .06), (.42, .24, .14), (.66, .43, .25))
ME = Owner(H, JOINTS, EYES, HK, .010, .98)
FORM, scalp, to_head, of_head, on_head, on_face, S, E, W = ME.form, ME.scalp, ME.to_head, ME.of_head, ME.on_head, ME.on_face, ME.S, ME.E, ME.W


# ---- jacket --------------------------------------------------------------------------------------------------------
BODY = spline([(0, .690, .000, .150, .112), (0, .880, .004, .158, .118), (0, 1.000, .002, .172, .122), (0, 1.105, -.004, .178, .120), (0, 1.190, -.010, .156, .102), (0, 1.258, -.018, .090, .076)], 5)
COAT = spline([(0, .690, .004, .190, .148), (0, .745, .004, .196, .152), (0, .780, .004, .202, .156), (0, .830, .008, .222, .170), (0, .930, .010, .230, .174), (0, 1.030, .004, .228, .168), (0, 1.115, -.002, .218, .154), (0, 1.192, -.010, .186, .128), (0, 1.262, -.018, .112, .094)], 5)
ARM = spline([(.080, 1.206, -.010, .058, .058), (*(S + v(-.012, -.004, 0)), .088, .087), (*(S * .55 + E * .45), .087, .085), (*E, .085, .083), (*(E * .5 + W * .5), .082, .080), (*(E * .18 + W * .82), .074, .072), (*(E * .06 + W * .94), .060, .058)], 6)
ARM, ARM_S = longer(ARM, .05)
CUFF = .880


def arm(p):
    d, s, t = sleeve(p, ARM, (0, 0, 1))
    return d, s * ARM_S, t


def coat(p):
    """The jacket as if it were buttoned up."""
    q = left(p)
    b = sleeve(q, COAT, UP, .10)[0]
    a, s, t = arm(q)
    a = a - creases(s, t, [(.46, .040, 1.4, .0060, 1.4, .0), (.60, .036, 1.4, .0050, 1.3, .0)])
    return smin(b, a, .055)


def opening(y):
    return np.interp(y, [.72, .78, .93, 1.08, 1.18, 1.25, 1.31], [.082, .076, .062, .060, .070, .086, .104]).astype(F)


def coat_cut(p):
    """Below nought where the jacket is: down to the band, out to the cuffs, open at the front and round the neck."""
    q = left(p)
    x, y, z = q.T
    _, s, _ = arm(q)
    g = np.maximum(.745 - y, (s - .985) * .44)
    g = np.maximum(g, np.minimum(opening(y) - x, z + .02))
    return np.maximum(g, -egg(q, (0, 1.305, -.020), (.112, .082, .108)))


def jacket_mesh():
    P, Q = ME.faces(*FINGERS, "Head", "thigh*", "calf*", "foot*", "ball*")
    pick = lambda p: np.maximum(coat_cut(p), np.maximum(.790 - p[:, 1], (arm(left(p))[1] - .93) * .44))
    P, Q, used = D.cut_out(P, Q, coat_cut, coat, 18, (.012, .030, 2), pick)

    def hang(T):
        W = ME.of_body(used, T, ("pelvis", "spine*", "clavicle*", "upperarm*", "lowerarm*"))
        k = .85 * ease(1.00, .80, P[:, 1]) * ease(.17, .10, np.abs(P[:, 0])) * (P[:, 2] > .05)              # the open fronts swing
        W *= (1 - k)[:, None]
        for n, on in (("coat_l", P[:, 0] > 0), ("coat_r", P[:, 0] < 0)):
            W[:, ME.rig[n]] = k * on
        return W
    return cloth(P, Q, coat, hang=hang)


FLAP = [(.098, 1.092), (.182, 1.092), (.182, 1.056), (.140, 1.032), (.098, 1.056)]
FRONT = unit([.22, .12, 1])


def flap(side):
    m = plate(coat, FLAP, lambda x, y: np.stack([x, y, np.full(len(x), .165)], 1).astype(F), FRONT, .0075, .005, 0., .012, 3)
    return m if side > 0 else other(m)


def collar(side):
    I = even([(.064, 1.190, .128), (.084, 1.240, .088), (.098, 1.272, .020), (.080, 1.278, -.060)], 24)[0]
    O = even([(.106, 1.140, .146), (.140, 1.196, .104), (.152, 1.236, .020), (.122, 1.250, -.080)], 24)[0]
    at = lambda s, t: np.stack([np.interp(t, np.linspace(0, 1, 25), I[:, k]) * (1 - s) + np.interp(t, np.linspace(0, 1, 25), O[:, k]) * s for k in range(3)], 1)
    way = lambda s, t: unit_rows(np.stack([.25 + .35 * s, .55 + .5 * t, .95 - 1.3 * t], 1).astype(F))
    m = pad(coat, 5, 9, at, way, lambda s, t: .0120 + 0 * s, -.002, .20)
    return m if side > 0 else other(m)


def chest(p):
    return sleeve(left(p), BODY, UP)[0] - .014


def hoodie_mesh():
    at = lambda s, t: np.stack([(s * 2 - 1) * .118, 1.245 - t * .505, np.full(len(s), .12)], 1)
    return pad(chest, 8, 8, at, (0, 0, 1), lambda s, t: 0 * s, 0.)


HOOD_LINE = spline([(0, 1.168, .140, .018), (.040, 1.216, .130, .028), (.092, 1.276, .080, .040), (.122, 1.302, .002, .048), (.100, 1.302, -.082, .054), (0, 1.298, -.124, .058)], 8)


def hood(p):
    q = left(p)
    d = tube(q, HOOD_LINE)
    d = smin(d, egg(q, (0, 1.236, -.150), (.116, .092, .054), turn(-14)), .045)
    return smax(d, -egg(q, (0, 1.350, -.040), (.086, .092, .098)), .024)


STRINGS = [spline([(.042, 1.200, .152), (.045, 1.150, .160), (.046, 1.085, .164), (.044, 1.010, .162)], 8), spline([(-.042, 1.200, .152), (-.046, 1.150, .160), (-.048, 1.085, .164), (-.046, 1.030, .163)], 8)]


def cord(line, r, sides=5, tip=None):
    """A thin round cord."""
    return band(line, (0, 0, 1), r, r, 9, sides, (.4, .8))


def strings_mesh():
    out = []
    for l in STRINGS:
        out += [cord(l[::4], .0050), band([l[-1] + v(0, .006, 0), l[-1] - v(0, .006, 0), l[-1] - v(0, .020, 0)], (0, 0, 1), .0070, .0070, 2, 6, (.4, .6))]
    return together(*out)


BUTTONS = [(.140, 1.0500, .0090, .0085), (None, 1.120, .0082, .0015), (None, 1.000, .0082, .0015), (None, .880, .0082, .0015), (None, .768, .0082, .0015)]


def buttons_mesh():
    out = []
    for x, y, r, off in BUTTONS:
        x = x or float(opening(np.array([y]))[0]) + .022
        c = to_surface(coat, v(x, y, .165)[None], FRONT, off)[0]
        out.append(dome(c, FRONT, r, .0050, 8))
    return twice(together(*out))


# ---- trousers ------------------------------------------------------------------------------------------------------
LEG = spline([(.082, .765, -.004, .118, .104), (.097, .685, -.004, .119, .108), (.105, .575, .004, .112, .104), (.110, .430, .010, .102, .097), (.112, .290, .002, .101, .097), (.114, .160, -.010, .106, .102), (.115, .088, -.012, .108, .103)], 6)


LEG, LEG_S = longer(LEG, .06)


def trousers(p):
    q = left(p)
    d, s, a = sleeve(q, LEG, (0, 0, 1))
    s = s * LEG_S
    d = d - creases(s, a, [(.51, .040, 3.0, .0060, 1.2, .0), (.82, .036, .6, .0080, 1.8, -.02), (.92, .028, -.8, .0080, 1.8, .02)])
    d = smin(d, egg(q, (0, .765, -.004), (.178, .115, .134)), .05)
    return smin(d, egg(q, (.068, .715, -.066), (.086, .080, .072)), .045)


def trousers_mesh():
    P, Q = ME.faces("foot*", "ball*", "upperarm*", "lowerarm*", *FINGERS)
    hem = lambda p: .094 + .10 * np.clip(p[:, 2], -.08, .10) - p[:, 1]                                     # a little higher over the laces
    P, Q, used = D.cut_out(P, Q, lambda p: np.maximum(p[:, 1] - .800, hem(p)), trousers, 18, (.012, .030, 2), lambda p: np.maximum(p[:, 1] - .800, .150 - p[:, 1]))
    return cloth(P, Q, trousers, hang=lambda T: ME.of_body(used, T, ("pelvis", "thigh*", "calf*")))


BAG, LID = [(-.060, .592), (.058, .592), (.054, .462), (-.056, .462)], [(-.066, .620), (.064, .620), (.064, .580), (-.001, .563), (-.066, .580)]


def cargo(side):
    spot = lambda z, y: np.stack([np.full(len(z), .215), y, z], 1).astype(F)
    m = together(plate(trousers, BAG, spot, (1, 0, 0), .0170, .008, 0., .014, 3), plate(trousers, LID, spot, (1, 0, 0), .0090, .005, .0160, .010, 3))
    return m if side > 0 else other(m)


# ---- shoes ---------------------------------------------------------------------------------------------------------
TOE_OUT, SHOE_K = turn(0, 8, 0), 1.10
ANKLE = np.array(JOINTS["foot"], F)
SOLE_LINE = spline([(x, z, 0) for x, z in [(0, -.080), (.036, -.066), (.049, -.022), (.050, .030), (.059, .090), (.063, .138), (.052, .182), (.022, .208), (-.012, .210), (-.041, .188), (-.054, .148), (-.053, .090), (-.044, .030), (-.046, -.022), (-.035, -.066)]], 5, True)[:, :2]


def foot(p):
    return (left(p) - np.array([ANKLE[0], 0, ANKLE[2]], F)) @ TOE_OUT / F(SHOE_K)


def of_foot(q):
    return (np.asarray(q, F) * F(SHOE_K)) @ TOE_OUT.T + np.array([ANKLE[0], 0, ANKLE[2]], F)


def outline(q, grow=0.):
    return poly(q[:, 0], q[:, 2], SOLE_LINE) - grow


def shoe(p):
    q = foot(p)
    x, y, z = q.T
    top = np.interp(z, [-.085, -.060, -.020, .030, .070, .110, .150, .190, .220], [.100, .114, .120, .114, .098, .084, .074, .066, .056]).astype(F)
    k = np.clip((y - .030) / np.maximum(top - .030, .01), 0, 1.3)
    return smax(outline(q, -.003) + .028 * k ** 2.8, y - top, .036) * SHOE_K


def sole_mesh(side):
    L = SOLE_LINE[::3]
    P, N, T = slab(L, [(0, .005), (.004, .0005), (.034, -.0015), (.041, .0035)])
    k = ease(.13, .21, P[:, 2]) * (P[:, 1] > .02)                  # the toe turns up a little
    P = P + np.stack([0 * k, .007 * k, 0 * k], 1)
    m = of_foot(P), N @ TOE_OUT.T, T
    return m if side > 0 else other(m)


def shoe_mesh(side, cols=11):
    """Rings across the foot from heel to toe, closing in a point at each end."""
    a = np.radians(np.linspace(-14, 194, cols))
    rows = [(-.040, -86), (-.040, -58), (-.040, -28), (-.034, 0), (.000, 0), (.036, 0), (.072, 0), (.106, 0), (.134, 6), (.146, 30), (.146, 58), (.146, 86)]
    P, W = [], []
    for z, lean in rows:
        f = np.radians(lean)
        d = np.stack([np.cos(a) * np.cos(f), np.sin(a) * np.cos(f), np.full(cols, np.sin(f))], 1).astype(F)
        c = np.array([.004 if z > .05 else 0, .040, z], F)
        w = d @ TOE_OUT.T
        P.append(to_surface(shoe, of_foot(c + d * .09), w, 0., .11)); W.append(w)
    P, W = np.concatenate(P), np.concatenate(W)
    m = finish(P, net(len(rows), cols), W)
    return m if side > 0 else other(m)


def laces_mesh(side):
    out = []
    for z, y in ((.110, .0880), (.082, .0985), (.054, .1095)):
        L = to_surface(shoe, of_foot([(x, y + .02, z) for x in (-.028, -.014, 0, .014, .028)]), (0, 1, .12), .0028, .10)
        out.append(band(L, (0, 1, .2), .0066, .0042, 3, 4, (.6, .6)))
    m = together(*out)
    return m if side > 0 else other(m)


# ---- hands ---------------------------------------------------------------------------------------------------------
# ---- hat, hair and beard -------------------------------------------------------------------------------------------
TILT, HAT = turn(-30, 0, 0), np.array([0, .0270, -.0130], F)
RIBS = 30


def hat_frame(q):
    u = (q - HAT) @ TILT
    return u, np.arctan2(u[:, 0], u[:, 2])


def rib(a, n=RIBS):
    return .5 + .5 * np.cos(a * n)


def hat_mesh():
    rows = [(-.006, 0, .0050), (.006, 0, .0085), (.018, 4, .0100), (.024, 18, .0115), (.026, 33, .0135), (.027, 49, .0150), (.028, 66, .0155), (.028, 80, .0150)]
    return on_head(rounds(scalp, HAT, TILT, 30, rows, .0145))


def cuff_mesh():
    rows = [(-.0150, 0, .0010), (-.0175, 0, .0090), (-.0130, 0, .0150), (-.0020, 0, .0168), (.0110, 0, .0160), (.0165, 0, .0110), (.0150, 0, .0030)]
    P, N, T = rounds(scalp, HAT, TILT, 40, rows)
    return on_head(finish(P, T, N))


def hairline(p):
    """Below nought where hair grows at the nape, below the hat."""
    y, z = p[:, 1], p[:, 2]
    line = np.interp(z, [-.17, -.075, -.050], [-.080, -.076, -.058])
    u, _ = hat_frame(p.astype(F))
    return np.maximum(line - y, np.maximum(u[:, 1] - .006, z + .050)).astype(F)


def crop_mesh():
    h = ME.head
    P, Q, _ = D.cut_out(h.P.astype(F), h.b.Q[h.keep & (h.ear[h.b.Q].max(1) < .3)], hairline, lambda p: h.face(p) - .0046, 12, (.0062, 0., 1))
    T = triangles(Q, P)
    N = mesh_normals(P, T)
    return on_head((P, N, face_out(P, N, T)))


# Broad locks swept from under the cuff across the brow to his left, and one tucked back on the right.
FRINGE = [([(-.040, .080), (-.036, .064), (-.023, .051), (-.004, .043)], .0130), ([(-.018, .084), (-.008, .066), (.010, .052), (.030, .043)], .0140), ([(.008, .084), (.022, .066), (.039, .051), (.055, .038)], .0135),
          ([(.034, .078), (.048, .060), (.060, .041), (.067, .018)], .0120), ([(-.044, .078), (-.055, .060), (-.065, .040), (-.071, .018)], .0120)]
SIDE = [(-.062, -.062), (-.050, -.046), (-.040, -.012), (-.026, .000), (-.008, .002), (.005, -.004), (.010, -.028), (.018, -.040), (.026, -.040), (.033, -.022), (.040, .006), (.046, .030)]      # how low it hangs at each depth


def fringe_mesh():
    out = []
    for k, (pts, w) in enumerate(FRINGE):
        P0 = np.array([(x, y, .055) for x, y in pts], F)
        way = unit_rows(np.stack([P0[:, 0] * 9, np.full(len(P0), .25), np.ones(len(P0))], 1).astype(F))
        P = to_surface(FORM, P0, way, np.array([.0040, .0060, .0062, .0040]) + .0006 * (k % 2), .10)
        out.append(band(P, way, (([0, .35, .72, .92, 1]), (w * .8, w, w * .74, w * .34, w * .08)), ([0, .35, 1], [.0052, .0056, .0014]), 7, 6, (0, .3)))
    return on_head(together(*out))


def side_mesh(side):
    z, low = np.array(SIDE, F).T
    n = len(z) - 1

    def at(s, t):
        Z = np.interp(t * n, np.arange(n + 1), z)
        L = np.interp(t * n, np.arange(n + 1), low)
        top = HAT[1] + (Z - HAT[2]) * .577 + .004                  # just inside the cuff
        return np.stack([np.full(len(s), .10), top + (L - top) * s, Z], 1)
    m = pad(lambda p: FORM(p), 5, n, at, (1, 0, .05), lambda s, t: .0056 + 0 * s, .0004, .30)
    return on_head(m if side > 0 else other(m))


def brows_mesh():
    P, way = on_face([(.0130, .0305), (.0280, .0352), (.0460, .0355), (.0630, .0270)], .0014)
    return on_head(twice(band(P, way, ([0, .12, .5, .85, 1], [.0040, .0060, .0056, .0034, .0010]), ([0, .5, 1], [.0026, .0030, .0010]), 7, 5, (.5, .3))))


def tash_mesh():
    P, way = on_face([(-.0010, -.0560), (.0110, -.0555), (.0230, -.0585), (.0330, -.0625), (.0400, -.0612)], .0016)
    return on_head(twice(band(P, way, ([0, .3, .62, .86, 1], [.0036, .0050, .0042, .0026, .0008]), ([0, .5, 1], [.0026, .0030, .0008]), 9, 6, (.2, .3))))


def goatee_mesh():
    wide = lambda t: np.interp(t, [0, .12, .30, .50, .68, .86, 1], [.0050, .0082, .0112, .0152, .0182, .0160, .0080])
    y = lambda t: -.0860 - t * .0345
    at = lambda s, t: np.stack([(s * 2 - 1) * wide(t), y(t), np.where(t < .7, .080, .080 - (t - .7) * .07)], 1)
    way = lambda s, t: unit_rows(np.stack([(s * 2 - 1) * .35, -.05 - 1.5 * np.maximum(t - .55, 0), np.ones(len(s))], 1).astype(F))
    return on_head(pad(FORM, 6, 9, at, way, lambda s, t: .0030 + .0040 * ease(.2, .7, t), -.0010, .45))


# ---- paint: clean colours, soft shade, few lines -------------------------------------------------------------------
def paint_skin(p, n):
    q = to_head(p)
    m = left(q)
    c = flat(p, SKIN)
    glow = lambda at, r: np.exp(-((m - np.array(at, F)) ** 2 / np.array(r, F) ** 2).sum(1))
    c = lay(c, BLUSH, .55 * glow((.050, -.036, .070), (.021, .016, .05)) + .45 * glow((0, -.036, .11), (.013, .009, .02)))
    c = lay(c, BLUSH, .60 * ease(.081, .092, m[:, 0]) * ease(.02, -.02, q[:, 1]))
    c = lay(c, hexa("#d89a7c"), .40 * ease(-.108, -.126, q[:, 1]) * ease(.075, .030, q[:, 2]))
    r, t, lat = FC.round_eye(H, m)
    up, low = FC.lid_edges(H)
    on = (r < H["eye_r"] * 1.5) & (q[:, 2] > H["eye"][2]) & (t > -.05) & (t < 1.06)
    c = lay(c, hexa("#d99a7d"), on * .45 * np.exp(-((lat - up(t) - 12) / 3.2) ** 2) * ease(0, .14, t) * ease(1.06, .9, t))
    c = lay(c, hexa("#c07a66"), on * ease(1.055, 1.02, r / H["eye_r"]))
    c = lay(c, hexa("#e0907c"), .80 * HD.lip_mask(H, q))
    c = lay(c, hexa("#74262e"), HD.mouth_mask(H, FORM, q))
    return lay(c, hexa("#b36e56"), .75 * np.exp(-((m[:, 0] - .0066) ** 2 / .0032 ** 2 + (q[:, 1] + .0470) ** 2 / .0020 ** 2)) * (q[:, 2] > .095))


def paint_hair(p, n):
    q = to_head(p)
    return lay(flat(p, HAIR), hexa("#8d6144"), .50 * ease(.2, .9, n[:, 1]) + .30 * ease(.05, .02, q[:, 1]) * (q[:, 2] > .04))


def paint_beard(p, n):
    q = to_head(p)
    return lay(flat(p, BEARD), hexa("#8a6044"), .45 * np.exp(-(q[:, 0] ** 2 / .014 ** 2 + (q[:, 1] + .110) ** 2 / .010 ** 2)))


def paint_hat(p, n):
    u, a = hat_frame(to_head(p))
    return lay(times(flat(p, KNIT), .90 + .20 * rib(a) * ease(.115, .06, u[:, 1])), hexa("#6d6684"), .25 * ease(.3, 1, n[:, 1]))


def paint_cuff(p, n):
    u, a = hat_frame(to_head(p))
    return lay(times(flat(p, KNIT * 1.14), .88 + .22 * rib(a)), DARK, .45 * ease(.0135, .0175, np.abs(u[:, 1])))


def paint_jacket(p, n):
    q = left(p)
    x, y, z = q.T
    b, (a, s, t) = sleeve(q, COAT, UP, .10)[0], arm(q)
    on = ease(-.002, .002, b - a - .012) * (x > .13)
    front, back = (z > .02) * (1 - on), (z < -.02) * (1 - on)
    w = opening(y)
    c = lay(flat(p, DENIM), DENIM2, np.clip(ease(.790, .786, y) * (1 - on) + ease(CUFF, CUFF + .004, s) * on, 0, 1) * .75)
    pit = ease(1.185, 1.165, y) * ease(.10, .12, x) * ease(.030, .012, np.abs(b - a - .010))                  # under the arm
    c = lay(c, hexa("#9690aa"), .30 * worn(coat, p, n)[0])
    c = lay(c, DARK, .40 * worn(coat, p, n)[1] * (1 - ease(1.170, 1.130, y) * (x > .10) * ease(.09, .06, np.abs(b - a - .010))))
    c = lay(c, hexa("#4c4661"), .20 * ease(.98, .76, y))
    lines = np.maximum(line(x - w - .042, .0040, .0008) * front * (y > .792) * (y < 1.17), line(y - .789, .0040, .0008) * (1 - on))
    lines = np.maximum(lines, np.maximum(line((s - CUFF) * .42, .0040, .0008) * on, line(b - a - .010, .0044, .001) * (x > .12) * (a > -.03) * (b > -.03) * (1 - pit)))
    lines = np.maximum(lines, line(y - 1.128, .0040, .0008) * (back + front * (x > w + .044)))
    lines = np.maximum(lines, line(x - .062 - .024 * (y - .789) / .34, .0040, .0008) * back * (y < 1.128) * (y > .789))
    c = lay(c, PIPING, .85 * lines)
    return lay(c, DARK, inner(coat, p, n) * .85)


def paint_flap(p, n):
    q = left(p)
    return lay(flat(p, DENIM2), PIPING, .85 * line(poly(q[:, 0], q[:, 1], FLAP) + .0065, .0036, .0008) * (q[:, 1] < 1.084))


def paint_collar(p, n):
    return lay(flat(p, DENIM2), PIPING, .85 * line(coat(left(p)) - .0085, .0034, .001))


def paint_hood(p, n):
    return soft(flat(p, HOOD), p, n, hood, DARK, hexa("#77718e"), .016)


def paint_hoodie(p, n):
    e = np.abs(p[:, 0]) - np.interp(p[:, 1], [1.130, 1.200, 1.27], [0, .044, .090])                       # the V at the neck
    return lay(lay(flat(p, HOOD * .94), hexa("#77718e"), .55 * line(e, .0056, .001) * (p[:, 1] > 1.13)), DARK, .35 * ease(.045, .075, np.abs(p[:, 0])))


def paint_trousers(p, n):
    q = left(p)
    x, y, z = q.T
    c = soft(flat(p, TROUSER), p, n, trousers, DARK, hexa("#8b85a0"), .016)
    c = lay(c, hexa("#48425c"), .22 * ease(.35, .08, y))
    lines = line(z + .002, .0040, .0008) * (x > .13) * ((y < .452) | (y > .628))
    lines = np.maximum(lines, line(np.hypot(x - .190, y - .765) - .088, .0040, .0008) * (z > .02) * (y < .765))
    lines = np.maximum(lines, line(p[:, 0], .0040, .0008) * (y > .66))
    return lay(lay(c, hexa("#443e58"), .75 * lines), DARK, inner(trousers, p, n) * .85)


def paint_cargo(p, n):
    q = left(p)
    lid = (poly(q[:, 2], q[:, 1], LID) < .001) & (trousers(q) > .0165)
    c = lay(flat(p, TROUSER * 1.07), hexa("#837d98"), .50 * lid)
    return lay(c, hexa("#443e58"), .50 * ease(.0145, .010, trousers(q)) + .5 * line(poly(q[:, 2], q[:, 1], LID) - .002, .0050, .001) * (q[:, 1] < .60) * (trousers(q) > .012))


def paint_sole(p, n):
    y = p[:, 1] / SHOE_K
    c = lay(flat(p, WHITE), DARK, line(y - .0305, .0034, .0008) * (np.abs(n[:, 1]) < .6))
    return lay(c, hexa("#b5a58d"), (n[:, 1] < -.6) * .8)


def paint_shoe(p, n):
    q = foot(p)
    x, y, z = q.T
    side = np.abs(n[:, 0]) > .30
    zs, ys = [-.066, -.036, -.006, .026, .056, .088], [.0480, .0510, .0625, .0745, .0700, .0500]
    wide = np.interp(z, zs, [.0070, .0110, .0128, .0120, .0104, .0060])
    c = lay(flat(p, CANVAS), hexa("#6d6684"), .30 * ease(.4, 1, n[:, 1]))
    c = lay(c, WHITE, side * (z > -.066) * (z < .088) * ease(wide / 2 + .0008, wide / 2 - .0008, np.abs(y - np.interp(z, zs, ys))))
    return lay(c, hexa("#77718e"), .7 * line(z - .142 - .012 * (x / .05) ** 2, .0036, .0008))


def paint_strings(p, n):
    tip = np.where(p[:, 0] > 0, STRINGS[0][-1, 1], STRINGS[1][-1, 1])
    return lay(flat(p, CORD), METAL, ease(tip + .008, tip + .006, p[:, 1]))


def skin_mesh():
    return ME.skin(lambda q: hat_frame(q)[0][:, 1] < .012)         # nothing under the hat


def paint_hand(p, n):
    return ME.finger_glow(p, flat(p, SKIN), BLUSH)


def pieces():
    out = [
        made("skin", skin_mesh, paint_skin, share=1.7), made("teeth", ME.teeth, "#fdf7ef", ink=0),
        made("crop", crop_mesh, paint_hair), made("fringe", fringe_mesh, paint_hair), made("brows", brows_mesh, BROW), made("tash", tash_mesh, BROW * 1.15), made("goatee", lambda: ME.with_jaw(goatee_mesh()), paint_beard),
        made("hat", hat_mesh, paint_hat, dye=1), made("cuff", cuff_mesh, paint_cuff, dye=1),
        made("jacket", jacket_mesh, paint_jacket), made("hoodie", hoodie_mesh, paint_hoodie), Piece("hood", hood, v(-.19, 1.10, -.23), v(.19, 1.38, .19), .0050, 700, paint_hood, quads=True, soft=.007),
        made("strings", strings_mesh, paint_strings), made("buttons", buttons_mesh, lambda p, n: times(flat(p, METAL), .86 + .22 * ease(-.2, .9, n[:, 1]))),
        made("trousers", trousers_mesh, paint_trousers),
    ]
    for side, n in ((1, "L"), (-1, "R")):
        g = lambda f, side=side: (lambda: f(side))
        out += [made("eye" + n, g(ME.eye), lambda p, n_, side=side: FC.paint_eye(H, to_head(p), side, IRIS), share=2.2), made("line" + n, g(ME.lid_line), "#40261f"),
                made("side" + n, g(side_mesh), paint_hair), made("collar" + n, g(collar), paint_collar), made("flap" + n, g(flap), paint_flap), made("cargo" + n, g(cargo), paint_cargo), made("hand" + n, g(ME.hand), paint_hand),
                made("sole" + n, g(sole_mesh), paint_sole), made("shoe" + n, g(shoe_mesh), paint_shoe), made("laces" + n, g(laces_mesh), WHITE)]
    return out


# ---- how it all hangs ----------------------------------------------------------------------------------------------
_cord = dict(hz=.5, damp=2.6, air=.12, fall=1., stir=.6, hit=.010, most=1.1)
ME.swings = [(f"string{n}{k + 1}", "spine_03" if k == 0 else f"string{n}1", STRINGS[i][int(len(STRINGS[i]) * a)], dict(tip=[float(x) for x in STRINGS[i][int((len(STRINGS[i]) - 1) * b)]], **_cord))
             for i, n in enumerate(("_l", "_r")) for k, (a, b) in enumerate(((.12, .55), (.55, 1.)))]
ME.swings += [(f"coat{n}", "spine_02", (.120 * s, .990, .120), dict(tip=[.105 * s, .760, .165], hz=3.4, damp=5., air=.05, fall=.6, stir=.5, hit=0., most=.32)) for n, s in (("_l", 1), ("_r", -1))]

# What hair and cords do not swing through: round bars between two bones, and how thick.
ROUND = [dict(start="spine_01", a=(.060, .980, .010), end="spine_03", b=(.060, 1.260, .012), r=.128), dict(start="spine_01", a=(-.060, .980, .010), end="spine_03", b=(-.060, 1.260, .012), r=.128)]


def hang(name, P, T, done):
    """The weights of a piece that did not bring its own. done: those that are finished, by name."""
    r, on = ME.rig, lambda what, k=5: R.near(P, done[what][0], done[what][1], k)
    if name == "skin":
        return ME.of_neck(P)
    if name in ("eyeL", "eyeR"):
        return r.one(P, "eye_l" if name[-1] == "L" else "eye_r")
    if name == "hoodie":
        f = ME.figure
        return R.near(P, f.P, r.body(f, f.b.W, ("spine_01", "spine_02", "spine_03")), 8)
    if name == "hood":
        k = .40 * ease(1.235, 1.315, P[:, 1])
        return r.of(P, spine_03=1 - k, neck_01=k)
    if name == "strings":
        W = np.zeros((len(P), r.n), F)
        for n, s in (("_l", P[:, 0] > 0), ("_r", P[:, 0] < 0)):
            y0, y1 = r.at[r[f"string{n}1"]][1], r.at[r[f"string{n}2"]][1]
            a, b = ease(y0 + .015, y0 - .020, P[:, 1]), ease(y1 + .022, y1 - .022, P[:, 1])
            W += r.of(P, spine_03=(1 - a) + 1e-6, **{f"string{n}1": a * (1 - b), f"string{n}2": a * b}) * s[:, None]
        return W
    if name in ("buttons", "flapL", "flapR"):
        return R.stiff(on("jacket"), T) if name == "buttons" else on("jacket")
    if name.startswith("collar"):
        return on("jacket", 8)
    if name.startswith("cargo"):
        return on("trousers", 8)
    if name[:4] in ("sole", "shoe"):
        return ME.of_foot(P)
    if name.startswith("laces"):
        return R.stiff(ME.of_foot(P), T)
    return r.one(P, "Head")
