"""Fit a continuous sleeveless jersey to the athlete's bind surface.

Cut the neckline and armholes through triangles. Interpolate every new edge vertex's
skin weights and morph displacement from the same skin triangle.
"""
import math
from collections import defaultdict

import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

def smooth_binding(jersey, body):
    """Relax the cut edge on the skin surface and leave clearance over the shoulder."""
    data=jersey.data
    edges=defaultdict(int)
    for poly in data.polygons:
        for edge in poly.edge_keys:
            edges[edge]+=1
    neighbors=defaultdict(list)
    for (a,b),count in edges.items():
        if count==1:
            neighbors[a].append(b)
            neighbors[b].append(a)
    coords=np.array([v.co[:] for v in data.vertices])
    original=coords.copy()
    surface=BVHTree.FromPolygons([v.co for v in body.data.vertices],
                                 [tuple(p.vertices) for p in body.data.polygons])
    for _ in range(5):
        previous=coords.copy()
        for i,adjacent in neighbors.items():
            if len(adjacent)!=2 or original[i,2]<1.315:
                continue
            # A triangle cut can leave a pair of near-coincident boundary vertices.
            # Relax toward the neighbours while preserving the centre of each strap.
            target=.45*previous[i]+.55*np.mean(previous[adjacent],axis=0)
            point,normal,_,_=surface.find_nearest(Vector(target))
            coords[i]=np.array(point)+np.array(normal)*.008
    delta=coords-original
    for key in data.shape_keys.key_blocks:
        before=np.array([p.co[:] for p in key.data])
        key.data.foreach_set("co",(before+delta).astype("f").ravel())
    data.vertices.foreach_set("co",coords.astype("f").ravel())
    data.update()

def check_pose_clearance(jersey, body, rig):
    """Fit the binding in the evaluated poses, converting corrections back to bind space."""
    scene=bpy.context.scene
    original=rig.animation_data.action
    frame=scene.frame_current
    for _ in range(4):
        changed=False
        for name in ("GymIdle","FrontDoubleBiceps","TrainingPress","SeatedPrepare"):
            rig.animation_data.action=bpy.data.actions[name]
            scene.frame_set(1)
            graph=bpy.context.evaluated_depsgraph_get()
            surface=BVHTree.FromObject(body,graph)
            posed=jersey.evaluated_get(graph).data
            matrices={g.index:np.array((rig.pose.bones[g.name].matrix @
                      rig.data.bones[g.name].matrix_local.inverted()).to_3x3())
                      for g in jersey.vertex_groups if g.name in rig.pose.bones}
            shifts={}
            for v in jersey.data.vertices:
                if v.co.z<1.32:
                    continue
                p=posed.vertices[v.index].co
                hit,n,_,_=surface.find_nearest(p)
                gap=(p-hit).dot(n)
                if gap>=.0009:
                    continue
                rotation=sum((group.weight*matrices[group.group] for group in v.groups
                              if group.group in matrices),np.zeros((3,3)))
                shifts[v.index]=Vector(np.linalg.pinv(rotation) @ np.array(n)*(.0018-gap))
            if shifts:
                for key in jersey.data.shape_keys.key_blocks:
                    for i,shift in shifts.items():
                        key.data[i].co+=shift
                for i in shifts:
                    jersey.data.vertices[i].co=jersey.data.shape_keys.key_blocks[0].data[i].co
                jersey.data.update()
                changed=True
        if not changed:
            break
    rig.animation_data.action=original
    scene.frame_set(frame)

def fit_garment(body, prototype, rig, sock=False):
    data = body.data
    normals = np.array([v.normal[:] for v in data.vertices])
    base = np.array([v.co[:] for v in data.vertices])
    field = []
    shell = []
    for (x,y,z),normal in zip(base,normals):
        ax = abs(x)
        front = np.clip((-y+.014)/.105,0,1)
        neck = 1.484-.096*front + .164*(ax/.114)**2.6
        pit = .139 + .060*np.exp(-max(0,z-1.31)/.075)
        # Crop the lateral torso where the delt separates from the chest.
        armhole = pit-ax if z>1.28 else .207-ax
        hem = 1.015+.003*math.sin(28*x+15*y)
        field.append(min(z-.048,.207-z) if sock else min(z-hem,neck-z,armhole,1.60-z))
        low = np.clip((1.31-z)/.26,0,1)
        fold = low*(.0026*math.sin(39*x+18*z)+.0021*math.cos(29*y-32*z))
        allowance = .0055 + .008*low + fold + .0035*math.exp(-((z-hem-.006)/.005)**2)
        if sock:
            allowance=.003+.0015*math.exp(-((z-.200)/.005)**2)
        shell.append(np.array([x,y,z])+normal*allowance)
    shell=np.array(shell)
    indices={}
    points=[]
    sources=[]
    faces=[]
    def vertex(a,b,t):
        key=(a,b) if a<=b else (b,a)
        if key not in indices:
            indices[key]=len(points)
            sources.append((a,b,t))
            points.append(shell[a]*(1-t)+shell[b]*t)
        return indices[key]
    data.calc_loop_triangles()
    for tri in data.loop_triangles:
        a,b,c=tri.vertices
        if tri.material_index!=0:
            continue
        poly=[]
        for i,j in [(a,b),(b,c),(c,a)]:
            if field[i]>=0:
                poly.append(vertex(i,i,0))
            if (field[i]>=0)!=(field[j]>=0):
                poly.append(vertex(i,j,field[i]/(field[i]-field[j])))
        if len(poly)>=3:
            faces.append(poly)
    mesh=bpy.data.meshes.new("Fitted crew socks" if sock else "Fitted training jersey")
    mesh.from_pydata(points,[],faces)
    mesh.update()
    jersey=bpy.data.objects.new("Crew socks" if sock else "Training jersey",mesh)
    bpy.context.collection.objects.link(jersey)
    jersey.parent=rig
    mesh.materials.append(prototype.data.materials[0])
    layer=mesh.uv_layers.new()
    for p in mesh.polygons:
        p.use_smooth=True
        # Unwrap the weave around the trunk; keep the back seam local to a face.
        coords=[]
        for i in p.vertices:
            x,y,z=points[i]
            coords.append([math.atan2(x,-y)/(2*math.pi)+.5,(z-1.01)*1.9])
        if max(uv[0] for uv in coords)-min(uv[0] for uv in coords)>.5:
            for uv in coords:
                if uv[0]<.5:
                    uv[0]+=1
        for loop,uv in zip(p.loop_indices,coords):
            layer.data[loop].uv=uv
    groups={}
    for index,(a,b,t) in enumerate(sources):
        weights=defaultdict(float)
        for i,blend in [(a,1-t),(b,t)]:
            for w in data.vertices[i].groups:
                name=body.vertex_groups[w.group].name
                if name in rig.data.bones and rig.data.bones[name].use_deform:
                    weights[name]+=blend*w.weight
        top=sorted(weights.items(),key=lambda item:-item[1])[:4]
        total=sum(w for _,w in top)
        for name,w in top:
            if w>0:
                if name not in groups:
                    groups[name]=jersey.vertex_groups.new(name=name)
                groups[name].add([index],w/total,"REPLACE")
    jersey.shape_key_add(name="Basis")
    ids0=np.array([a for a,_,_ in sources])
    ids1=np.array([b for _,b,_ in sources])
    blend=np.array([t for _,_,t in sources])[:,None]
    for key in list(data.shape_keys.key_blocks)[1:]:
        delta=np.array([p.co[:] for p in key.data])-base
        offset=delta[ids0]*(1-blend)+delta[ids1]*blend
        if np.max(abs(offset))<.00008:
            continue
        target=jersey.shape_key_add(name=key.name,from_mix=False)
        target.data.foreach_set("co",(points+offset).astype("f").ravel())
    modifier=jersey.modifiers.new("Follow athlete","ARMATURE")
    modifier.object=rig
    if not sock:
        smooth_binding(jersey,body)
    bpy.data.objects.remove(prototype,do_unlink=True)
    return jersey

