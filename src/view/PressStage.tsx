import { Suspense, useEffect, useLayoutEffect, useMemo } from "react";
import { Canvas, useLoader, useThree } from "@react-three/fiber";
import { PerspectiveCamera } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import type { Career } from "../core/model";
import { Athlete } from "./AthleteStudio";
import { PressRoomSet } from "./PressRoomSet";
import { useReducedMotion } from "../ui/presentationSettings";

type Props = { career: Career; answeredAt: number | null; onReady: () => void; registration?: boolean };

function SetAndActor({career, answeredAt, onReady}: Props) {
  const reduced = useReducedMotion();
  const [chairAsset, micAsset] = useLoader(GLTFLoader, ["/assets/press-chair.glb", "/assets/press-handheld.glb"]);
  const chair = useMemo(() => chairAsset.scene.clone(true), [chairAsset]);
  const mic = useMemo(() => micAsset.scene.clone(true), [micAsset]);
  return <>
    <primitive object={chair} position={[0,0,-.48]} />
    <Athlete body={career.athlete.body} hair={career.athlete.appearance.hair}
      model={career.versions.model} clip="SeatedPrepare" playing={!reduced} mode="normal"
      wear presentation="press" selected="chest" onReady={onReady}
      interview={{microphone: mic, answeredAt}} />
  </>;
}

function PressCamera({height,registration}: {height:number;registration:boolean}) {
  const { camera, size, invalidate }=useThree();
  useLayoutEffect(()=>{
    if (!(camera instanceof PerspectiveCamera)) return;
    const mobile=size.width<=700 && (registration || size.height>size.width);
    const scale=height/178;
    camera.position.set(-.52,1.07*scale,1.83);
    camera.lookAt(0,.78*scale,-.42);
    camera.fov=mobile ? 68 : 39;
    camera.setViewOffset(size.width,size.height, mobile ? 0 : -size.width*.222,
      mobile ? size.height*.17 : -size.height*.067,size.width,size.height);
    if (registration) {
      camera.position.set(-.54,1.44*scale,2.45);
      camera.lookAt(0,1.09*scale,0);
      camera.fov=mobile ? 49 : 40;
      camera.setViewOffset(size.width,size.height,mobile ? 0 : -size.width*.235,
        mobile ? -size.height*.04 : -size.height*.035,size.width,size.height);
    }
    camera.updateProjectionMatrix();
    invalidate();
  },[camera,size,height,invalidate,registration]);
  useEffect(()=>{
    const timer=window.setInterval(()=>{if(!document.hidden) invalidate();},1000/30);
    return ()=>window.clearInterval(timer);
  },[invalidate]);
  return null;
}

export default function PressStage(props: Props) {
  const reduced=useReducedMotion();
  return <Canvas dpr={[1,1.35]} shadows="soft" frameloop="demand"
    camera={{near:.05,far:22}} gl={{antialias:true,alpha:false}}
    style={{position:"absolute",inset:0}}>
    <color attach="background" args={["#252425"]}/>
    <PressCamera height={props.career.athlete.body.height} registration={!!props.registration}/>
    <hemisphereLight args={["#f8ebe0","#554d4e",1.0]} />
    <directionalLight position={[-1.6,2.9,2.2]} color="#ffe6cd" intensity={2.0}
      castShadow shadow-mapSize={[1024,1024]} shadow-camera-left={-2.5} shadow-camera-right={2.5}
      shadow-camera-top={2.6} shadow-camera-bottom={-1.3} shadow-normalBias={.008}/>
    <directionalLight position={[1.8,2,-1.2]} color="#c2ccdb" intensity={1.15}/>
    <PressRoomSet/>
    <Suspense fallback={null}>{props.registration
      ? <Athlete body={props.career.athlete.body} hair={props.career.athlete.appearance.hair}
          model={props.career.versions.model} clip="GymIdle" playing={!reduced} mode="normal"
          wear presentation="creation" selected="chest" onReady={props.onReady}/>
      : <SetAndActor {...props}/>}</Suspense>
  </Canvas>;
}
