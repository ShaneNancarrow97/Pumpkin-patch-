"""What the range wears: where the moon falls on it, where snow and ice lie, how far the woods climb. Each is a smooth
field that crosses one half exactly at an edge, so the shader (src/village-mountains.js) can cut every edge clean."""
import numpy as np
from numba import njit, prange
from scipy.ndimage import gaussian_filter as blur, maximum_filter
from sculpt import REALM, RIM, X0, Z0, beyond, ease, fbm

CENTRE = ((REALM[0] + REALM[2]) / 2, (REALM[1] + REALM[3]) / 2)


def moon(x, z):
    """A painter's moon: wherever the player looks, light comes low from the right and a little behind them."""
    dx, dz = x - CENTRE[0], z - CENTRE[1]
    r = np.hypot(dx, dz) + 1e-6
    dx, dz = dx / r, dz / r
    lx, lz, ly = dz * .86 - dx * .24, -dx * .86 - dz * .24, .56
    k = 1 / np.sqrt(lx * lx + ly * ly + lz * lz)
    return lx * k, ly * k, lz * k


@njit(cache=True, parallel=True)
def shaded(h, lx, ly, lz, cell, reach):
    """How far each spot stands clear of (above 0) or inside (below 0) the shadow the range throws on itself."""
    nz, nx = h.shape
    out = np.empty(h.shape, np.float32)
    for j in prange(nz):
        for i in range(nx):
            f = 1 / np.sqrt(lx[j, i] ** 2 + lz[j, i] ** 2)
            ax, az, up = lx[j, i] * f, lz[j, i] * f, ly[j, i] * f
            least = 9.
            s = 1.5
            while s < reach:
                u, v = i + ax * s, j + az * s
                a, b = int(u), int(v)
                if a < 0 or b < 0 or a >= nx - 1 or b >= nz - 1:
                    break
                u -= a
                v -= b
                g = (h[b, a] * (1 - u) + h[b, a + 1] * u) * (1 - v) + (h[b + 1, a] * (1 - u) + h[b + 1, a + 1] * u) * v
                least = min(least, (h[j, i] + up * s * cell - g) / (s * cell) ** .5)
                s += 1 + s * .04
            out[j, i] = least
    return out


def fields(h, cell=1.):
    nz, nx = h.shape
    x, z = np.meshgrid(X0 + np.arange(nx) * cell, Z0 + np.arange(nz) * cell)
    d = beyond(x, z)
    lx, ly, lz = moon(x, z)
    def lit(r):
        g = blur(h, r / cell) if r else h
        gz, gx = np.gradient(g, cell)
        return (-gx * lx + ly - gz * lz) / np.sqrt(1 + gx * gx + gz * gz), np.hypot(gx, gz)
    broad, steep = lit(2.8)
    fine, sharp = lit(1.)
    cast = blur(shaded(h, lx, ly, lz, cell, 130 / cell), .7 / cell)
    face = .72 * broad + .28 * fine
    light = .5 + np.clip(np.minimum((face - .40) * 1.6, cast * .55), -.5, .5)
    # Hollows (below 0) and crests (above 0).
    bump = h - blur(h, 5 / cell)
    small = h - blur(h, 1.6 / cell)
    north = ease(-.4, .9, (z - CENTRE[1]) / (np.hypot(x - CENTRE[0], z - CENTRE[1]) + 1))
    line = RIM + 27 + 17 * ease(50, 130, d) * ease(40, 74, blur(maximum_filter(h, int(50 / cell)), 16 / cell)) + 7 * fbm(x, z, 40, 2, 71) + 3 * fbm(x, z, 9, 2, 73)
    snow = .5 + np.clip((h - line) / 26 - np.maximum(steep - .96, 0) * 1.15 - bump * .060 - np.maximum(sharp - 1.4, 0) * .55 + ease(66, 92, h) * .26, -.5, .5)
    ice = .5 + np.clip(ease(38, 54, h) * (-bump * .13 - .05 + .10 * fbm(x, z, 19, 2, 91)) + ease(66, 96, h) * .10 - .04, -.5, .5)
    wood = .5 + np.clip((RIM + 17 + 7 * fbm(x, z, 30, 2, 81) - h) / 20 - np.maximum(steep - .85, 0) * .9 + fbm(x, z, 3.2, 2, 83) * .16, -.5, .5)
    ink = np.clip(.5 + small * .55, 0, 1)
    return dict(light=light, snow=snow, ice=ice, wood=wood, ink=ink, steep=steep, far=d)


lin = lambda c: np.where((v := np.array([int(c[k:k + 2], 16) for k in (1, 3, 5)]) / 255) <= .04045, v / 12.92, ((v + .055) / 1.055) ** 2.4)
srgb = lambda c: np.where(c <= .0031308, c * 12.92, 1.055 * np.maximum(c, 1e-9) ** (1 / 2.4) - .055)
TONES = dict(snow=("#f0e9ff", "#b9b2ea", "#7f80cf"), ice=("#c2efff", "#7fbdf0", "#5580d2"), rock=("#9a86b6", "#675c96", "#433f7a"), wood=("#4a6a78", "#354f68", "#2a3a5c"),
             haze=("#6a55a6", "#8f6aa8"))


def cut(v, w=.03):
    return np.clip((v - .5) / w + .5, 0, 1)


def tones(f, h, w=.03):
    """The same mixing the shader does, for looking at here."""
    c = {k: [lin(q) for q in v] for k, v in TONES.items()}
    full, half = cut(f["light"], w)[..., None], cut(f["light"] + .11, w)[..., None]
    def dress(k):
        a, b, s = c[k]
        return s + (b - s) * half + (a - b) * full
    grain = (1 + (f["ink"] - .5) * .34)[..., None]
    out = dress("rock") * grain
    out = out + (dress("wood") * grain - out) * cut(f["wood"], w * 1.4)[..., None]
    white = dress("snow")
    white = white + (dress("ice") - white) * cut(f["ice"], w * 3)[..., None] * .8
    return out + (white - out) * cut(f["snow"], w)[..., None]


@njit(cache=True, parallel=True)
def look(h, rgb, x0, z0, cell, ex, ey, ez, yaw, fov, W, H, up, haze0, haze1, sky, thick):
    """The field seen from a spot, column by column (a height field needs no more)."""
    out = np.empty((H, W, 3), np.float32)
    f = H / 2 / np.tan(fov / 2)
    nz, nx = h.shape
    for px in prange(W):
        for py in range(H):
            t = py / H
            for c in range(3):
                out[py, px, c] = sky[0, c] * (1 - t) + sky[1, c] * t
        a = np.arctan((px + .5 - W / 2) / f)
        dx, dz, deep = np.sin(yaw + a), np.cos(yaw + a), np.cos(a)
        top = -1e9
        s = 20.
        while s < 620:
            u, v = (ex + dx * s - x0) / cell, (ez + dz * s - z0) / cell
            i, j = int(u), int(v)
            if 0 <= i < nx - 1 and 0 <= j < nz - 1:
                u -= i
                v -= j
                y = (h[j, i] * (1 - u) + h[j, i + 1] * u) * (1 - v) + (h[j + 1, i] * (1 - u) + h[j + 1, i + 1] * u) * v
                e = f * (y - ey) / (s * deep)
                if e > top:
                    r0, r1 = int(np.ceil(up * H - e)), int(np.ceil(up * H - top)) if top > -1e8 else H
                    m = 1 - np.exp(-(s / thick) ** 1.6)
                    m = m + (1 - m) * .55 * np.exp(-max(y, 0) / 15)
                    k = np.exp(-max(y, 0) / 26)
                    for c in range(3):
                        g = (rgb[j, i, c] * (1 - u) + rgb[j, i + 1, c] * u) * (1 - v) + (rgb[j + 1, i, c] * (1 - u) + rgb[j + 1, i + 1, c] * u) * v
                        q = g + ((haze0[c] + (haze1[c] - haze0[c]) * k) - g) * m
                        for py in range(max(r0, 0), min(r1, H)):
                            out[py, px, c] = q
                    top = e
            s += .35 + s * .0012
    return out


def picture(h, f, ex, ez, yaw, ey=4., W=1280, H=560, up=.72, cell=1., thick=430.):
    c = tones(f, h).astype(np.float32)
    sky = np.array([lin("#241a4e"), lin("#6b4488")])
    big = look(h, c, X0, Z0, cell, ex, ey, ez, yaw, np.radians(45 * H / 720 if H < 720 else 45), W * 2, H * 2, up, lin(TONES["haze"][0]), lin(TONES["haze"][1]), sky, thick)
    return (np.clip(srgb(big.reshape(H, 2, W, 2, 3).mean((1, 3))), 0, 1) * 255).astype(np.uint8)
