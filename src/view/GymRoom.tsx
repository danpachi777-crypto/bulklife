import {useEffect,useMemo} from 'react';
import {useFrame,useLoader} from '@react-three/fiber';
import {CanvasTexture,Mesh} from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {GYM_ASSET_URL} from './portraitAsset';
/** The actual beveled Blender room, shared by title, home and inspection. */
export function GymRoom({club=false,light=false,awards=0,upgraded=false}:{club?:boolean;light?:boolean;awards?:number;upgraded?:boolean}={}){
  const asset=useLoader(GLTFLoader,club?(light?"/assets/club-gym-light.glb":"/assets/club-gym.glb"):GYM_ASSET_URL);
  const root=useMemo(()=>{
    const s=asset.scene.clone(true);
    const backdrop=s.getObjectByName('GymV4Backdrop');
    for(const part of [...(backdrop?.children ?? [])]){
      if(part.name.startsWith('Bench'))s.attach(part);
    }
    s.traverse(o=>{if(o instanceof Mesh){o.castShadow=!o.name.startsWith('GymFloor');o.receiveShadow=true;}});
    return s;
  },[asset]);
  useEffect(()=>{if(club)root.traverse(o=>{const match=/^Award(\d)/.exec(o.name);if(match)o.visible=Number(match[1])<awards;if(o.name.startsWith('Upgrade'))o.visible=upgraded;});},[root,awards,club,upgraded]);
  const backdrop=root.getObjectByName('GymV4Backdrop');
  useFrame(({camera})=>{if(backdrop)backdrop.visible=camera.position.z>.4;});
  return <primitive object={root}/>;
}
export function ContactShade(){
  const texture=useMemo(()=>{const c=document.createElement('canvas');c.width=c.height=128;const x=c.getContext('2d')!;const g=x.createRadialGradient(64,64,5,64,64,64);g.addColorStop(0,'rgba(0,0,0,.48)');g.addColorStop(.5,'rgba(0,0,0,.20)');g.addColorStop(1,'rgba(0,0,0,0)');x.fillStyle=g;x.fillRect(0,0,128,128);return new CanvasTexture(c);},[]);
  useEffect(()=>()=>texture.dispose(),[texture]);
  return <mesh rotation={[-Math.PI/2,0,0]} position={[0,.002,.02]}><planeGeometry args={[.8,.6]}/><meshBasicMaterial map={texture} transparent depthWrite={false}/></mesh>;
}
