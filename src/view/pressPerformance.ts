import { Matrix4, Object3D, Quaternion, Vector3 } from "three";

const position = (bone: Object3D) => bone.getWorldPosition(new Vector3());
const rotation = (bone: Object3D) => bone.getWorldQuaternion(new Quaternion());

function handBasis(across: Vector3, forward: Vector3) {
  const y = across.normalize();
  const x = y.clone().cross(forward).normalize();
  return new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(x, y, x.clone().cross(y)));
}

function turnToward(bone: Object3D, end: Object3D, direction: Vector3) {
  const current = position(end).sub(position(bone)).normalize();
  const delta = new Quaternion().setFromUnitVectors(current, direction.normalize());
  bone.quaternion.copy(rotation(bone.parent!).invert().multiply(delta).multiply(rotation(bone)));
  bone.updateWorldMatrix(false, true);
}

/** Layer a two-link reach on the Blender seated clip, in the actor's actual proportions. */
export function pressPerformance(root: Object3D, microphone: Object3D) {
  const find = (...names: string[]) => names.map(name => root.getObjectByName(name)).find(Boolean);
  const upper = find("upperarm01R", "upperArmR"), elbow = find("lowerarm01R", "forearmR");
  const wrist = find("wristR", "handR");
  let knuckle = find("finger3-1R");
  const simplified = !knuckle;
  if (wrist && !knuckle) {
    knuckle = new Object3D();
    knuckle.position.y = .072;
    wrist.add(knuckle);
  }
  const head = find("head"), eye = find("eyeR"), jaw = find("jaw");
  const index = find("finger2-1R"), pinky = find("finger5-1R");
  if (!upper || !elbow || !wrist || !knuckle || !head) return null;
  const joints = [head, upper, elbow, wrist];
  const legs = ["L","R"].map(side => ({
    thigh: find("thigh"+side), shin: find("shin"+side), foot: find("foot"+side)
  }));
  if (simplified) for (const {thigh,shin,foot} of legs) {
    if (thigh && shin && foot) joints.push(thigh,shin,foot);
  }
  if (jaw) joints.push(jaw);
  const fingers: Object3D[] = [];
  for (let digit = 2; digit <= 5; digit++) {
    for (let link = 1; link <= 3; link++) {
      const bone = find(`finger${digit}-${link}R`);
      if (bone) fingers.push(bone);
    }
  }
  joints.push(...fingers);
  const originals = joints.map(bone => bone.quaternion.clone());
  let posed = false;
  return {
    restore() {
      if (posed) joints.forEach((bone, i) => bone.quaternion.copy(originals[i]));
    },
    pose(replyTime: number | null, time: number) {
      if (!microphone.parent) return;
      joints.forEach((bone, i) => originals[i].copy(bone.quaternion));
      posed = true;
      const t = Math.min(1, (replyTime ?? 0) / .85);
      const lift = t*t*(3-2*t);
      head.rotateY(.085 + .022*Math.sin(time*.7) - lift*.08);
      head.rotateX(lift*(.045 + .019*Math.sin(time*4)));
      if (jaw && t > .65) jaw.rotateX(.045*(.5+.5*Math.sin(time*14)));
      root.updateWorldMatrix(true, true);
      if (simplified) {
        for (const {thigh,shin,foot} of legs) {
          if (!thigh || !shin || !foot) continue;
          turnToward(thigh,shin,new Vector3(0,-.12,1));
          turnToward(shin,foot,new Vector3(0,-1,-.08));
        }
        const hip = legs[0].thigh;
        if (hip) root.position.y += .57 - position(hip).y;
        root.updateWorldMatrix(true,true);
      }
      const shoulder = position(upper), restWrist = position(wrist);
      const mouth = position(eye ?? head);
      if (eye) mouth.add(new Vector3(.03,-.073,.028));
      else mouth.add(new Vector3(0,.09,.095));
      const up = new Vector3(.06,.98,-.12).lerp(new Vector3(.17,.81,-.55),lift).normalize();
      const forward = new Vector3(.25,0,.97);
      forward.addScaledVector(up,-up.dot(forward)).normalize();
      const inward = up.clone().cross(forward).normalize();
      const palmLength = restWrist.distanceTo(position(knuckle));
      const rest = simplified ? new Vector3(shoulder.x,.64,-.20) : restWrist.add(new Vector3(-.025,.082,-.01));
      const dest = rest.lerp(
        mouth.clone().add(new Vector3(-.050,-.065,.045)).addScaledVector(up,-.17)
          .addScaledVector(forward,-palmLength).addScaledVector(inward,-.019), lift);
      const span = dest.clone().sub(shoulder);
      const axis = span.clone().normalize();
      const a = shoulder.distanceTo(position(elbow)), b = position(elbow).distanceTo(position(wrist));
      const d = Math.min(a+b-.001, Math.max(Math.abs(a-b)+.001, span.length()));
      const along = (a*a-b*b+d*d)/(2*d);
      const pole = new Vector3(-.68,-1,.18);
      pole.addScaledVector(axis,-pole.dot(axis)).normalize();
      const bend = shoulder.clone().addScaledVector(axis,along).addScaledVector(pole,Math.sqrt(Math.max(0,a*a-along*along)));
      turnToward(upper,elbow,bend.sub(shoulder));
      turnToward(elbow,wrist,dest.sub(position(elbow)));
      if (index && pinky) {
        const basis = handBasis(position(index).sub(position(pinky)), position(knuckle).sub(position(wrist)));
        const target = handBasis(up.clone(),forward);
        wrist.quaternion.copy(rotation(wrist.parent!).invert().multiply(target).multiply(basis.invert()).multiply(rotation(wrist)));
        wrist.updateWorldMatrix(false,true);
      }
      const grip = position(knuckle).addScaledVector(inward,.019);
      for (const bone of fingers) {
        const end = bone.children[0];
        if (!end) continue;
        const segment = Number(bone.name.match(/-(\d)/)?.[1] ?? 1);
        const angle = [0,.72,2.0,3.15][segment];
        turnToward(bone,end,forward.clone().multiplyScalar(Math.cos(angle)).addScaledVector(inward,Math.sin(angle)));
      }
      microphone.position.copy(microphone.parent!.worldToLocal(grip));
      microphone.quaternion.copy(rotation(microphone.parent!).invert().multiply(
        new Quaternion().setFromUnitVectors(new Vector3(0,1,0),up)));
      microphone.visible = true;
    }
  };
}
