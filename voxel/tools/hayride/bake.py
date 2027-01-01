"""Shared by the hayride's model tools: read a scan, thin it, unwrap it and bake what was lost.

A scan of a stump is a hundred thousand triangles; the ride can spend three
thousand on it. So the shape is thinned, unwrapped afresh, and the scan's
colour, relief and roughness are baked onto the thin one from the full one.
"""
import json, os
import bpy, mathutils
import numpy as np


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene; sc.render.engine = "CYCLES"; sc.cycles.device = "CPU"; sc.render.threads_mode = "FIXED"; sc.render.threads = int(os.environ.get("THREADS", "4"))
    return sc


def gltf(path):
    """{material: (P, N, UV, F)} straight from a glTF file, y up, with each node's placing applied, and its picture files."""
    d = json.load(open(path)); base = os.path.dirname(path)
    bufs = [open(os.path.join(base, b["uri"]), "rb").read() for b in d["buffers"]]
    T = {5126: np.float32, 5125: np.uint32, 5123: np.uint16, 5121: np.uint8}; N = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4}

    def acc(i):
        a = d["accessors"][i]; v = d["bufferViews"][a["bufferView"]]; o = v.get("byteOffset", 0) + a.get("byteOffset", 0); t = T[a["componentType"]]; n = N[a["type"]]; size = np.dtype(t).itemsize * n; st = v.get("byteStride", 0)
        if st and st != size:
            raw = np.frombuffer(bufs[v["buffer"]], np.uint8, count=st * (a["count"] - 1) + size, offset=o)
            return raw[np.arange(a["count"])[:, None] * st + np.arange(size)].copy().view(t).reshape(-1, n)
        return np.frombuffer(bufs[v["buffer"]], t, a["count"] * n, o).reshape(-1, n)

    parts, tex = [], {}
    for m in d.get("materials", []):
        p = m.get("pbrMetallicRoughness", {}); pic = lambda k: k and os.path.join(base, d["images"][d["textures"][k["index"]]["source"]]["uri"])
        tex[m["name"]] = {"colour": pic(p.get("baseColorTexture")), "arm": pic(p.get("metallicRoughnessTexture")), "normal": pic(m.get("normalTexture"))}
    for node in d["nodes"]:
        if "mesh" not in node: continue
        t = np.array(node.get("translation", [0, 0, 0]), float); s = np.array(node.get("scale", [1, 1, 1]), float); q = node.get("rotation", [0, 0, 0, 1])
        R = np.array(mathutils.Quaternion((q[3], q[0], q[1], q[2])).to_matrix())
        for p in d["meshes"][node["mesh"]]["primitives"]:
            P = acc(p["attributes"]["POSITION"]).astype(float); Nn = acc(p["attributes"]["NORMAL"]).astype(float); U = acc(p["attributes"]["TEXCOORD_0"]).astype(float); F = acc(p["indices"]).reshape(-1, 3).astype(np.int64)
            parts.append({"node": node.get("name"), "material": d["materials"][p["material"]]["name"], "P": (P * s) @ R.T + t, "N": Nn @ R.T, "U": U, "F": F})
    return parts, tex


def weld(P, F, eps=1e-5):
    _, first, inv = np.unique(np.round(P / eps).astype(np.int64), axis=0, return_index=True, return_inverse=True)
    G = inv.ravel()[F]; keep = (G[:, 0] != G[:, 1]) & (G[:, 1] != G[:, 2]) & (G[:, 2] != G[:, 0])
    return P[first], G[keep]


def thin(P, F, count, sharp=5):
    """Quadric thinning to about `count` triangles, on the welded shape."""
    import fast_simplification
    P, F = weld(np.asarray(P, float), F)
    if len(F) <= count: return P, F
    p, f = fast_simplification.simplify(P.astype(np.float32), F.astype(np.int32), target_reduction=1 - count / len(F), agg=sharp)
    p, f = weld(p.astype(float), f.astype(np.int64), 1e-6)
    used = np.unique(f); m = np.full(len(p), -1); m[used] = np.arange(len(used))
    return p[used], m[f]


def normals(P, F):
    """Smooth normals, each face weighted by its angle at the corner."""
    a, b, c = P[F[:, 0]], P[F[:, 1]], P[F[:, 2]]; n = np.cross(b - a, c - a); N = np.zeros_like(P); ln = n / np.maximum(1e-12, np.linalg.norm(n, axis=1, keepdims=True))
    for i, (o, u, v) in enumerate(((a, b, c), (b, c, a), (c, a, b))):
        x, y = u - o, v - o; ang = np.arccos(np.clip((x * y).sum(1) / np.maximum(1e-12, np.linalg.norm(x, axis=1) * np.linalg.norm(y, axis=1)), -1, 1)); np.add.at(N, F[:, i], ln * ang[:, None])
    return N / np.maximum(1e-12, np.linalg.norm(N, axis=1, keepdims=True))


def unwrap(P, F, size=1024, pad=4):
    """Fresh texture coordinates: (vertex of origin, triangles, uv)."""
    import xatlas
    atlas = xatlas.Atlas(); atlas.add_mesh(P.astype(np.float32), F.astype(np.uint32), normals(P, F).astype(np.float32))
    co = xatlas.ChartOptions(); co.max_iterations = 2; po = xatlas.PackOptions(); po.resolution = size; po.padding = pad; po.bilinear = True; po.create_image = False
    atlas.generate(co, po); m, f, uv = atlas[0]
    return m.astype(np.int64), f.astype(np.int64), uv.astype(float)


def mesh(name, P, F, UV=None, N=None, material=None):
    """A Blender object from arrays (y up, turned to Blender's z up)."""
    me = bpy.data.meshes.new(name); Q = np.c_[P[:, 0], -P[:, 2], P[:, 1]]
    me.vertices.add(len(P)); me.vertices.foreach_set("co", Q.astype(np.float32).ravel()); me.loops.add(len(F) * 3); me.loops.foreach_set("vertex_index", F.astype(np.int32).ravel())
    me.polygons.add(len(F)); me.polygons.foreach_set("loop_start", np.arange(0, len(F) * 3, 3, dtype=np.int32)); me.polygons.foreach_set("loop_total", np.full(len(F), 3, np.int32))
    me.update(calc_edges=True); me.polygons.foreach_set("use_smooth", np.ones(len(F), bool))
    if UV is not None: me.uv_layers.new(name="uv").data.foreach_set("uv", UV[F.ravel()].astype(np.float32).ravel())
    if N is not None:
        M = np.c_[N[:, 0], -N[:, 2], N[:, 1]]; me.normals_split_custom_set_from_vertices(M.astype(np.float32))
    o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o)
    if material: me.materials.append(material)
    return o


def scanned(name, tex, flip=True):
    """A material from a scan's own pictures; glTF counts v from the top."""
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; b = nt.nodes["Principled BSDF"]
    def pic(path, colour):
        n = nt.nodes.new("ShaderNodeTexImage"); n.image = bpy.data.images.load(path, check_existing=True); n.image.colorspace_settings.name = "sRGB" if colour else "Non-Color"; return n
    if tex.get("colour"): nt.links.new(pic(tex["colour"], True).outputs[0], b.inputs["Base Color"])
    if tex.get("arm"):
        s = nt.nodes.new("ShaderNodeSeparateColor"); nt.links.new(pic(tex["arm"], False).outputs[0], s.inputs[0]); nt.links.new(s.outputs[1], b.inputs["Roughness"])
    if tex.get("normal"):
        n = nt.nodes.new("ShaderNodeNormalMap"); nt.links.new(pic(tex["normal"], False).outputs[0], n.inputs["Color"]); nt.links.new(n.outputs[0], b.inputs["Normal"])
    return m


def bake(low, highs, size, reach=.04, ao=24, margin=6, what=("colour", "normal", "rough", "ao")):
    """What `highs` look like, on `low`: {colour, normal, rough, ao} as float arrays, top row first."""
    sc = bpy.context.scene; m = bpy.data.materials.new("bake"); m.use_nodes = True; nt = m.node_tree; node = nt.nodes.new("ShaderNodeTexImage"); nt.nodes.active = node
    low.data.materials.clear(); low.data.materials.append(m)
    for o in bpy.context.selected_objects: o.select_set(False)
    for h in highs: h.select_set(True)
    low.select_set(True); bpy.context.view_layer.objects.active = low; out = {}
    if sc.world is None: sc.world = bpy.data.worlds.new("w")
    sc.world.light_settings.distance = .6
    for k in what:
        im = bpy.data.images.new(k, size, size, float_buffer=True, is_data=True); node.image = im
        sc.cycles.samples = {"ao": ao, "normal": 4}.get(k, 2)
        kind = {"colour": "DIFFUSE", "normal": "NORMAL", "rough": "ROUGHNESS", "ao": "AO"}[k]
        kw = {"pass_filter": {"COLOR"}} if k == "colour" else {}
        bpy.ops.object.bake(type=kind, use_selected_to_active=bool(highs), cage_extrusion=reach, max_ray_distance=reach * 2.2, margin=margin, **kw)
        a = np.empty(size * size * 4, np.float32); im.pixels.foreach_get(a); out[k] = a.reshape(size, size, 4)[::-1, :, :3].copy()
    return out


def srgb(x): x = np.clip(x, 0, 1); return np.where(x <= .0031308, x * 12.92, 1.055 * x ** (1 / 2.4) - .055)
def linear(x): return np.where(x <= .04045, x / 12.92, ((x + .055) / 1.055) ** 2.4)
