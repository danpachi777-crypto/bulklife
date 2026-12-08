"""Pack mobile textures after Blender export, before npm run assets:portrait (Python + Pillow)."""
import io
import json
from pathlib import Path
import struct

from PIL import Image

path = Path(__file__).resolve().parents[1] / "public/assets/athlete-mpfb.glb"
data = path.read_bytes()
json_length = struct.unpack_from("<I", data, 12)[0]
model = json.loads(data[20:20+json_length])
binary = memoryview(data)[28+json_length:]
images = {im["bufferView"]:im for im in model["images"]}
# Keep skin colour detail; the small teeth atlas and cloth microstructure have lower screen coverage.
limits = {"young_lightskinned_male_diffuse3":2048, "teeth":384, "B-skin-relief":1024,
          "Fabric029_1K-JPG_NormalGL":512, "Fabric029_1K-JPG_Roughness":512}
out = bytearray()
for index,view in enumerate(model["bufferViews"]):
    start = view.get("byteOffset",0)
    chunk = binary[start:start+view["byteLength"]]
    im = images.get(index)
    if im and im["name"] in limits:
        with Image.open(io.BytesIO(chunk)) as pixels:
            pixels.load()
            pixels.thumbnail((limits[im["name"]],)*2,Image.Resampling.LANCZOS)
            alpha = "A" in pixels.getbands() and pixels.getchannel("A").getextrema()[0]<255
            compressed = io.BytesIO()
            if alpha:
                pixels.save(compressed,format="PNG",optimize=True)
                mime="image/png"
            else:
                pixels.convert("RGB").save(compressed,format="JPEG",quality=94,subsampling=0,optimize=True)
                mime="image/jpeg"
            if compressed.tell()<len(chunk):
                chunk=compressed.getvalue()
                im["mimeType"]=mime
    out.extend(b"\0"*(-len(out)%4))
    view.update(byteOffset=len(out),byteLength=len(chunk))
    out.extend(chunk)
model["buffers"][0]["byteLength"]=len(out)
out.extend(b"\0"*(-len(out)%4))
header=json.dumps(model,separators=(",",":"),ensure_ascii=False).encode()
header+=b" "*(-len(header)%4)
total=28+len(header)+len(out)
temp=path.with_suffix(".glb.tmp")
temp.write_bytes(struct.pack("<4sIIII",b"glTF",2,total,len(header),0x4e4f534a)+header+
                 struct.pack("<II",len(out),0x004e4942)+out)
temp.replace(path)
print(f"MPFB runtime asset: {len(data):,} to {total:,} bytes")

