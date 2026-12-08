import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { AnimationMixer, SkinnedMesh, Vector3 } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { PARTS } from "../src/core/model";
import { mpfbPlacement } from "../src/view/mpfbPlacement";
import { PORTRAIT_ASSET_URL } from "../src/view/portraitAsset";

Object.assign(globalThis, {self:globalThis, createImageBitmap:async()=>({width:1,height:1,close(){}})});
test("the production MPFB athlete retains regional growth, game clips and bench contact",async()=>{
  const bytes=readFileSync("public"+PORTRAIT_ASSET_URL.split("?")[0]);
  const actor=await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),"");
  const clips=JSON.parse(readFileSync("public/assets/portrait-v8-standard.json","utf8")).clips as string[];
  const scene=actor.scene, mixer=new AnimationMixer(scene);
  assert.deepEqual(actor.animations.map(c=>c.name).sort(),clips.sort());
  const parts:Record<string,SkinnedMesh[]>={};
  scene.traverse(o=>{
    if(!(o instanceof SkinnedMesh))return;
    const role=o.userData.athleteRole??o.parent?.userData.athleteRole;
    if(role)(parts[role]??=[]).push(o);
  });
  const skin=parts.body.find(o=>o.morphTargetDictionary?.chest!==undefined)!;
  for(const name of [...PARTS,"Adipose","LeanFat"]){
    const index=skin.morphTargetDictionary![name];
    assert.ok(index!==undefined,name);
    const a=skin.geometry.morphAttributes.position[index];
    assert.ok(Array.from(a.array).some(x=>Math.abs(x)>.001),name);
  }
  assert.ok(parts.tank.some(m=>m.morphTargetDictionary?.chest!==undefined));
  const place=mpfbPlacement(scene), v=new Vector3();
  for(const height of [165,176.5,185,193]){
    scene.scale.setScalar(height/185);
    const seated=actor.animations.find(c=>c.name==="SeatedPrepare")!;
    mixer.clipAction(seated).play();
    mixer.setTime(5);
    place(1,true);
    scene.updateMatrixWorld(true);
    let sole=Infinity,seat=Infinity;
    for(const role of ["shorts","footwear"]){
      for(const mesh of parts[role]){
        mesh.skeleton.update();
        for(let i=0;i<mesh.geometry.attributes.position.count;i++){
          mesh.getVertexPosition(i,v);mesh.localToWorld(v);
          if(role==="footwear")sole=Math.min(sole,v.y);
          else if(v.z>-.22*height/185 && v.z<.16*height/185)seat=Math.min(seat,v.y);
        }
      }
    }
    assert.ok(Math.abs(sole)<.003,`shoe at ${height} cm: ${sole}`);
    assert.ok(Math.abs(seat-.4825)<.005,`shorts at ${height} cm: ${seat}`);
    mixer.stopAllAction();place(0,true);
  }
});

