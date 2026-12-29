"""Sculpts some of an owner's pieces again, keeps the rest from last time, and writes them for preview.mjs.
   python try.py shane [skin,hat|all] [bare]"""
import sys, os, time, pickle, importlib
import numpy as np
from concurrent.futures import ProcessPoolExecutor
from sdf import *
from pack import pack
from parts import hexa
import atlas

who, only = sys.argv[1], sys.argv[2].split(",") if len(sys.argv) > 2 and sys.argv[2] != "all" else None
bare = len(sys.argv) > 3 and sys.argv[3] == "bare"
M = importlib.import_module(who)
OUT = os.environ.get("OWNERS_OUT", "/tmp/claude-0/s/348992218485/scratchpad/model")
PIECES = M.pieces()


def work(i):
    return PIECES[i].mesh()


def colour(i):
    q, p = JOBS[i]
    flat = None if callable(p.paint) else (hexa(p.paint) if isinstance(p.paint, str) else np.asarray(p.paint, F))
    return atlas.paint_one((q, p.paint if flat is None else (lambda P, N: np.tile(flat, (len(P), 1))), int(os.environ.get("SIZE", "1024"))))


if __name__ == "__main__":
    t0 = time.time()
    store = f"{OUT}/{who}.pickle"
    old = pickle.load(open(store, "rb")) if os.path.exists(store) else {}
    todo = [i for i, p in enumerate(PIECES) if not only or any(p.name.startswith(o) for o in only) or p.name not in old]
    todo.sort(key=lambda i: -np.prod((np.array(PIECES[i].hi) - np.array(PIECES[i].lo)) / PIECES[i].cell))
    with ProcessPoolExecutor(4) as ex:
        for i, m in zip(todo, ex.map(work, todo)):
            old[PIECES[i].name] = m
    pickle.dump(old, open(store, "wb"))
    size = int(os.environ.get("SIZE", "1024"))
    show = [p for p in PIECES if not (bare and only) or any(p.name.startswith(o) for o in only)]
    meshes = [dict(name=p.name, position=old[p.name][0], normal=old[p.name][1], index=old[p.name][2], share=p.more.get("share", 1.)) for p in show]
    t1 = time.time()
    laid_, fine = atlas.unwrap(meshes, size)
    t2 = time.time()
    img, done = np.zeros((size, size, 3), F), np.zeros((size, size), bool)
    jobs = [(q, p.paint if callable(p.paint) else None, size) for q, p in zip(laid_, show)]
    global JOBS
    JOBS = [(q, p) for q, p in zip(laid_, show)]
    with ProcessPoolExecutor(4) as ex:                             # started now, so that it holds the jobs
        for r, c, k in ex.map(colour, range(len(JOBS))):
            img[r, c], done[r, c] = k, True
    img, done = atlas.grow(img, done)
    from PIL import Image
    import io, base64
    b = io.BytesIO(); Image.fromarray((np.clip(img, 0, 1) * 255 + .5).astype(np.uint8)).save(b, "PNG")
    Image.open(b).save(f"{OUT}/{who}-atlas.png")
    pack(f"{OUT}/try.bin", [dict(name=q["name"], position=q["position"], normal=q["normal"], index=q["index"], uv=q["uv"], **{k: v for k, v in p.more.items() if k in ("rough", "glass", "double", "ink")}) for q, p in JOBS], bare=bare, map="data:image/png;base64," + base64.b64encode(b.getvalue()).decode(), line=0 if bare else .0022)
    if os.environ.get("COUNT"):
        print(" ".join(f"{q['name']}:{len(q['index'])}" for q, _ in JOBS))
    print("sculpted", len(todo), "in", round(t1 - t0, 1), "s; unwrap", round(t2 - t1, 1), "paint", round(time.time() - t2, 1), "texels a metre", round(fine), "triangles", sum(len(q["index"]) for q, _ in JOBS), "corners", sum(len(q["position"]) for q, _ in JOBS))
