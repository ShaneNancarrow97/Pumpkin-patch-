"""Reads the meshes, bones and weights out of a glTF file and its .bin (nothing else in it is run or followed)."""
import json, os
import numpy as np

KIND = {5120: np.int8, 5121: np.uint8, 5122: np.int16, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}
WIDE = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4, "MAT4": 16}


def quat_matrix(q):
    x, y, z, w = q
    return np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]])


def local_matrix(n):
    m = np.eye(4)
    if "matrix" in n:
        return np.array(n["matrix"], float).reshape(4, 4).T
    m[:3, :3] = quat_matrix(n.get("rotation", [0, 0, 0, 1])) * np.array(n.get("scale", [1, 1, 1]))
    m[:3, 3] = n.get("translation", [0, 0, 0])
    return m


class Model:
    def __init__(self, path, blob=None):
        self.g = g = json.load(open(path))
        self.blob = open(blob or os.path.join(os.path.dirname(path), os.path.basename(g["buffers"][0]["uri"])), "rb").read()
        self.nodes = g["nodes"]
        self.parent = {c: i for i, n in enumerate(self.nodes) for c in n.get("children", [])}
        self.world = {}
        for i in range(len(self.nodes)):
            self.at(i)

    def at(self, i):
        if i not in self.world:
            m = local_matrix(self.nodes[i])
            self.world[i] = self.at(self.parent[i]) @ m if i in self.parent else m
        return self.world[i]

    def read(self, k):
        a = self.g["accessors"][k]
        v = self.g["bufferViews"][a["bufferView"]]
        t, w = KIND[a["componentType"]], WIDE[a["type"]]
        start, step = v.get("byteOffset", 0) + a.get("byteOffset", 0), v.get("byteStride", 0)
        if step and step != w * np.dtype(t).itemsize:
            raw = np.frombuffer(self.blob, np.uint8, count=step * a["count"], offset=start).reshape(a["count"], step)
            out = np.frombuffer(raw[:, :w * np.dtype(t).itemsize].tobytes(), t).reshape(a["count"], w)
        else:
            out = np.frombuffer(self.blob, t, count=a["count"] * w, offset=start).reshape(a["count"], w)
        out = out.copy()
        if a.get("normalized"):
            out = out.astype(np.float32) / np.iinfo(t).max
        return out

    def joints(self):
        """Name, parent's name, and the whole matrix at rest, of every bone the first skin uses."""
        s = self.g["skins"][0]["joints"]
        name = lambda i: self.nodes[i].get("name")
        return [(name(i), name(self.parent.get(i)) if self.parent.get(i) in s else None, self.at(i)) for i in s]

    def meshes(self):
        """Each mesh: position, normal, uv, index, bones (by number in joints()), weights."""
        out = {}
        for n in self.nodes:
            if "mesh" not in n:
                continue
            for p in self.g["meshes"][n["mesh"]]["primitives"]:
                a = p["attributes"]
                out[n["name"]] = dict(position=self.read(a["POSITION"]), normal=self.read(a["NORMAL"]), uv=self.read(a["TEXCOORD_0"]).astype(np.float32), index=self.read(p["indices"]).reshape(-1, 3).astype(np.int32), bones=self.read(a["JOINTS_0"]).astype(np.int32), weights=self.read(a["WEIGHTS_0"]).astype(np.float32), uvs=len([k for k in a if k.startswith("TEXCOORD")]))
        return out
