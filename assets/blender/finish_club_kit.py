"""Finish all three exported athlete frames without changing skeleton or animation tracks.
Run after the Blender athlete export, then run npm run assets:portrait.
"""
import hashlib, io, json, math, struct
from pathlib import Path
import numpy as np
from PIL import Image

assets=Path(__file__).resolve().parents[2]/"public/assets"
y,x=np.indices((512,512))
# A continuous jersey knit: interlocking loops and a quiet diagonal twill.
height=.42*np.sin(x*math.tau/8+1.25*np.sin(y*math.tau/12))+.22*np.cos(y*math.tau/8+x*math.tau/16)
nx=(np.roll(height,1,1)-np.roll(height,-1,1))*.48
ny=(np.roll(height,1,0)-np.roll(height,-1,0))*.48
normal=np.stack([nx,ny,np.ones_like(nx)],axis=2)
normal/=np.linalg.norm(normal,axis=2)[:,:,None]
buf=io.BytesIO()
Image.fromarray(((normal*.5+.5)*255).astype('uint8')).save(buf,format='PNG')
for frame in ('standard','tall','broad'):
    path=assets/('athlete-v8-'+frame+'.glb')
    raw=path.read_bytes()
    size=struct.unpack_from('<I',raw,12)[0]
    gltf=json.loads(raw[20:20+size])
    if any(i.get('name')=='Club jersey micro-knit' for i in gltf['images']):continue
    binary=bytearray(raw[28+size:])
    image_data=buf.getvalue()
    view=len(gltf['bufferViews'])
    gltf['bufferViews'].append(dict(buffer=0,byteOffset=len(binary),byteLength=len(image_data)))
    idx=len(gltf['images'])
    gltf['images'].append(dict(name='Club jersey micro-knit',bufferView=view,mimeType='image/png'))
    tex=len(gltf['textures'])
    gltf['textures'].append(dict(source=idx))
    binary.extend(image_data)
    binary.extend(b'\x00'*(-len(binary)%4))
    for mesh in gltf['meshes']:
        for p in mesh['primitives']:
            m=gltf['materials'][p['material']]
            name=m['name']
            if name=='BL_V3_Skin':
                m['normalTexture']['scale']=.22
                # Follow the original cheek plane and mandibular angle on each frame.
                # Offsets fade before eyelids, lips and the hairline; bind weights stay intact.
                a=gltf['accessors'][p['attributes']['POSITION']]
                v=gltf['bufferViews'][a['bufferView']]
                pos=np.ndarray((a['count'],3),dtype='<f4',buffer=binary,offset=v.get('byteOffset',0)+a.get('byteOffset',0),strides=(v.get('byteStride',12),4))
                x,h,z=pos.T.copy()
                stature=h.max()
                front=np.clip((z-.022)/.05,0,1)
                cheek=np.exp(-((abs(x)-.054)/.022)**2-((h/stature-.923)/.012)**2)*front
                jaw=np.exp(-((abs(x)-.061)/.020)**2-((h/stature-.902)/.012)**2)*front
                pos[:,0]+=.0018*cheek*np.sign(x)-.0009*jaw*np.sign(x)
                pos[:,2]+=.0024*cheek
                a['min']=pos.min(axis=0).tolist()
                a['max']=pos.max(axis=0).tolist()
            if name not in ['BL_V6_SlateKnit','BL_V4_NavyWoven','BL_V4_CottonSock','BL_V4_TrainerUpper']:continue
            m['normalTexture']=dict(index=tex,scale=.095)
            if name not in ['BL_V6_SlateKnit','BL_V4_NavyWoven']:continue
            tank=name=='BL_V6_SlateKnit'
            m['pbrMetallicRoughness']['baseColorFactor']=([.092,.092,.089,1] if tank else [.134,.135,.131,1])
            a=gltf['accessors'][p['attributes']['POSITION']]
            v=gltf['bufferViews'][a['bufferView']]
            pos=np.ndarray((a['count'],3),dtype='<f4',buffer=binary,offset=v.get('byteOffset',0)+a.get('byteOffset',0),strides=(v.get('byteStride',12),4))
            x,h,z=pos.T.copy()
            t=(h-h.min())/(h.max()-h.min())
            # Soft radial folds below the chest and where the shorts hang at the thigh.
            envelope=np.sin(np.pi*t)**2 * (1-t)**2
            ripple=.004*envelope*(1+np.sin(62*x+15*t+1.1*np.cos(31*t)))
            origin=x if tank else x-np.sign(x)*.10
            r=np.maximum(.025,np.hypot(origin,z))
            pos[:,0]+=ripple*origin/r
            pos[:,2]+=ripple*z/r
            a['min']=pos.min(axis=0).tolist()
            a['max']=pos.max(axis=0).tolist()
    gltf['buffers'][0]['byteLength']=len(binary)
    header=json.dumps(gltf,separators=(',',':')).encode()
    header+=b' '*(-len(header)%4)
    out=struct.pack('<4sIIII',b'glTF',2,28+len(header)+len(binary),len(header),0x4e4f534a)+header+struct.pack('<II',len(binary),0x004e4942)+binary
    path.write_bytes(out)
    meta=assets/('portrait-v8-'+frame+'.json')
    data=json.loads(meta.read_text(encoding='utf8'))
    data.update(sha256=hashlib.sha256(out).hexdigest(),glbBytes=len(out))
    meta.write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n',encoding='utf8')
