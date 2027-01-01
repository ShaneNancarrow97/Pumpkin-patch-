"""Clay to a clean mesh of quads, the way a character is built by hand: the dense sculpt is remeshed into even loops
that follow the form, then laid back on the sculpt, so that joints bend evenly and no long thin triangles are left."""
import sys
import numpy as np


def whole(P, T):
    """One closed, evenly wound skin out of a sculpt: crumbs dropped, slivers closed up."""
    import trimesh
    m = trimesh.Trimesh(P, T, process=False)
    parts = m.split(only_watertight=False)
    most = max(len(x.faces) for x in parts)
    parts = [x for x in parts if len(x.faces) > most * .2]
    for x in parts:
        if x.volume < 0:
            x.invert()
    m = trimesh.util.concatenate(parts) if len(parts) > 1 else parts[0]
    P, T = np.asarray(m.vertices, np.float64).copy(), np.asarray(m.faces).copy()
    for _ in range(6):                                             # no two joined corners in one place
        e = np.unique(np.sort(np.concatenate([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]]), 1), axis=0)
        short = e[((P[e[:, 0]] - P[e[:, 1]]) ** 2).sum(1) < 4e-13]
        if not len(short):
            break
        ring = m.vertex_neighbors
        for a, b in short:
            others = [k for k in ring[b] if k != a]
            if others:
                P[b] += (P[others].mean(0) - P[b]) * .25
    return P, T


def quads(P, T, faces, symmetric=False, seed=0):
    """(points, triangles) of the dense sculpt -> (points, quads) with about that many faces."""
    import bpy
    bpy.ops.wm.read_factory_settings(use_empty=True)
    me = bpy.data.meshes.new("sculpt")
    big = 1000.                                                    # it takes any edge under a tenth of a unit for none at all
    me.from_pydata((np.asarray(P, np.float64) * big).tolist(), [], np.asarray(T).tolist())
    ob = bpy.data.objects.new("sculpt", me)
    bpy.context.scene.collection.objects.link(ob)
    bpy.context.view_layer.objects.active = ob
    ob.select_set(True)
    if symmetric:
        me.use_mirror_x = True
    bpy.ops.object.quadriflow_remesh(use_mesh_symmetry=symmetric, use_preserve_sharp=False, use_preserve_boundary=True, preserve_attributes=False, smooth_normals=False, mode="FACES", target_faces=int(faces), seed=seed)
    me = ob.data
    v = np.empty(len(me.vertices) * 3, np.float32)
    me.vertices.foreach_get("co", v)
    n = np.empty(len(me.polygons), np.int32)
    me.polygons.foreach_get("loop_total", n)
    l = np.empty(len(me.loops), np.int32)
    me.loops.foreach_get("vertex_index", l)
    at = np.concatenate([[0], np.cumsum(n)])
    return v.reshape(-1, 3) / big, [l[at[i]:at[i + 1]] for i in range(len(n))]


def lay_on(sdf, V, Q, soft=.002):
    """The quads laid back on the sculpt and evened out on it, then split along their shorter way."""
    from sdf import settle, slope, face_out, F
    V = np.asarray(V, F)
    n = len(V)
    E = np.concatenate([np.stack([q, np.roll(q, -1)], 1) for q in Q])
    for _ in range(4):
        total, count = np.zeros((n, 3), np.float64), np.zeros(n)
        for a, b in ((0, 1), (1, 0)):
            np.add.at(total, E[:, a], V[E[:, b]])
            np.add.at(count, E[:, a], 1)
        V = settle(sdf, (V * .55 + (total / np.maximum(count, 1)[:, None]) * .45).astype(F), 2, .01)
    V = settle(sdf, V, 3)
    N = slope(sdf, V, soft)
    T = []
    for q in Q:
        if len(q) == 4:
            a, b, c, d = q
            if ((V[a] - V[c]) ** 2).sum() <= ((V[b] - V[d]) ** 2).sum():
                T += [(a, b, c), (a, c, d)]
            else:
                T += [(a, b, d), (b, c, d)]
        else:
            T += [(q[0], q[i], q[i + 1]) for i in range(1, len(q) - 1)]
    return V, N, face_out(V, N, np.array(T, np.int32))
