"""Render the loading scenery with Blender 4.5 in background mode.
blender -b --factory-startup -P assets/blender/render_entrances.py
Then run finish_entrances.py with Python and Pillow for the display-sized WebPs.
"""
import math
from pathlib import Path

import bpy
from mathutils import Vector

OUTPUT = Path(__file__).resolve().parents[2] / "public" / "assets"


def material(name, color, roughness, metallic=0, grain=0, sheen=0):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    tree = mat.node_tree
    shader = next(n for n in tree.nodes if n.type == 'BSDF_PRINCIPLED')
    shader.inputs['Base Color'].default_value = (*color, 1)
    shader.inputs['Metallic'].default_value = metallic
    shader.inputs['Roughness'].default_value = roughness
    shader.inputs['Sheen Weight'].default_value = sheen
    if grain:
        coords = tree.nodes.new('ShaderNodeTexCoord')
        noise = tree.nodes.new('ShaderNodeTexNoise')
        noise.inputs['Scale'].default_value = grain
        tree.links.new(coords.outputs['Object'], noise.inputs['Vector'])
        bump = tree.nodes.new('ShaderNodeBump')
        bump.inputs['Strength'].default_value = .23
        bump.inputs['Distance'].default_value = .007
        tree.links.new(noise.outputs['Fac'], bump.inputs['Height'])
        tree.links.new(bump.outputs['Normal'], shader.inputs['Normal'])
        ramp = tree.nodes.new('ShaderNodeValToRGB')
        for element, factor in zip(ramp.color_ramp.elements, (.52, 1.38)):
            element.color = (*(min(1, c * factor) for c in color), 1)
        tree.links.new(noise.outputs['Fac'], ramp.inputs['Fac'])
        tree.links.new(ramp.outputs['Color'], shader.inputs['Base Color'])
    return mat


def box(name, pos, size, mat, bevel=.015):
    bpy.ops.mesh.primitive_cube_add(size=1, location=pos)
    obj = bpy.context.object
    obj.name = name
    obj.dimensions = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    obj.data.materials.append(mat)
    if bevel:
        mod = obj.modifiers.new('Machined edges', 'BEVEL')
        mod.width, mod.segments = bevel, 3
        obj.modifiers.new('Planar normals', 'WEIGHTED_NORMAL')
    return obj


def spindle(name, pos, radius, depth, mat, vertices=64):
    bpy.ops.mesh.primitive_cylinder_add(vertices=vertices, radius=radius, depth=depth,
                                        location=pos, rotation=(0, math.pi/2, 0))
    obj = bpy.context.object
    obj.name = name
    obj.data.materials.append(mat)
    for face in obj.data.polygons:
        face.use_smooth = True
    bevel = obj.modifiers.new('Rolled edge', 'BEVEL')
    bevel.width, bevel.segments = min(depth/5, .012), 3
    obj.modifiers.new('Weighted normals', 'WEIGHTED_NORMAL')


def aim(obj, target):
    obj.rotation_euler = (Vector(target) - obj.location).to_track_quat('-Z', 'Y').to_euler()


def light(pos, target, power, color, size):
    bpy.ops.object.light_add(type='AREA', location=pos)
    obj = bpy.context.object
    obj.data.energy, obj.data.color, obj.data.size = power, color, size
    aim(obj, target)
    return obj


def scene(camera, target, lens):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.world = bpy.data.worlds.new("Ambient")
    sc.world.color = (.12, .14, .17)
    sc.render.engine = 'CYCLES'
    sc.cycles.samples = 24
    sc.cycles.max_bounces = 5
    sc.cycles.use_denoising = False
    sc.render.resolution_x, sc.render.resolution_y = 1184, 832
    sc.render.resolution_percentage = 100
    sc.render.image_settings.file_format = 'WEBP'
    sc.render.image_settings.quality = 87
    bpy.ops.object.camera_add(location=camera)
    sc.camera = bpy.context.object
    aim(sc.camera, target)
    sc.camera.data.lens = lens
    return sc


def render(sc, name):
    sc.render.filepath = str(OUTPUT / ('entrance-' + name + '.webp'))
    bpy.ops.render.render(write_still=True)


def gym():
    sc = scene((2.85, -5.9, 1.35), (.05, 1.9, 1.48), 34)
    wall = material("Cast concrete", (.19,.21,.20), .83, grain=27)
    tile = material("Vulcanised floor tile", (.045,.054,.054), .35, grain=210)
    iron = material("Powder coated graphite", (.054,.067,.064), .32, .66, 145)
    steel = material("Turned steel", (.42,.45,.46), .23, .95)
    plate = material("Moulded bumper rubber", (.024,.032,.031), .5, grain=125)
    vinyl = material("Stitched bench vinyl", (.046,.067,.056), .39, grain=240)
    brass = material("Aged brass", (.49,.34,.14), .31, .76)
    mirror = material("Smoked mirror", (.72,.77,.73), .072, 1)
    for x in range(-5, 6):
        for y in range(-5, 5):
            box("Floor tile", (x,y,-.045), (.992,.992,.09), tile,.007)
    box("Cast rear wall",(0,4,2),(12,.22,4.6),wall)
    box("Side wall",(-4.6,0,2),(.2,9,4.6),wall)
    box("Ceiling",(0,1,4.17),(11,13,.2),iron)
    for x in (-3.65,-2.3,-.95):
        box("Recess frame",(x,3.83,1.64),(1.35,.09,2.43),iron)
        box("Mirror panel",(x,3.76,1.64),(1.32,.024,2.4),mirror)
    for x in (-1.04,1.04):
        for y in (1.32,2.54):
            box("Steel upright",(x,y,1.27),(.085,.085,2.54),iron)
            box("Foot plate",(x,y,.043),(.22,.28,.085),iron)
            for h in range(11):
                box("Adjustment bore",(x,y-.044,.61+h*.14),(.025,.004,.034),plate,.006)
        box("Rack top rail",(x,1.93,2.53),(.085,1.31,.095),iron)
        box("Bar hook",(x,1.21,1.37),(.10,.21,.09),iron)
    for y in (1.32,2.54):
        box("Cross bar",(0,y,2.53),(2.16,.083,.09),iron)
    spindle("Knurled bar",(0,1.22,1.45),.021,2.94,steel)
    for side in (-1,1):
        for i, radius in enumerate((.225,.225,.184)):
            x = side * (1.135+i*.071)
            spindle("Bumper plate",(x,1.22,1.45),radius,.067,plate)
            spindle("Raised rim",(x+side*.034,1.22,1.45),radius*.90,.006,iron)
            spindle("Moulded face",(x+side*.039,1.22,1.45),radius*.81,.008,plate)
        spindle("Lock collar",(side*1.34,1.22,1.45),.045,.055,steel)
    for y in (-.39,.87):
        box("Bench foot",(0,y,.045),(.62,.09,.09),iron)
        box("Bench support",(0,y,.22),(.085,.085,.38),steel)
    box("Bench pad",(0,.18,.47),(.43,1.64,.13),vinyl,.052)
    for x in (2.0,3.4):
        box("Weight stand",(x,2.7,.47),(.09,.53,.94),iron)
    for h in (.53,.96):
        box("Cradle",(2.7,2.7,h),(1.68,.30,.065),iron)
        for x in (2.13,2.51,2.89,3.27):
            spindle("Grip",(x,2.68,h+.145),.023,.31,steel)
            for side in (-1,1):
                spindle("Hex weight",(x+side*.114,2.68,h+.145),.115,.105,plate,6)
    bpy.ops.object.text_add(location=(.0,3.84,2.71),rotation=(math.pi/2,0,0))
    text = bpy.context.object
    text.data.body, text.data.size, text.data.extrude = "BULK LIFE", .36, .008
    text.data.space_character = 1.14
    text.data.materials.append(brass)
    lamp = material("Opal diffuser",(.9,.86,.69),.3)
    shader = next(n for n in lamp.node_tree.nodes if n.type=='BSDF_PRINCIPLED')
    shader.inputs['Emission Color'].default_value = (1,.85,.64,1)
    shader.inputs['Emission Strength'].default_value = 3
    light((-3.8,-.8,3.4),(0,1,1),510,(.63,.80,1),3)
    for x in (-2,1.8):
        box("Suspended luminaire",(x,2,3.47),(1.72,.14,.09),iron)
        box("Tube diffuser",(x,2,3.416),(1.65,.10,.024),lamp)
    light((-2,2,3.39),(-1,1,0),380,(1,.84,.65),1.65)
    key = light((2,-.1,3.4),(0,1.32,.65),45,(1,.87,.69),2.15)
    render(sc,"gym-dusk")
    key.data.energy = 1150
    render(sc,"gym-lit")


def theatre():
    sc = scene((0,-5.6,1.63),(0,0,1.63),38)
    velvet = material("Wine cotton velvet",(.26,.014,.032),.76,grain=540,sheen=.83)
    trim = material("Antique gold embroidery",(.56,.29,.07),.38,.64,grain=330)
    for side in (-1,1):
        vertices, faces, accents = [], [], []
        cols, rows = 220, 110
        for j in range(rows+1):
            z = -.28 + j*4.65/rows
            for i in range(cols+1):
                u = i/cols
                phase = u*math.pi*14 + .26*math.sin(z*1.1 + 4*u) + .12*z*u
                depth = .134*math.cos(phase) + .036*math.sin(2*phase+.54) + .021*math.cos(12*u+z)
                x = .006+3.9*u + .007*math.sin(z*1.8)*(1-u)
                vertices.append((side*x,depth,z+.022*math.cos(phase)*(1-j/rows)**3))
                if j and i:
                    k = j*(cols+1)+i
                    face=(k-cols-2,k-cols-1,k,k-1)
                    faces.append(face if side==1 else face[::-1])
                    accents.append(i in (2,4) or j in (12,14))
        mesh=bpy.data.meshes.new("Woven folds")
        mesh.from_pydata(vertices,[],faces)
        mesh.materials.append(velvet); mesh.materials.append(trim)
        panel=bpy.data.objects.new("Velvet drape",mesh)
        sc.collection.objects.link(panel)
        for face,accent in zip(mesh.polygons,accents):
            face.use_smooth=True
            face.material_index=int(accent)
    light((-2.65,-1.5,3.85),(-.6,0,1.45),420,(1,.74,.52),1.5)
    light((2.6,-1.25,3.35),(.8,0,1.2),320,(.79,.84,1),1.2)
    light((0,.85,1.58),(0,0,1.6),200,(1,.74,.34),1.7)
    render(sc,"velvet")


if __name__ == "__main__":
    gym()
    theatre()
