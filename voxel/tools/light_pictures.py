"""Light copies of the game's heavy pictures, for the one-file build.

  python3 tools/light_pictures.py

Every picture below is kept as it was painted. Its copy in assets/light is what
build.mjs puts into the page: the same picture, at most 2 steps of 255 away from
the original at any point, in about half the bytes. Where a picture is smooth it
is not touched at all, so nothing bands; where it varies, colours go to the nearest
of fewer steps. Only pictures belong here, never data kept in a picture (the
mountains' range.webp).

test/light-pictures.test.mjs asks for this to be run again when an original changes.
"""
import glob, hashlib, io, json, os
from concurrent.futures import ProcessPoolExecutor
import numpy as np
from PIL import Image

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "assets")
WHAT = ["*.png", "premium-furniture-thumbs/*.png", "premium-wall-thumbs/*.png", "sandy/*.webp", "costume-expansion/*.webp", "hd-*-empty-idle.webp", "menu-items/village-items.webp",
        "home-category-icons/home-categories.webp", "mothlight-expansion/icons.webp", "level-rewards/level-rewards.webp", "village-ui-icons/village-ui.webp"]
BITS = 2


def fewer(a, bits):
    m = (1 << bits) - 1; b = a + (m >> 1) + ((a >> bits) & 1); return np.where(b > 255, 255, b & ~m)


def lighter(a, bits=BITS):
    a = a.astype(np.int32)
    for k in range(bits, 0, -1):
        c = a; p = np.pad(a, ((1, 1), (1, 1), (0, 0)), mode="edge"); smooth = np.ones(a.shape[:2], bool)
        for n in (p[:-2, 1:-1], p[2:, 1:-1], p[1:-1, :-2], p[1:-1, 2:]): smooth &= (np.abs(n - c) < 1 << k).all(-1)
        q = fewer(a, k); solid = a[..., 3]; q[..., 3] = np.where((solid < 8) | (solid > 247), solid, q[..., 3]); a = np.where(smooth[..., None], a, q)
    return a.astype(np.uint8)


def one(path):
    name = os.path.relpath(path, ROOT); raw = open(path, "rb").read(); im = Image.open(io.BytesIO(raw))
    if getattr(im, "n_frames", 1) > 1 or (path.endswith(".webp") and b"VP8L" not in raw[:4096]): return None      # already squeezed: again would only spoil it
    a = np.asarray(im.convert("RGBA")); b = lighter(a); out = io.BytesIO(); Image.fromarray(b, "RGBA").save(out, "WEBP", lossless=True, quality=90, method=5); light = out.getvalue()
    if len(light) > .9 * len(raw): return None
    back = np.asarray(Image.open(io.BytesIO(light)).convert("RGBA")).astype(int); seen = a[..., 3:] > 0; most = int((np.abs(back - a) * seen).max()); assert most <= 1 << (BITS - 1), (name, most)
    to = os.path.join(ROOT, "light", name + ".webp"); os.makedirs(os.path.dirname(to), exist_ok=True); open(to, "wb").write(light)
    return name, {"of": hashlib.sha256(raw).hexdigest(), "bytes": len(raw), "light": len(light)}


if __name__ == "__main__":
    files = sorted({f for w in WHAT for f in glob.glob(os.path.join(ROOT, w)) if os.path.getsize(f) > 20000})
    with ProcessPoolExecutor(4) as pool: done = dict(r for r in pool.map(one, files) if r)
    json.dump(done, open(os.path.join(ROOT, "light", "manifest.json"), "w"), indent=1); a, b = (sum(v[k] for v in done.values()) for k in ("bytes", "light")); print(f"{len(done)} of {len(files)} pictures: {a / 1e6:.2f} MB -> {b / 1e6:.2f} MB")
