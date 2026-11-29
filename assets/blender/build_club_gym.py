"""Build the title gym in metres. Blender Y is depth, Z is up."""
import bpy, math, os
from mathutils import Vector
from pathlib import Path

bpy.ops.wm.read_factory_settings(use_empty=True)
def mat(name, rgb, metal=0, rough=.55, glow=0):
    m=bpy.data.materials.new(name)
    m.use_nodes=True
    p=m.node_tree.nodes.get('Principled BSDF')
    p.inputs['Base Color'].default_value=(*rgb,1)
    p.inputs['Metallic'].default_value=metal
    p.inputs['Roughness'].default_value=rough
    if glow:
        p.inputs['Emission Color'].default_value=(*rgb,1)
        p.inputs['Emission Strength'].default_value=glow
    return m

steel=mat('Gunmetal',(.075,.082,.085),.72,.3)
silver=mat('Machined collars',(.44,.47,.49),.85,.23)
rubber=mat('Cast plates',(.023,.024,.023),.16,.58)
leather=mat('Graphite upholstery',(.054,.051,.047),0,.45)
wall=mat('Anthracite concrete',(.049,.048,.045))
lime=mat('Lime strip',(.56,.91,.012),0,.35,2)
gold=mat('Brass awards',(.78,.47,.095),.78,.25)
def finish(name,m,bevel=0):
    o=bpy.context.object;o.name=name;o.data.materials.append(m)
    if bevel:
        mod=o.modifiers.new('Rounded edges','BEVEL');mod.width=bevel;mod.segments=3
        o.modifiers.new('Weighted normals','WEIGHTED_NORMAL')
    return o
def box(name,x,y,z,w,d,h,m,b=.008):
    bpy.ops.mesh.primitive_cube_add(size=1,location=(x,y,z))
    o=bpy.context.object;o.dimensions=(w,d,h)
    bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    return finish(name,m,b)
def rod(name,start,end,r,m,verts=32):
    a,b=Vector(start),Vector(end)
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts,radius=r,depth=(b-a).length,location=(a+b)/2)
    o=finish(name,m,min(.007,r/5));o.rotation_euler=(b-a).to_track_quat('Z','Y').to_euler()
    return o
def bell(x,y,z,r):
    rod('Knurled grip',(x-.19,y,z),(x+.19,y,z),.022,silver)
    for side in [-1,1]:
        rod('Hex head',(x+side*.10,y,z),(x+side*.21,y,z),r,rubber,8)
import numpy as np
def surface(material, base, grain):
    side=256
    rng=np.random.default_rng(128)
    noise=rng.normal(.0,grain,(side,side))
    yy,xx=np.indices((side,side))
    fleck=np.clip(base+noise+.016*np.sin(xx/12)*np.cos(yy/27),.025,.48)
    rgb=np.ones((side,side,4),dtype=np.float32)
    rgb[:,:,:3]=fleck[:,:,None]
    im=bpy.data.images.new(material.name+' grain',width=side,height=side)
    im.pixels.foreach_set(rgb.ravel())
    im.file_format='PNG'
    im.pack()
    nodes=material.node_tree.nodes
    tex=nodes.new('ShaderNodeTexImage');tex.image=im
    material.node_tree.links.new(tex.outputs['Color'],nodes.get('Principled BSDF').inputs['Base Color'])
floor=mat('Rubber aggregate',(.06,.06,.06),.13,.40)
surface(floor,.16,.048)
surface(wall,.18,.026)
for i in range(-5,6):
    for j in range(-3,5):
        box("Rubber tile",i*.82,j*.82,-.035,.816,.816,.065,floor,.003)
box('Rear wall',0,2.8,1.65,9,.14,3.3,wall)
for x in [-3,-2,-1,0,1,2,3]:
    box('Wall seam',x,2.715,1.58,.013,.025,3.15,rubber)
for z in [.15,2.48]:
    box('Indirect wash',0,2.60,z,8,.025,.018,lime)
# Four uprights, bracing, loaded Olympic bar and retaining collars.
for x in [-1.55,-.48]:
    for y in [.70,1.55]:
        box('Power rack upright',x,y,1.12,.064,.075,2.24,steel)
        box('Rack foot',x,y,.043,.15,.36,.075,steel)
        for n in range(13):
            rod('Adjustment hole',(x,y-.042,.56+n*.094),(x,y-.044,.56+n*.094),.012,rubber,12)
    box('Rack crossmember',x,1.12,2.18,.063,.92,.07,steel)
rod('Pullup bar',(-1.56,.71,2.16),(-.47,.71,2.16),.019,silver)
rod('Olympic bar',(-2.03,.69,1.28),(-.03,.69,1.28),.018,silver)
for x in [-1.77,-1.71,-.32,-.25]:
    rod('Olympic disc',(x,.69,1.28),(x+.049,.69,1.28),.204,rubber)
    rod('Plate hub',(x-.002,.69,1.28),(x+.052,.69,1.28),.052,steel)
for x,y in [(1.12,.55),(-1.04,1.08)]:
    box('Bench pad',x,y,.46,.34,1.04,.09,leather,.037)
    for yy in [y-.34,y+.34]:
        box('Bench support',x,yy,.22,.075,.09,.4,steel)
        box('Bench shoe',x,yy,.055,.49,.09,.085,rubber)
for z in [.39,.76]:
    box('Dumbbell rail',-2.13,.24,z,1.75,.35,.07,steel)
    for k in range(4):bell(-2.78+k*.435,.24,z+.13,.092+k*.009)
box('Display shelf',.87,2.1,1.43,1.22,.36,.035,steel)
for i in range(3):
    x=.53+i*.31
    box('Award%d_base'%i,x,2.10,1.48,.16,.15,.07,rubber)
    rod('Award%d_stem'%i,(x,2.1,1.50),(x,2.1,1.65),.025,gold)
    bpy.ops.mesh.primitive_cone_add(vertices=32,radius1=.039,radius2=.10,depth=.16,location=(x,2.1,1.71))
    finish('Award%d_cup'%i,gold,.006)
    for side in [-1,1]:
        bpy.ops.mesh.primitive_torus_add(major_radius=.048,minor_radius=.009,location=(x+side*.084,2.1,1.72),rotation=(math.pi/2,0,0))
        finish('Award%d_handle'%i,gold)
# Foreground plates, side cable tower and an earned second set of kettlebells.
for x in [-1.12,-.85]:
    for d in [-.055,0,.055]:
        rod('Foreground bumper',(x+d,-1.21,.18),(x+d+.05,-1.21,.18),.178,rubber)
rod('Foreground axle',(-1.32,-1.21,.18),(-.70,-1.21,.18),.025,silver)
for x in [1.48,1.94]:
    box('Cable tower',x,1.48,1.12,.08,.12,2.23,steel)
    rod('Guide rod',(x-.068,1.46,.16),(x-.068,1.46,2.1),.01,silver)
for n in range(11):
    box('Weight stack',1.7,1.49,.14+n*.038,.29,.19,.033,rubber,.006)
box('Tower cap',1.71,1.49,2.18,.58,.24,.11,steel)
for i in range(3):
    x=1.32+i*.19
    bpy.ops.mesh.primitive_uv_sphere_add(segments=16,ring_count=8,radius=.081,location=(x,.14,.08))
    finish('Upgrade_kettlebell',rubber)
    bpy.ops.mesh.primitive_torus_add(major_radius=.055,minor_radius=.011,location=(x,.14,.17),rotation=(math.pi/2,0,0))
    finish('Upgrade_grip',steel)
    x=.55+i*.30
    rod('Award%d_medal'%i,(x,2.08,1.07),(x,2.10,1.07),.055,gold)
    for dx in [-.045,.045]:
        rod('Award%d_ribbon'%i,(x,2.09,1.11),(x+dx,2.10,1.41),.008,lime)
# Join static geometry by material to reduce draw calls. Keep unlockable displays separate.
groups={}
for o in list(bpy.context.scene.objects):
    group=o.name.split('_')[0] if o.name.startswith(('Award','Upgrade')) else 'Gym'
    groups.setdefault((group,o.data.materials[0].name),[]).append(o)
for (group,m),objects in groups.items():
    bpy.ops.object.select_all(action='DESELECT')
    for o in objects:
        o.select_set(True);bpy.context.view_layer.objects.active=o
        for mod in list(o.modifiers): bpy.ops.object.modifier_apply(modifier=mod.name)
    bpy.context.view_layer.objects.active=objects[0];bpy.ops.object.join()
    bpy.context.object.name=group+'_'+m
out=Path(__file__).resolve().parents[2]/'public/assets/club-gym.glb'
bpy.ops.export_scene.gltf(filepath=str(out),export_format='GLB',export_animations=False)
