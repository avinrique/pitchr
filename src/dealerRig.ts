import { Bone, Quaternion, Vector3 } from 'three';

// Rotate in world space so an arbitrarily oriented imported bone points its
// child at the target. This preserves the skin's original bind orientation.
export function aimBone(bone:Bone,child:Bone,target:Vector3) {
  const origin=bone.getWorldPosition(new Vector3());
  const from=child.getWorldPosition(new Vector3()).sub(origin).normalize();
  const to=target.clone().sub(origin).normalize();
  if(to.lengthSq()<1e-10)return;
  const world=bone.getWorldQuaternion(new Quaternion());
  world.premultiply(new Quaternion().setFromUnitVectors(from,to));
  const parent=bone.parent?.getWorldQuaternion(new Quaternion()) ?? new Quaternion();
  bone.quaternion.copy(parent.invert().multiply(world));
  bone.updateWorldMatrix(false,true);
}

// Analytic two-bone IK: keep wrist/card contact without scaling either limb.
export function reachArm(upper:Bone,fore:Bone,hand:Bone,target:Vector3,pole:Vector3) {
  const shoulder=upper.getWorldPosition(new Vector3());
  const elbow=fore.getWorldPosition(new Vector3());
  const wrist=hand.getWorldPosition(new Vector3());
  const a=shoulder.distanceTo(elbow),b=elbow.distanceTo(wrist);
  const direction=target.clone().sub(shoulder);
  const length=direction.length();
  if(length<1e-8||a<1e-8||b<1e-8)return;
  direction.divideScalar(length);
  const reach=Math.max(Math.abs(a-b)+.00001,Math.min(length,a+b-.00001));
  const along=(a*a-b*b+reach*reach)/(2*reach);
  const height=Math.sqrt(Math.max(0,a*a-along*along));
  const bend=pole.clone().sub(shoulder);
  bend.addScaledVector(direction,-bend.dot(direction));
  if(bend.lengthSq()<1e-8)bend.crossVectors(direction,new Vector3(0,0,1));
  if(bend.lengthSq()<1e-8)bend.crossVectors(direction,new Vector3(0,1,0));
  bend.normalize();
  const desiredElbow=shoulder.clone().addScaledVector(direction,along).addScaledVector(bend,height);
  const desiredWrist=shoulder.clone().addScaledVector(direction,reach);
  aimBone(upper,fore,desiredElbow);
  aimBone(fore,hand,desiredWrist);
}
