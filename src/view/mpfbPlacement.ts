import { Object3D, Vector3 } from "three";

/** Bench cushion top and sole offsets in metres in the exported studio and athlete. */
const benchTop = .4825;
const seatedShortsBottom = .47432;
const uprightSole = -.01742;
const uprightBareFoot = -.00468;
const seatedBareFoot = .01524;

export function mpfbPlacement(actor: Object3D) {
  const legs = ["L","R"].flatMap(side => [
    actor.getObjectByName("lowerleg02"+side),
    actor.getObjectByName("foot"+side),
  ]).filter((joint): joint is Object3D => !!joint)
    .map(joint => ({joint, rest: joint.position.clone()}));
  const origin = new Vector3(), offset = new Vector3();
  return (seated: number, wear: boolean) => {
    const scale = actor.scale.y;
    const hipLift = benchTop - seatedShortsBottom*scale;
    actor.position.y = (1-seated)*scale*(wear ? -uprightSole : -uprightBareFoot) + seated*hipLift;
    // Distribute the required length change along the shin while preserving foot size.
    const shift = -seated*(hipLift + (wear ? 0 : seatedBareFoot*scale))*.5;
    for (const {joint,rest} of legs) {
      joint.position.copy(rest);
      if (!shift || !joint.parent) continue;
      const parent=joint.parent;
      origin.set(0,0,0);
      offset.set(0,shift,0);
      parent.worldToLocal(origin);
      parent.worldToLocal(offset);
      joint.position.add(offset.sub(origin));
    }
  };
}

