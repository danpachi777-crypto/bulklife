import { useEffect, useMemo } from "react";
import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from "three";

// One repeating slab with aggregate, broad stains, panel joints and form-tie holes.
function concrete() {
  const tile = document.createElement("canvas");
  tile.width = tile.height = 512;
  const ctx = tile.getContext("2d")!;
  let seed = 1481;
  const noise = () => ((seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296);
  ctx.fillStyle = "#a19d99";
  ctx.fillRect(0, 0, 512, 512);
  for (const [width, alpha] of [[4,.15],[12,.14],[40,.17],[140,.19],[512,.22]]) {
    const layer = document.createElement("canvas");
    layer.width = layer.height = width;
    const lc = layer.getContext("2d")!;
    const pixels = lc.createImageData(width,width);
    for(let i=0;i<pixels.data.length;i+=4) {
      const gray = Math.floor(noise()*255);
      pixels.data.set([gray,gray,gray,255],i);
    }
    lc.putImageData(pixels,0,0);
    ctx.globalAlpha = alpha;
    ctx.drawImage(layer,0,0,512,512);
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = "#534f4c";
  ctx.fillRect(0,0,512,2); ctx.fillRect(0,0,2,512);
  for(const x of [28,484]) for(const y of [26,486]) {
    ctx.fillStyle="#726f6c";ctx.beginPath();ctx.arc(x,y,2.4,0,2*Math.PI);ctx.fill();
  }
  const texture = new CanvasTexture(tile);
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

function wallSign() {
  const canvas = document.createElement("canvas");
  canvas.width=1024; canvas.height=180;
  const ctx=canvas.getContext("2d")!;
  ctx.font="italic 900 164px Arial";
  ctx.textAlign="center"; ctx.textBaseline="middle";
  ctx.shadowColor="#080807";ctx.shadowBlur=5;ctx.shadowOffsetY=6;
  ctx.fillStyle="#93908b";
  ctx.fillText("BULK LIFE",512,91,990);
  const texture=new CanvasTexture(canvas);
  texture.colorSpace=SRGBColorSpace;
  return texture;
}

export function PressRoomSet() {
  const surfaces = useMemo(() => {
    const wall=concrete(), floor=wall.clone();
    wall.repeat.set(12,4);floor.repeat.set(12,12);
    return {wall,floor,sign:wallSign()};
  },[]);
  useEffect(()=>()=>Object.values(surfaces).forEach(t=>t.dispose()),[surfaces]);
  return <>
    <mesh position={[0,2,-1.68]} receiveShadow>
      <planeGeometry args={[16,4]}/>
      <meshStandardMaterial map={surfaces.wall} color="#606670" roughness={.88} bumpMap={surfaces.wall} bumpScale={.006}/>
    </mesh>
    <mesh rotation-x={-Math.PI/2} receiveShadow>
      <planeGeometry args={[16,16]}/>
      <meshStandardMaterial map={surfaces.floor} color="#686060" roughness={.57} metalness={.14} bumpMap={surfaces.floor} bumpScale={.006}/>
    </mesh>
    <mesh position={[.23,1.47,-1.66]}><planeGeometry args={[2.7,.48]}/>
      <meshStandardMaterial map={surfaces.sign} transparent depthWrite={false} color="#8c8987" roughness={.65}/>
    </mesh>
    <mesh position={[-.25,1.83,-1.60]}><boxGeometry args={[1.26,.05,.13]}/><meshStandardMaterial color="#272525"/></mesh>
    <mesh position={[-.25,1.798,-1.534]}><boxGeometry args={[.96,.012,.027]}/><meshBasicMaterial color="#ffe5bc"/></mesh>
    <pointLight position={[-.25,1.75,-1.43]} color="#ffba89" intensity={.85} distance={2.7} decay={2}/>
  </>;
}
