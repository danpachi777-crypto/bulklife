"""Render the two press-room angles with Blender in background mode."""
import math
from pathlib import Path
import bpy
from mathutils import Vector

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = 'CYCLES'
scene.cycles.samples = 12
scene.cycles.use_denoising = True
scene.render.resolution_x, scene.render.resolution_y = 1280, 960
scene.render.resolution_percentage = 100
scene.render.image_settings.file_format = 'WEBP'
scene.render.image_settings.quality = 90
scene.world = bpy.data.worlds.new('Night studio')
scene.world.color = (.09, .09, .09)
output = Path(__file__).resolve().parents[2] / 'public' / 'assets'

def material(name, color, metal=0, rough=.4):
    m = bpy.data.materials.new(name)
    m.diffuse_color = (*color, 1)
    m.use_nodes = True
    shader = m.node_tree.nodes.get('Principled BSDF')
    for key, value in [('Base Color', (*color, 1)), ('Metallic', metal), ('Roughness', rough)]:
        shader.inputs[key].default_value = value
    return m

ink = material('Black enamel', (.016,.019,.019), .64)
steel = material('Brushed nickel', (.52,.56,.55), .84, .28)
paper = material('Ivory enamel', (.84,.79,.67), .28)
red = material('Vermilion', (.65,.038,.018), .36)
glass = material('Optical glass', (.025,.074,.087), .86,.12)
wood = material('Smoked walnut', (.066,.035,.023), .22)
cloth = material('Microphone weave', (.018,.02,.019), .22)
nodes = cloth.node_tree.nodes
noise = nodes.new('ShaderNodeTexNoise')
noise.inputs['Scale'].default_value = 220
bump = nodes.new('ShaderNodeBump')
bump.inputs['Strength'].default_value = .5
bump.inputs['Distance'].default_value = .018
cloth.node_tree.links.new(noise.outputs['Fac'], bump.inputs['Height'])
cloth.node_tree.links.new(bump.outputs['Normal'], nodes.get('Principled BSDF').inputs['Normal'])

def box(name, loc, size, mat, bevel=.03):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc)
    o = bpy.context.object
    o.name = name
    o.dimensions = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    o.data.materials.append(mat)
    mod = o.modifiers.new('Machined edges','BEVEL')
    mod.width = bevel
    mod.segments = 5
    o.modifiers.new('Normals','WEIGHTED_NORMAL')
    return o

def rod(a,b,r,mat):
    a,b = Vector(a),Vector(b)
    bpy.ops.mesh.primitive_cylinder_add(vertices=64, radius=r, depth=(a-b).length, location=(a+b)/2)
    o = bpy.context.object
    o.rotation_euler = (b-a).to_track_quat('Z','Y').to_euler()
    o.data.materials.append(mat)
    bpy.ops.object.shade_smooth_by_angle()
    return o

def label(value,loc,size,mat):
    bpy.ops.object.text_add(location=loc,rotation=(math.pi/2,0,0))
    o=bpy.context.object
    o.data.body=value
    o.data.align_x='CENTER'
    o.data.size=size
    o.data.materials.append(mat)

box('Press desk',(0,0,-.1),(9,2.5,.2),wood)
rod((0,0,0),(0,0,.08),.33,ink)
rod((0,0,.08),(0,0,.98),.048,steel)
box('Station flag',(0,0,.76),(.70,.52,.38),paper)
label('BULK LIFE',(0,-.262,.73),.121,ink)
box('Flag underline',(0,-.264,.695),(.54,.005,.013),red,.001)
box('Capsule',(0,0,1.48),(.68,.49,1.06),cloth,.19)
# Rounded horizontal nickel ribs enclose the acoustic mesh.
for i in range(12):
    z=1.045+i*.079
    w=.71-.18*(abs(z-1.49)/.46)**2
    box('Grille rib',(0,0,z),(w,.518,.042),steel,.020)
box('Centre spine',(0,-.265,1.48),(.065,.034,.96),steel,.017)
for x in [-.40,.40]:
    box('Yoke arm',(x,0,1.18),(.064,.09,.5),steel)
    rod((x-.05,0,1.37),(x+.05,0,1.37),.079,ink)
box('Yoke bridge',(0,0,.96),(.84,.09,.075),steel)
# Photographers' cameras, optical rings, and tripods across the room.
for x,y,h in [(-1.9,1.65,1.48),(.62,1.65,1.45),(2.8,3.1,1.28)]:
    box('Camera body',(x,y,h),(.8,.42,.52),ink,.06)
    box('Viewfinder',(x,y,h+.29),(.29,.23,.13),ink)
    box('Flash',(x,y,h+.57),(.32,.22,.26),ink)
    box('Diffuser',(x,y-.114,h+.59),(.27,.012,.17),paper)
    for offset,radius,mat in [(0,.244,ink),(.10,.223,steel),(.13,.219,ink),(.23,.205,glass)]:
        rod((x,y-.21-offset,h),(x,y-.29-offset,h),radius,mat)
    for dx,dy in [(-.35,-.22),(.35,-.22),(0,.32)]:
        rod((x,y,h-.24),(x+dx,y+dy,-.8),.025,steel)
for i in range(65):
    box('Acoustic wall fin',(-6+i*.19,4.8,1.3),(.12,.2,6),ink)
def light(loc,target,color,power,size):
    bpy.ops.object.light_add(type='AREA',location=loc)
    o=bpy.context.object
    o.data.energy=power
    o.data.color=color
    o.data.shape='DISK'
    o.data.size=size
    o.rotation_euler=(Vector(target)-o.location).to_track_quat('-Z','Y').to_euler()
light((-2,-2,3.8),(0,0,1.2),(1,.77,.53),320,1.5)
light((2,1,3),(0,0,1.3),(.62,.78,1),540,1.3)
light((-3,2.5,1),(0,4,2),(1,.24,.09),370,2)
light((2,-3,1),(0,0,1),(1,.96,.86),35,2)
def capture(name,loc,target,lens):
    bpy.ops.object.camera_add(location=loc)
    cam=bpy.context.object
    scene.camera=cam
    cam.rotation_euler=(Vector(target)-cam.location).to_track_quat('-Z','Y').to_euler()
    cam.data.lens=lens
    cam.data.dof.use_dof=True
    cam.data.dof.focus_distance=(cam.location-Vector((0,0,1.38))).length
    cam.data.dof.aperture_fstop=1.8
    scene.render.filepath=str(output / name)
    bpy.ops.render.render(write_still=True)
capture('press-interview.webp',(1.65,-3.55,1.82),(-.12,0,1.14),51)
capture('press-edition.webp',(-2.85,-3.15,1.15),(.14,0,1.15),46)
