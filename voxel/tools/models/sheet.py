# A picture of .glb models side by side, made by Blender without a window:
#   blender/bin/python tools/models/sheet.py OUT.png a.glb b.glb ...
import os, sys
import bpy
from mathutils import Vector

out, files = os.path.abspath(sys.argv[1]), sys.argv[2:]
bpy.ops.wm.read_factory_settings(use_empty=True)
scene, x, top = bpy.context.scene, 0.0, 0.0
for file in files:
    before = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=os.path.abspath(file)); new = [o for o in bpy.data.objects if o not in before]
    bpy.context.view_layer.update()
    # (the importer brings a little ball with it, the shape it draws bones with)
    points = [o.matrix_world @ v.co for o in new if o.type == "MESH" and not o.name.startswith("Icosphere") for v in o.data.vertices]
    lo, hi = min(p.x for p in points), max(p.x for p in points); top = max(top, max(p.z for p in points))
    for o in new:
        if o.parent is None: o.location.x += x - lo
        if o.name.startswith("Icosphere"): o.hide_render = True
    x += hi - lo + .15
def lamp(at, size, power, colour):
    data = bpy.data.lights.new("lamp", "AREA"); data.size, data.energy, data.color = size, power, colour
    o = bpy.data.objects.new("lamp", data); o.location = at; o.rotation_euler = (Vector((x / 2, 0, top * .55)) - o.location).to_track_quat("-Z", "Y").to_euler(); scene.collection.objects.link(o)
lamp((-.5, -3.5, top + 1.2), 2, 70 * x, (1, .93, .84)); lamp((x + .5, 2.5, top + .8), 2, 60 * x, (.6, .72, 1))
world = scene.world = bpy.data.worlds.new("world"); world.use_nodes = True; world.node_tree.nodes["Background"].inputs[0].default_value = (.05, .055, .07, 1)
cam = bpy.data.objects.new("camera", bpy.data.cameras.new("camera")); scene.collection.objects.link(cam); scene.camera = cam
cam.data.type = "ORTHO"; cam.location = (x / 2 - .07, -8, top / 2); cam.rotation_euler = (1.5708, 0, 0)
wide = 1800; scene.render.resolution_x, scene.render.resolution_y = wide, min(1800, int(wide * (top + .2) / (x + .1))); cam.data.ortho_scale = max(x + .1, top + .2)
scene.render.engine = "CYCLES"; scene.cycles.device = "CPU"; scene.cycles.samples = 24; scene.cycles.use_denoising = False
scene.view_settings.view_transform = "Standard"; scene.render.filepath = out
if out.endswith((".jpg", ".jpeg")): scene.render.image_settings.file_format = "JPEG"
bpy.ops.render.render(write_still=True)
