"""Build the mobile gym from the full gym. Keep the athlete, awards and rails intact."""
import bpy
from pathlib import Path
from math import radians
root=Path(__file__).resolve().parents[2]/"public/assets"
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(root/"club-gym.glb"))
for obj in bpy.context.scene.objects:
    if obj.type!="MESH" or len(obj.data.polygons)<150 or obj.name.startswith("Award"):
        continue
    bpy.context.view_layer.objects.active=obj
    mod=obj.modifiers.new("Coplanar surfaces","DECIMATE")
    mod.decimate_type='DISSOLVE'
    mod.angle_limit=radians(2)
    mod.delimit={'MATERIAL','UV'}
    bpy.ops.object.modifier_apply(modifier=mod.name)
    if len(obj.data.polygons)>900:
        mod=obj.modifiers.new("Small screen silhouette","DECIMATE")
        mod.ratio=.69
        bpy.ops.object.modifier_apply(modifier=mod.name)
bpy.ops.export_scene.gltf(filepath=str(root/"club-gym-light.glb"),export_format='GLB',export_animations=False)
