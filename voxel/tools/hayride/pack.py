"""Packs the models and pictures of the hayride, and those the Hollow House has besides, for the game.

  python pack.py PARTS_DIR SCANS_TEXTURES_DIR OUT_DIR [ride|hollow]

Two files, both laid out as u32 length, a JSON index, then the data:

  *-models.pack       every NAME.npz in PARTS_DIR: places as 14-bit steps within a
                      box, directions as bytes, texture places as 13-bit steps.
                      The triangles walk over the surface, every number is kept as
                      its difference from the one before, high and low bytes apart,
                      and each level of detail is deflated by itself (src/ride/
                      ride-pack.js puts it all back when somebody asks for it)
  *-pictures.pack     for each surface a colour picture and a grey one three times
                      as wide: the two slopes of its relief, then its roughness.
                      Side by side in grey they keep their full sharpness, which
                      three colours squeezed into one lossy picture would not.
"""
import hashlib, io, json, os, struct, sys, zlib
from collections import deque
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from PIL import Image
import papers, silk

# Surfaces that repeat, from Poly Haven: picture size, and how they are tinted for a wet autumn night.
TILES = {
    "bark": ("bark_willow", 1024, 1.0, (1.0, .97, .94)),
    "mud": ("brown_mud_03", 1024, 1.0, (.95, .82, .7)),
    "litter": ("leaves_forest_ground", 1024, .95, (1.0, .9, .78)),
    "earth": ("forest_ground_04", 512, .8, (.9, .84, .78)),
    "planks": ("weathered_planks", 1024, .9, (1.0, .96, .9)),
    "beam": ("rough_wood", 768, .9, (.95, .92, .88)),
    "sack": ("hessian_230", 512, 1.0, (.95, .84, .68)),
    "denim": ("denim_fabric", 512, .35, (.62, .68, .8)),
    "knit": ("knitted_fleece", 512, .9, (.9, .95, .8)),
    "rust": ("rusty_metal_04", 512, 1.0, (.9, .85, .82)),
    "paint": ("green_metal_rust", 512, 1.0, (1.0, 1.0, 1.0)),
    "straw": ("reed_roof_04", 512, 1.0, (1.0, .93, .74)),
    "linen": ("rough_linen", 512, .1, (.94, .9, .84)),
    "stone": ("rustic_stone_wall", 768, .4, (.6, .62, .64)),
    "slab": ("worn_mossy_plasterwall", 768, .8, (.5, .52, .5)),
    "brick": ("random_bricks_thick", 768, .8, (.86, .80, .76)),
    "boards": ("blue_painted_planks", 768, .3, (.9, .92, .96)),
    "iron": ("rusty_corrugated_iron", 512, .7, (1.5, 1.2, 1.1)),
}
# And what the Hollow House is made of, besides.
HOUSE = {
    "damask": ("paper", 1024), "carpet": ("runner", 1024),
    "walnut": ("rosewood_veneer1", 1024, .72, (.36, .30, .27)),
    "floor": ("old_wooden_floor_02", 1024, .72, (.62, .56, .50)),
    "chequer": ("floor_tiles_06", 1024, .55, (.82, .80, .76)),
    "grime": ("worn_tile_floor", 768, .8, (.9, .92, .9)),
    "tiles": ("long_white_tiles", 768, .9, (.78, .80, .74)),
    "plaster": ("damaged_plaster", 1024, .7, (.74, .70, .64)),
    "velvet": ("velour_velvet", 512, .88, (.36, .16, .20)),
    "portraits": ("oils", 1024),     # painted beforehand: portraits.py
}
TURNED = {"boards", "floor"}     # their planks lie down in the picture; the kit cuts boards from planks that stand
CONTRAST = {"chequer": 1.75}     # white squares and black ones, not grey and grey


def webp(a, q):
    """Squeezed once: with PACK_CACHE set to a folder, a picture already met comes from there."""
    keep = os.environ.get("PACK_CACHE"); at = keep and os.path.join(keep, hashlib.sha1(a.tobytes() + str((a.shape, q)).encode()).hexdigest())
    if at and os.path.exists(at): return open(at, "rb").read()
    f = io.BytesIO(); Image.fromarray(a).save(f, "WEBP", quality=q, method=6)
    if at: open(at, "wb").write(f.getvalue())
    return f.getvalue()


def tone(a, keep, tint):
    """`keep` of the colour, times a tint, in light rather than in picture values."""
    x = a.astype(np.float32) / 255; x = np.where(x <= .04045, x / 12.92, ((x + .055) / 1.055) ** 2.4)
    g = (x * [.2126, .7152, .0722]).sum(-1, keepdims=True); x = np.clip((g + (x - g) * keep) * np.array(tint), 0, 1)
    return (np.where(x <= .0031308, x * 12.92, 1.055 * x ** (1 / 2.4) - .055) * 255 + .5).astype(np.uint8)


# Baked larger than the ride will ever show them.
SMALLER = {"bank": 768, "statue": 768, "wheelchair": 512, "torch": 512, "log-a": 768}


# Makers' names, painted out: boxes of the picture (left, top, right, bottom, in parts of it).
BLANK = {"torch": [(.055, .455, .325, .545)]}


def blanked(name, c, normal):
    c, normal = c.copy(), normal.copy()
    for a, b, x, y in BLANK.get(name, []):
        s = c.shape[0]; box = np.s_[int(b * s):int(y * s), int(a * s):int(x * s)]; lit = c[box].max(-1) > 8; down = np.maximum.accumulate(lit, 0) & np.maximum.accumulate(lit[::-1], 0)[::-1]; c[box][down] = np.median(c[box][lit], 0); normal[box][down] = (128, 128, 255)   # the print is darker than its label: fill each column from edge to edge
    return c, normal


def fit(a, size, wide=1):
    if not size: return a
    return np.asarray(Image.fromarray(a).resize((size * wide, size), Image.LANCZOS))


def grey3(normal, rough):
    r = rough if rough.ndim == 2 else rough[..., 0]
    return np.concatenate([normal[..., 0], normal[..., 1], r], 1)


def pack(path, index, blobs):
    head = json.dumps(index, separators=(",", ":")).encode(); head += b" " * (-len(head) % 4)
    with open(path, "wb") as f:
        f.write(struct.pack("<I", len(head)) + head)
        for b in blobs: f.write(b)
    print(os.path.basename(path), round(os.path.getsize(path) / 1e6, 2), "MB")


# What is done to a scan's own colours: the share kept, a tint.
RETINT = {
    "torch": (.05, (.2, .2, .21)), "fern": (.5, (.95, .62, .34)), "shrub": (.45, (.8, .62, .42)), "nettle": (.4, (.7, .6, .4)), "statue": (.25, (1.5, 1.5, 1.45)),
    "bank": (.62, (.75, .72, .7)), "stump-a": (.8, (.9, .9, .9)), "stump-b": (.8, (.9, .9, .9)), "hat": (.5, (.42, .36, .3)), "wheelchair": (.5, (.7, .7, .7)), "rocks": (.35, (.62, .64, .64)),
    # the house's furniture has all been under the same dust, in the same dark
    "clock": (.75, (.62, .56, .50)), "chair": (.7, (.60, .54, .48)), "table": (.7, (.62, .55, .48)), "cabinet": (.7, (.62, .56, .50)), "commode": (.7, (.60, .54, .48)), "armchair": (.7, (.62, .55, .50)), "rocker": (.7, (.62, .55, .48)), "bookcase": (.7, (.62, .56, .50)), "bust": (.4, (.86, .84, .78)),
}


# Made, and then never put out.
SPARE = {"gasmask", "tyre", "hatchet"}


def walk(F):
    """The triangles in an order that goes from neighbour to neighbour, each starting where the walk came in."""
    F = F.tolist(); edge = {}
    for i, (a, b, c) in enumerate(F):
        for e in ((a, b), (b, c), (c, a)): edge.setdefault(e, []).append(i)
    done, out, start = bytearray(len(F)), [], 0
    while True:
        while start < len(F) and done[start]: start += 1
        if start >= len(F): return np.array(out, np.int64)
        a, b, c = F[start]; done[start] = 1; out.append((a, b, c)); q = deque([(b, a), (c, b), (a, c)])
        while q:
            u, v = q.popleft() if len(q) > 64 else q.pop()
            for t in edge.get((u, v), ()):
                if done[t]: continue
                done[t] = 1; x, y, w = F[t]
                while (x, y) != (u, v): x, y, w = y, w, x
                out.append((x, y, w)); q.append((u, w)); q.append((w, v)); break


def planes(a, size):
    """Whole numbers (rows, columns), none below nought, column by column: all the low bytes, then all the next."""
    return b"".join(((a[:, i] >> 8 * k) & 255).astype(np.uint8).tobytes() for i in range(a.shape[1]) for k in range(size))


def steps(a):
    """Each row as its difference from the one before, the sign in the lowest bit: fits two bytes for numbers up to 32767."""
    d = np.diff(a.astype(np.int64), axis=0, prepend=0); z = (d << 1) ^ (d >> 63); assert z.max(initial=0) < 65536, "steps too long for two bytes"; return z


def deflated(b):
    c = zlib.compressobj(9, zlib.DEFLATED, -15, 9); return c.compress(b) + c.flush()


class Data:
    def __init__(self): self.blobs, self.at = [], 0
    def put(self, b):
        b += b"\0" * (-len(b) % 4); at = self.at; self.blobs.append(b); self.at += len(b); return at


def models(parts, out):
    data, index = Data(), {}; pics = {}
    for f in sorted(os.listdir(parts)):
        if not f.endswith(".npz"): continue
        name = f[:-4]
        if name in SPARE: continue
        d = np.load(f"{parts}/{f}", allow_pickle=False); levels = {}
        for k in d.files:
            if not k.endswith(".P"): continue
            l = k[:-2]; P, N, U, F = d[k], d[l + ".N"], d[l + ".U"], d[l + ".F"]
            # vertices in the order the triangles ask for them: a smaller, quicker mesh
            F = walk(F); order = np.unique(F.ravel(), return_index=True); rank = np.argsort(order[1]); used = order[0][rank]; m = np.empty(len(P), np.int64); m[used] = np.arange(len(used)); P, N, U, F = P[used], N[used], U[used], m[F]
            lo, hi = P.min(0), P.max(0); s = np.maximum(hi - lo, 1e-6); ulo, uhi = U.min(0), U.max(0); us = np.maximum(uhi - ulo, 1e-6); fine = 8191 if us.max() <= 1.05 else 32767; wide = 4 if len(P) > 65535 else 2
            row = {"n": len(P), "t": len(F), "lo": np.round(lo, 5).tolist(), "size": np.round(s, 5).tolist(), "ulo": np.round(ulo, 5).tolist(), "usize": np.round(us, 5).tolist(), "fine": fine}
            body = planes(steps(np.round((P - lo) / s * 16383)), 2) + planes(steps(np.round((U - ulo) / us * fine)), 2) + planes(np.diff(np.round(np.clip(N, -1, 1) * 127).astype(np.int64), axis=0, prepend=0) & 255, 1)
            for extra, key in (("C", "cn"), ("J", "jn"), ("W", "wn")):
                if f"{l}.{extra}" not in d.files: continue
                a = d[f"{l}.{extra}"][used].astype(np.int64); row[key] = int(a.shape[1]); body += planes(a if extra == "J" else np.diff(a, axis=0, prepend=0) & 255, 1)
            # a corner is told by how far back it was last new
            f = F.ravel(); newest = np.maximum.accumulate(np.concatenate([[-1], f]))[:-1]; body += planes((newest + 1 - f)[:, None], wide); squeezed = deflated(body); row["z"] = [data.put(squeezed), len(squeezed), len(body)]
            levels[l] = row
        index[name] = {"levels": levels}
        if "meta" in d.files: index[name].update(json.loads(str(d["meta"])))
        if "pic.colour" in d.files:
            c = d["pic.colour"]; index[name]["picture"] = name
            if name in RETINT: c = tone(c, *RETINT[name])
            c, normal = blanked(name, c, d["pic.normal"]); pics[name] = (c, grey3(normal, d["pic.rough"]))
        if name.startswith("oak"):
            # How far its boughs reach, low down, each way round: the lane is kept clear of them.
            P = d["near.P"]; low = P[P[:, 1] < 1.95]; a = (np.arctan2(low[:, 0], low[:, 2]) / (2 * np.pi) * 24).astype(int) % 24; r = np.hypot(low[:, 0], low[:, 2])
            index[name]["reach"] = [round(float(r[a == i].max()) if (a == i).any() else 0, 2) for i in range(24)]
    pack(f"{out}-models.pack", index, data.blobs); return pics


def pictures(pics, rows, tiles, out):
    data, index = Data(), {}; pics = {k: (fit(c, SMALLER.get(k)), fit(g, SMALLER.get(k), 3)) for k, (c, g) in pics.items()}; bytes_ = lambda a: (np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)
    for name, (scan, size, *how) in rows.items():
        if scan in ("paper", "runner"): c, n, rough = (papers.wallpaper if scan == "paper" else papers.carpet)(tiles, size); pics[name] = (bytes_(c), grey3(bytes_(n), bytes_(rough))); continue
        if scan == "oils": c = np.asarray(Image.open(f"{tiles}/oils/oils.png").convert("RGB")); r = np.asarray(Image.open(f"{tiles}/oils/oils.rough.png").convert("L")); pics[name] = (c, np.stack([np.full_like(r, 128), np.full_like(r, 128), r], -1)); continue
        keep, tint = how
        def read(k):
            for e in ("jpg", "png"):
                if os.path.exists(f"{tiles}/{scan}/{k}.{e}"): return np.asarray(Image.open(f"{tiles}/{scan}/{k}.{e}").convert("RGB").resize((size, size), Image.LANCZOS))
        arm = read("arm"); rough = arm[..., 1] if arm is not None else read("Rough")[..., 0]; c = tone(read("Diffuse"), keep, tint)
        if arm is not None: c = (c * (1 - .5 * (1 - arm[..., :1] / 255.))).astype(np.uint8)
        if name in CONTRAST: g = c.astype(np.float32).mean(-1, keepdims=True) / 255; c = (c * np.clip((g / np.median(g)) ** (CONTRAST[name] - 1), .2, 1.5)).clip(0, 255).astype(np.uint8)
        normal = read("nor_gl")
        if name in TURNED: c, rough, n = np.rot90(c).copy(), np.rot90(rough).copy(), np.rot90(normal); normal = np.stack([255 - n[..., 1], n[..., 0], n[..., 2]], -1)
        pics[name] = (c, grey3(normal, rough))
    if rows is TILES: pics["silk"] = (np.zeros((16, 16, 3), np.uint8), silk.pictures())     # threads, not a surface: three pictures of them in the places of its relief
    with ThreadPoolExecutor(4) as pool: done = dict(zip(sorted(pics), pool.map(lambda k: (webp(pics[k][0], 66), webp(pics[k][1], 58 if k != "silk" else 72)), sorted(pics))))
    for name, (c, g) in sorted(pics.items()):
        a, b = done[name]; index[name] = {"size": g.shape[0], "c": [data.put(a), len(a)], "n": [data.put(b), len(b)]}
    pack(f"{out}-pictures.pack", index, data.blobs)
    print(" ".join(f"{k}:{(v['c'][1] + v['n'][1]) // 1000}" for k, v in index.items()))


if __name__ == "__main__":
    parts, tiles, out = sys.argv[1:4]; whose = sys.argv[4] if len(sys.argv) > 4 else "ride"; pictures(models(parts, f"{out}/{whose}"), HOUSE if whose == "hollow" else TILES, tiles, f"{out}/{whose}")
