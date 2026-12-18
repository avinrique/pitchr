import test from 'node:test';
import assert from 'node:assert/strict';
import { Bone, Group, Vector3 } from 'three';
import { reachArm } from '../src/dealerRig.ts';
function arm() {
 const root=new Group();root.position.set(1,-2,3);root.scale.setScalar(1.44);root.rotation.y=.12;
 const upper=new Bone(), fore=new Bone(), hand=new Bone();upper.position.set(-.2,.5,0);fore.position.set(0,-.3,0);hand.position.set(0,-.25,0);
 root.add(upper);upper.add(fore);fore.add(hand);root.updateMatrixWorld(true);
 return {root,upper,fore,hand};
}
test('both arms reach the moving packet without changing bone lengths',()=>{
 for(const x of [-.15,.12]) {
  const {root,upper,fore,hand}=arm();
  const target=root.localToWorld(new Vector3(x,.2,.24));const pole=root.localToWorld(new Vector3(-.7,.1,0));
  reachArm(upper,fore,hand,target,pole);
  const s=upper.getWorldPosition(new Vector3()),e=fore.getWorldPosition(new Vector3()),w=hand.getWorldPosition(new Vector3());
  assert.ok(w.distanceTo(target)<.00001,'wrist must stay on the packet');
  assert.ok(Math.abs(s.distanceTo(e)-.432)<.00001,'upper arm must not stretch');
  assert.ok(Math.abs(e.distanceTo(w)-.36)<.00001,'forearm must not stretch');
 }
});
test('an unreachable packet keeps the arm finite and within its reach',()=>{
 const {upper,fore,hand}=arm();reachArm(upper,fore,hand,new Vector3(50,50,50),new Vector3(0,0,0));
 const s=upper.getWorldPosition(new Vector3()),w=hand.getWorldPosition(new Vector3());
 assert.ok(Number.isFinite(w.x)&&Number.isFinite(w.y)&&Number.isFinite(w.z));
 assert.ok(s.distanceTo(w)<=.79201);
});
