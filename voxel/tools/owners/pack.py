"""Writes pieces as one file: a JSON head, then the numbers."""
import json
import numpy as np


def pack(path, pieces, **head):
    blob, out, at = [], [], 0

    def put(a, kind):
        nonlocal at
        a = np.ascontiguousarray(a, dtype=kind)
        b = a.tobytes()
        here = [at, int(a.size)]
        pad = (4 - len(b) % 4) % 4
        blob.append(b + b"\0" * pad)
        at += len(b) + pad
        return here
    for p in pieces:
        e = {k: v for k, v in p.items() if not isinstance(v, np.ndarray)}
        for k, kind in (("position", "<f4"), ("normal", "<f4"), ("colour", "<f4"), ("uv", "<f4"), ("index", "<u4"), ("edges", "<u4")):
            if p.get(k) is not None:
                e[k] = put(p[k], kind)
        out.append(e)
    text = json.dumps({"pieces": out, **head}).encode()
    with open(path, "wb") as f:
        f.write(np.uint32(len(text)).tobytes() + text + b" " * ((4 - len(text) % 4) % 4))
        for b in blob:
            f.write(b)
