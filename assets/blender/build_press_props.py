"""Make interview furniture and a handheld microphone in metres (Blender Z up)."""
from pathlib import Path
import bpy
from mathutils import Vector

bpy.ops.wm.read_factory_settings(use_empty=True)
out = Path(__file__).resolve().parents[2] / "public/assets"

def material(name, color, metallic, roughness):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    shader = mat.node_tree.nodes.get("Principled BSDF")
    for key, value in (("Base Color", (*color, 1)), ("Metallic", metallic), ("Roughness", roughness)):
        shader.inputs[key].default_value = value
    return mat

fabric = material("Anthracite upholstery", (.05,.056,.056), 0,.84)
metal = material("Brushed aluminium", (.33,.36,.37), .78,.34)
black = material("Microphone enamel", (.014,.016,.017), .45,.32)
foam = material("Windshield", (.035,.037,.038), .08,.94)
red = material("Station red", (.51,.027,.015), .1,.48)
ivory = material("Station lettering", (.95,.94,.85), 0,.46)

def block(name,p,s,m,bevel):
    bpy.ops.mesh.primitive_cube_add(size=1,location=p)
    obj=bpy.context.object
    obj.name=name
    obj.dimensions=s
    bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    obj.data.materials.append(m)
    edge=obj.modifiers.new("Rounded edges","BEVEL")
    edge.width=bevel
    edge.segments=5
    obj.modifiers.new("Normals","WEIGHTED_NORMAL")

def rod(a,b,r,m):
    a,b=Vector(a),Vector(b)
    bpy.ops.mesh.primitive_cylinder_add(vertices=40, radius=r,depth=(a-b).length,location=(a+b)/2)
    obj=bpy.context.object
    obj.rotation_euler=(b-a).to_track_quat('Z','Y').to_euler()
    obj.data.materials.append(m)
    bpy.ops.object.shade_smooth_by_angle()

def export(name):
    bpy.ops.export_scene.gltf(filepath=str(out/name),export_format='GLB')

block("Cushion",(0,0,.451),(.59,.47,.063),fabric,.028)
block("Backrest",(0,.225,.80),(.56,.056,.32),fabric,.035)
for x in (-.23,.23):
    for y in (-.17,.18):
        rod((x*1.12,y*1.17,.016),(x,y,.435),.014,metal)
    rod((x,.18,.43),(x,.23,.85),.013,metal)
export("press-chair.glb")
bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete()
rod((0,0,-.083),(0,0,.089),.017,black)
block("Station cube",(0,0,.072),(.066,.062,.047),red,.004)
for x in (-.012,0,.012):
    block("Station stripes",(x,-.031,.072),(.005,.002,.022),ivory,.001)
bpy.ops.mesh.primitive_uv_sphere_add(segments=32,ring_count=20,location=(0,0,.128))
obj=bpy.context.object
obj.scale=(.036,.036,.046)
obj.data.materials.append(foam)
bpy.ops.object.shade_smooth()
rod((0,0,.092),(0,0,.099),.028,metal)
export("press-handheld.glb")
