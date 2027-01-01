"""Paints the portraits in the Hollow House: takes the photographs its residents sat for, and makes old oil paintings of them.

    python portraits.py PHOTOGRAPHS OUT.png      (numpy, scipy, Pillow)

PHOTOGRAPHS holds NAME.png of each, NAME.mask.png (where they are) and NAME.json (where their eyes are); and LAWN.png, the house
itself with somebody on its lawn, a little nearer every time. OUT is one square picture: the portraits 4 across, two rows of
them, and under those the house, 4 across; OUT.rough.png is how smooth the paint is: varnish, cracked, over canvas."""
import json, os, sys
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, map_coordinates

W, H, LOW = 256, 320, 192
ORDER = ["butler", "caller", "lodger", "granny", "both", "scratched", "away", "chair"]; LAWN = ["lawn1", "lawn2", "lawn3", "lawn4", "lawn5"]
CROP = {"lodger": (60, 0, 432, 465)}             # left, top, right, bottom, of 512 by 640


def cloud(shape, size, seed, octaves=4):
    """Soft noise, 0…1."""
    r = np.random.default_rng(seed); out = np.zeros(shape); w = 1.
    for _ in range(octaves):
        n = r.random((int(shape[0] / size) + 3, int(shape[1] / size) + 3)); y, x = np.mgrid[0:shape[0], 0:shape[1]] / size; out += w * map_coordinates(n, [y, x], order=3, mode="reflect"); w *= .5; size = max(2, size / 2)
    return (out - out.min()) / (np.ptp(out) + 1e-9)


def brushed(c, reach):
    """What is left of a picture when it is put down in strokes: each place takes the colour of the calmest of the eight ways it could have been painted from."""
    grey = c.mean(2); y, x = np.mgrid[-reach:reach + 1, -reach:reach + 1]; far = np.hypot(x, y); turn = np.arctan2(y, x); best = np.zeros(c.shape); total = np.zeros(grey.shape)
    from scipy.signal import fftconvolve
    for k in range(8):
        a = np.abs(np.angle(np.exp(1j * (turn - k * np.pi / 4)))); w = np.exp(-(far / reach * 1.5) ** 2) * np.clip(1.25 - a / (np.pi / 4), 0, 1) * (far <= reach); w /= w.sum()
        m = np.stack([fftconvolve(c[..., i], w, "same") for i in range(3)], -1); g = fftconvolve(grey, w, "same"); v = np.maximum(0, fftconvolve(grey ** 2, w, "same") - g ** 2); q = 1 / (1 + (np.sqrt(v) * 255) ** 2) ** 1.6 + 1e-9; best += m * q[..., None]; total += q
    return best / total[..., None]


def cracks(shape, size, seed):
    """How near each place is to a crack: the edges of the flakes the paint has broken into."""
    from scipy.spatial import cKDTree
    r = np.random.default_rng(seed); n = int(shape[0] * shape[1] / size ** 2); pts = r.random((n, 2)) * shape; y, x = np.mgrid[0:shape[0], 0:shape[1]].astype(float); wob = (cloud(shape, 9, seed + 1) - .5) * size * .7; d, _ = cKDTree(pts).query(np.stack([y + wob, x - wob], -1).reshape(-1, 2), k=2); return (d[:, 1] - d[:, 0]).reshape(shape)


def paint(job):
    folder, name, seed = job; lawn = name in LAWN; tall = LOW if lawn else H; of = "both" if name == "scratched" else name; box = CROP.get(name); size = (W * 2, tall * 2); load = lambda f: np.asarray(Image.open(f"{folder}/{f}.png").convert("RGB").crop(box or (0, 0) + size).resize(size, Image.LANCZOS)) / 255.
    c = load(of) ** 2.2; shape = c.shape[:2]; y, x = np.mgrid[0:shape[0], 0:shape[1]]; eyes = np.array(json.load(open(f"{folder}/{of}.json"))) if not lawn else np.zeros((0, 2, 2))
    if box: eyes = (eyes - [box[0], box[1]]) * [size[0] / (box[2] - box[0]), size[1] / (box[3] - box[1])]
    lum = c.mean(2); peak = np.percentile(lum, 99.4); c = np.minimum(c / peak * (.60 if lawn else .72), 1.1)
    if lawn: c = np.maximum(c, 0) ** .82 * [1.0, 1.0, .92]
    else:
        # a brown nothing behind them, lighter on the side they are lit from
        body = gaussian_filter(np.clip((load(f"{of}.mask").mean(2) - .72) / .2, 0, 1), 1.4)[..., None]; back = np.array([.115, .076, .042]) * (.30 + 1.25 * cloud(shape, 90, seed) * np.exp(-((x / shape[1] - .34) ** 2 + (y / shape[0] - .36) ** 2) * 3.0))[..., None]; c = c * body + back * (1 - body) + back * .10 * body
    # the strokes, coarse where nobody looks and fine about the faces
    near = np.full(shape, .55 if lawn or name == "chair" else 0.)
    for e in eyes: m = e.mean(0) + [0, 14]; near = np.maximum(near, np.exp(-(((x - m[0]) / 62) ** 2 + ((y - m[1]) / 78) ** 2) ** 1.5) if name != "chair" else 0)
    coarse, fine = brushed(c, 6 if lawn else 9), brushed(c, 3 if lawn else 4); c = coarse + (fine - coarse) * near[..., None]; along = cloud(shape, 26, seed + 5); stroke = np.sin((x * np.cos(along * 7) + y * np.sin(along * 7)) * .85 + 9 * cloud(shape, 12, seed + 6)); c *= (1 + .055 * stroke * (1 - .6 * near))[..., None]
    # scratched out: whoever did it went over each eye again and again
    if name == "scratched":
        r = np.random.default_rng(seed + 40); cut = np.zeros(shape)
        for e in eyes.mean(1):
            for k in range(26): a = r.normal(.35, .22) + (np.pi if r.random() < .5 else 0); L = r.uniform(26, 58); px, py = e + r.normal(0, 7, 2) * [1.4, .8]; t = np.linspace(-1, 1, 160); xs, ys = px + np.cos(a) * L * t * r.uniform(.6, 1), py + np.sin(a) * L * t * .5 + 5 * t ** 2 * r.normal(); ok = (xs > 0) & (xs < shape[1] - 1) & (ys > 0) & (ys < shape[0] - 1); cut[ys[ok].astype(int), xs[ok].astype(int)] = 1
        cut = np.clip(gaussian_filter(cut, .75) * 3.2, 0, 1)[..., None]; c = c * (1 - cut) + cut * np.array([.30, .235, .15]) * (.55 + .7 * cloud(shape, 5, seed + 7))[..., None]
    # varnish: it yellows, it darkens at the edges, it cracks
    g = c.mean(2, keepdims=True); c = g + (c - g) * .80; c *= np.array([1.10, .90, .60]); d = np.minimum.reduce([x, y, shape[1] - 1 - x, shape[0] - 1 - y]) / 70.; c *= (.50 + .50 * np.clip(d, 0, 1) ** .7)[..., None]; c *= (.78 + .40 * cloud(shape, 60, seed + 3))[..., None]
    k = cracks(shape, 17, seed + 9); thin = np.clip(1 - k / 1.15, 0, 1) * (.35 + .65 * cloud(shape, 70, seed + 11)); c *= (1 - .52 * thin)[..., None]; weave = .5 + .25 * np.sin(x * np.pi / 1.55) + .25 * np.sin(y * np.pi / 1.55); c *= (.965 + .07 * weave)[..., None]
    rough = np.clip(.34 + .10 * stroke + .30 * thin + .10 * cloud(shape, 40, seed + 13), 0, 1); out = np.clip(c, 0, 1) ** (1 / 2.2); small = lambda a: a.reshape(tall, 2, W, 2, -1).mean((1, 3)).squeeze(); return small(out), small(rough)


if __name__ == "__main__":
    from multiprocessing import Pool
    folder, out = sys.argv[1:3]; sheet, rough = np.zeros((1024, 1024, 3)), np.full((1024, 1024), .5); names = ORDER + LAWN
    with Pool(4) as pool: done = pool.map(paint, [(folder, n, 100 + i * 17) for i, n in enumerate(names)], 1)
    for i, (c, r) in enumerate(done):
        k = i - len(ORDER); y, x = (i // 4 * H, i % 4 * W) if k < 0 else (H * 2 + k // 4 * LOW, k % 4 * W); sheet[y:y + c.shape[0], x:x + W] = c; rough[y:y + c.shape[0], x:x + W] = r
    Image.fromarray((sheet * 255 + .5).astype(np.uint8)).save(out); Image.fromarray((rough * 255 + .5).astype(np.uint8)).save(out.replace(".png", ".rough.png")); print(out, sheet.shape)
