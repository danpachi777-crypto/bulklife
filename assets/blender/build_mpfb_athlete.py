"""Run with Blender 4.5 in background, passing the directory containing B-athlete.blend after --."""
import json
import math
from pathlib import Path
import sys

import bpy
import numpy as np
from mathutils import Quaternion, Vector
from mathutils.bvhtree import BVHTree

ROOT = Path(__file__).resolve().parents[2]
SOURCE = Path(sys.argv[sys.argv.index("--") + 1])
CLIPS = json.loads((ROOT / "public/assets/portrait-v8-standard.json").read_text())["clips"]
IDENTITY = Quaternion()
# The simplified game skeleton and MPFB share an anatomical rest pose but different bone axes.
mapping = {"root": "pelvis", "spine05": "spine", "spine02": "chest", "neck01": "neck", "head": "head"}
for side in ("L", "R"):
    for target, old in [("clavicle", "clavicle"), ("upperarm01", "upperArm"), ("lowerarm01", "forearm"),
                        ("wrist", "hand"), ("upperleg01", "thigh"), ("lowerleg01", "shin"), ("foot", "foot")]:
        mapping[target+"."+side] = old+"."+side
    for digit in range(1, 6):
        for joint in range(1, 4):
            name = f"finger{digit}-{joint}.{side}"
            mapping[name] = name

def read_motion():
    bpy.ops.wm.open_mainfile(filepath=str(ROOT / "assets/blender/bulk-life-athlete-v8-standard-work.blend"))
    rig = bpy.data.objects["BL_V2_Rig"]
    scene = bpy.context.scene
    # Evaluate the skeleton alone, without skinning hidden donor meshes.
    for ob in list(scene.objects):
        if ob != rig:
            ob.hide_viewport = True
    rig.animation_data.use_nla = False
    result = {}
    for name in CLIPS:
        action = bpy.data.actions[name]
        rig.animation_data.action = action
        start, end = map(int, action.frame_range)
        frames = sorted(set(range(start, end+1, 3)) | {end})
        samples = []
        for frame in frames:
            scene.frame_set(frame)
            turns = {}
            for target, old in mapping.items():
                bone = rig.pose.bones[old]
                basis = bone.bone.matrix_local.to_quaternion()
                turns[target] = basis @ bone.matrix_basis.to_quaternion() @ basis.inverted()
            pelvis = rig.pose.bones["pelvis"]
            turns["root"] = pelvis.matrix.to_quaternion() @ pelvis.bone.matrix_local.to_quaternion().inverted()
            samples.append((frame, turns, pelvis.head - pelvis.bone.head_local))
        result[name] = samples
    return result, scene.render.fps

def seated_pose():
    bpy.ops.wm.open_mainfile(filepath=str(SOURCE / "B-seated.blend"))
    rig = bpy.data.objects["Human.rig"]
    shorts = next(o for o in bpy.context.scene.objects if o.name.startswith("Training shorts"))
    shell = BVHTree.FromObject(shorts, bpy.context.evaluated_depsgraph_get())
    # Lower the finger pads to the evaluated thigh/shorts surface. Work in mesh-local space.
    skin = bpy.data.objects["B_Body"]
    skinned = skin.evaluated_get(bpy.context.evaluated_depsgraph_get())
    coords = [shorts.matrix_world.inverted() @ skinned.matrix_world @ v.co for v in skinned.data.vertices]
    # Fingertips extend past the shorts hem onto the bare knee.
    legs = [list(p.vertices) for p in skin.data.polygons if
            all(.29 < skin.data.vertices[i].co.z < .95 and abs(skin.data.vertices[i].co.x)<.25 for i in p.vertices)]
    knee = BVHTree.FromPolygons(coords, legs)
    for side in ("L", "R"):
        wrist = rig.pose.bones["wrist."+side]
        for _ in range(8):
            evaluated = skin.evaluated_get(bpy.context.evaluated_depsgraph_get())
            gaps = []
            for vertex in skin.data.vertices:
                if not any(w.weight > .45 and skin.vertex_groups[w.group].name in
                           {f"finger{i}-2.{side}" for i in (2,3,4)} for w in vertex.groups):
                    continue
                pt = shorts.matrix_world.inverted() @ evaluated.matrix_world @ evaluated.data.vertices[vertex.index].co
                hits = [surface.ray_cast((pt.x,pt.y,pt.z+.06),(0,0,-1),.22)[0] for surface in (shell,knee)]
                heights = [hit.z for hit in hits if hit is not None]
                if heights:
                    gaps.append(pt.z-max(heights))
            if not gaps:
                break
            gap = float(np.percentile(gaps, 8))
            if abs(gap-.002)<.001:
                break
            # Adjust reach and preserve the palm orientation on the thigh.
            forearm=rig.pose.bones["lowerarm01."+side]
            old_wrist=wrist.matrix.to_quaternion()
            current=wrist.head-forearm.head
            desired=current+Vector((0,0,-np.clip(gap-.002,-.025,.025)))
            rotation=current.rotation_difference(desired)
            local=forearm.matrix.to_quaternion()
            forearm.rotation_quaternion=forearm.rotation_quaternion @ local.inverted() @ rotation @ local
            bpy.context.view_layer.update()
            wrist.rotation_quaternion=wrist.rotation_quaternion @ wrist.matrix.to_quaternion().inverted() @ old_wrist
            bpy.context.view_layer.update()
        print("Finger contact", side, len(gaps), gap if gaps else None, flush=True)
    root = rig.pose.bones["root"]
    displacement = rig.matrix_world @ root.head - root.bone.head_local
    return {b.name: b.matrix_basis.to_quaternion() for b in rig.pose.bones}, displacement

def coordinates(points):
    values = np.empty(len(points)*3, dtype=np.float32)
    points.foreach_get("co", values)
    return values.reshape(-1,3)

def refine_chest(ob):
    keys = ob.data.shape_keys.key_blocks
    base = coordinates(keys[0].data)
    x,y,z = base.T
    ax = abs(x)
    front = np.clip((-y+.01)/.08,0,1)
    chest = np.exp(-((ax-.093)/.080)**2-((z-1.423)/.061)**2)*front
    collar = np.exp(-((z-(1.49+.085*ax))/.018)**2-((ax-.086)/.072)**2)*front
    delta = np.zeros_like(base)
    delta[:,1] -= .0045*chest+.0028*collar
    for key in keys:
        positions = coordinates(key.data)
        if key.name in ("Pectorals","Deltoids"):
            gain = 1.24 if key.name=="Pectorals" else 1.30
            positions = base+(positions-base)*gain
        key.data.foreach_set("co", (positions+delta).astype("f").ravel())
    ob.data.vertices.foreach_set("co",(base+delta).astype("f").ravel())
    ob.data.update()

def regional_growth(body, clothes):
    from mathutils.kdtree import KDTree
    base = coordinates(body.data.shape_keys.key_blocks[0].data)
    normals = np.array([v.normal[:] for v in body.data.vertices])
    regions = json.loads((ROOT/"src/view/regionFields-v2.json").read_text())
    canonical = base * (1.765/1.85)
    canonical[:,0] = abs(canonical[:,0])
    influences = {}
    for part, volumes in regions.items():
        strengths = [np.exp(-2*np.sum(((canonical-c[:3])/c[3:])**2,axis=1)) for c in map(np.array,volumes)]
        influences[part] = np.max(strengths,axis=0)
    groups = {"Pectorals":["upperChest","chest"],"Deltoids":["frontDelts","sideDelts","rearDelts"],
              "UpperArms":["biceps","triceps"],"Latissimus":["lats"],"Thighs":["quads","hamstrings"]}
    fields = {}
    keys = body.data.shape_keys.key_blocks
    for name,parts in groups.items():
        total = np.maximum(sum(influences[p] for p in parts),1e-12)
        for part in parts:
            fields[part] = (coordinates(keys[name].data)-base)*(influences[part]/total)[:,None]
    for part in sorted(influences.keys()-fields.keys()):
        fields[part] = .019*normals*influences[part][:,None]
    tree=KDTree(len(base))
    for i,pt in enumerate(base):
        tree.insert(pt,i)
    tree.balance()
    for mesh in [body,*clothes]:
        points=coordinates(mesh.data.shape_keys.key_blocks[0].data)
        if mesh!=body:
            nearby=[tree.find_n(p,5) for p in points]
            ids=np.array([[i for _,i,_ in row] for row in nearby])
            weights=np.array([[(dist+.002)**-2 for _,_,dist in row] for row in nearby])
            weights/=weights.sum(axis=1)[:,None]
        for part,field in fields.items():
            delta=field if mesh==body else np.sum(field[ids]*weights[:,:,None],axis=1)
            if np.max(abs(delta))<.0001:
                continue
            key=mesh.shape_key_add(name=part,from_mix=False)
            key.data.foreach_set("co",(points+delta).astype("f").ravel())
        for name in [*groups,"Muscle","Weight"]:
            key=mesh.data.shape_keys.key_blocks.get(name)
            if key:
                mesh.shape_key_remove(key)

def refine_details():
    hair = next(o for o in bpy.context.scene.objects if o.name.startswith("Short hair"))
    # Each tapered card has seven pairs of vertices, root to tip. Keep roots anchored.
    for start in range(0,len(hair.data.vertices),14):
        card = hair.data.vertices
        phase = math.sin(start*1.79)
        for k in range(7):
            a,b = card[start+2*k],card[start+2*k+1]
            center = (a.co+b.co)*.5
            width = (b.co-a.co)*.5
            crown = max(0,min(1,(center.z-1.79)/.045))
            width *= 1+.26*crown*(1-k/7)
            center.x += .0028*phase*(k/6)**2
            center.y += .0017*math.cos(start*.41)*(k/6)**2
            a.co,b.co = center-width,center+width
    # Hair cards expose the light scalp between strands. Pigment the skin beneath dense roots.
    from mathutils.kdtree import KDTree
    body=bpy.data.objects["B_Body"]
    roots=KDTree(len(hair.data.vertices)//14)
    for i in range(0,len(hair.data.vertices),14):
        a,b=hair.data.vertices[i:i+2]
        roots.insert((a.co+b.co)*.5,i//14)
    roots.balance()
    shade=body.data.attributes.new("_rootshade","FLOAT","POINT")
    for i,v in enumerate(body.data.vertices):
        if v.co.z<1.64:
            continue
        _,_,distance=roots.find(v.co)
        strength=np.clip((.022-distance)/.013,0,1)
        shade.data[i].value=float(strength*strength*(3-2*strength))
    nail = bpy.data.images.get("B nail bed tone")
    if nail:
        w,h = nail.size
        pixels = np.empty(w*h*4,dtype="f")
        nail.pixels.foreach_get(pixels)
        tiles = pixels.reshape(2,h//2,5,w//5,4)
        edge = tiles[:,0:1,:,0:1,:3].copy()
        tiles[:,:,:,:,:3] = edge+.67*(tiles[:,:,:,:,:3]-edge)
        nail.pixels.foreach_set(pixels)
        nail.pack()

def bake(rig, motion, seat, fps):
    scene = bpy.context.scene
    scene.render.fps = fps
    rig.animation_data_clear()
    for ob in scene.objects:
        if ob.type=="MESH":
            ob.animation_data_clear()
            if ob.data.shape_keys:
                ob.data.shape_keys.animation_data_clear()
    for a in list(bpy.data.actions):
        bpy.data.actions.remove(a)
    rig.animation_data_create()
    for b in rig.pose.bones:
        b.rotation_mode="QUATERNION"
        b.rotation_quaternion=IDENTITY
        b.location=(0,0,0)
        b.scale=(1,1,1)
    for name,samples in motion.items():
        act = bpy.data.actions.new(name)
        rig.animation_data.action = act
        act.use_fake_user = True
        last = {}
        for frame,turns,translation in samples:
            t = (frame-samples[0][0])/max(1,samples[-1][0]-samples[0][0])
            seated = 1 if name=="SeatedPrepare" else (1-t*t*(3-2*t) if name=="StandUp" else 0)
            delta = (translation*1.045).lerp(seat[1],seated)
            for target in mapping:
                bone = rig.pose.bones[target]
                axes = bone.bone.matrix_local.to_quaternion()
                q = axes.inverted() @ turns[target] @ axes
                if seated:
                    q = q.slerp(seat[0][target],seated)
                    if target=="spine02":
                        q = q @ Quaternion((1,0,0),.008*math.sin((frame-1)*2*math.pi/(fps*4))*seated)
                if target in last:
                    q.make_compatible(last[target])
                bone.rotation_quaternion=q
                bone.keyframe_insert("rotation_quaternion",frame=frame,group=target)
                last[target]=q.copy()
                if target=="root":
                    bone.location=axes.inverted() @ delta
                    bone.keyframe_insert("location",frame=frame,group=target)
        print("Baked",name,flush=True)
    rig.animation_data.action=bpy.data.actions["GymIdle"]
    scene.frame_set(1)

motion,fps = read_motion()
seat = seated_pose()
bpy.ops.wm.open_mainfile(filepath=str(SOURCE / "B-athlete.blend"))
rig=bpy.data.objects["Human.rig"]
body=bpy.data.objects["B_Body"]
tank=next(o for o in bpy.context.scene.objects if o.name.startswith("Tank -"))
refine_chest(body)
regional_growth(body,[next(o for o in bpy.context.scene.objects if o.name.startswith("Training shorts"))])
sys.dont_write_bytecode=True
sys.path.insert(0,str(Path(__file__).parent))
from mpfb_jersey import fit_garment, check_pose_clearance
tank=fit_garment(body,tank,rig)
socks=[o for o in bpy.context.scene.objects if o.name.startswith("Crew sock")]
fit_garment(body,socks[0],rig,sock=True)
for duplicate in socks[1:]:
    bpy.data.objects.remove(duplicate,do_unlink=True)
refine_details()
# Object roles propagate to every primitive when Three.js splits multi-material meshes.
body["athleteRole"]="body"
tank["athleteRole"]="tank"
for ob in bpy.context.scene.objects:
    if ob.name.startswith(("Trainer","Crew sock")):
        ob["athleteRole"]="footwear"
    if ob.name.startswith("Training shorts"):
        ob["athleteRole"]="shorts"
    if ob.name.startswith("Short hair"):
        ob["athleteRole"]="hair"
bake(rig,motion,seat,fps)
check_pose_clearance(tank,body,rig)
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(ROOT/"assets/blender/bulk-life-mpfb.blend"))
bpy.ops.export_scene.gltf(filepath=str(ROOT/"public/assets/athlete-mpfb.glb"),export_format="GLB",
                          export_animations=True,export_animation_mode="ACTIONS",export_frame_step=3,
                          export_morph_normal=False,export_force_sampling=True,export_extras=True,
                          export_attributes=True)

