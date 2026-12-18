import { useEffect, useMemo } from 'react';
import { useFrame, useLoader } from '@react-three/fiber';
import { Bone, Mesh, MeshStandardMaterial, Matrix4, Quaternion, Skeleton, SkinnedMesh, Vector3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { DealerChair } from './DealerChair';
import { reachArm } from './dealerRig';
import { filmTime } from './filmTime';
import { cardGripPose, fullPacketDepth, openFan, padClearance, readHandShuffle, sampleHandShuffle, stationZ, wristGripPose } from './handShuffle';
import { firstReleaseMs, releaseIntervalMs } from './dealerGesture';
import { sampleDealerPerformance } from './dealerPerformance';

export interface TableDealerProps {
  dealStartedAt: number | null;
  reduced: boolean;
  shuffle?: boolean;
}
export const introShuffleStart = 1600;

export function TableDealer(props: TableDealerProps & { intro?: boolean }) {
  return <group position={[0,0,stationZ]} name="Dealer station">
    <DealerChair/>
    <ExecutiveDealer {...props}/>
  </group>;
}

function ExecutiveDealer({ dealStartedAt, reduced, intro=false }:TableDealerProps & {intro?:boolean}) {
  const gltf=useLoader(GLTFLoader,import.meta.env.BASE_URL+'assets/dealer/executive-dealer-shuffle.glb');
  const rig=useMemo(()=>{
    const model=clone(gltf.scene);
    // The seated bind pose uses the cushion as its datum. Normalizing its
    // post-bend bounding box would raise the hips whenever the legs are edited.
    model.scale.setScalar(1.18);
    model.position.set(.052,.962,-.045);
    const bones=new Map<string,Bone>();
    const rest=new Map<string,Quaternion>();
    const materials=new Set<MeshStandardMaterial>();
    const skeletons=new Set<Skeleton>();
    model.traverse(node=>{
      if(node instanceof Bone){bones.set(node.name,node);rest.set(node.name,node.quaternion.clone());}
      if(node instanceof SkinnedMesh)skeletons.add(node.skeleton);
      if(node instanceof Mesh){
        node.castShadow=true;node.receiveShadow=true;node.frustumCulled=false;
        const source=Array.isArray(node.material)?node.material:[node.material];
        const shaded=source.map(original=>{
          const material=original.clone() as MeshStandardMaterial;
          material.color.setRGB(material.color.r*.86,material.color.g*.84,material.color.b*.82);
          material.envMapIntensity=.42;
          materials.add(material);return material;
        });
        node.material=Array.isArray(node.material)?shaded:shaded[0];
      }
    });
    return {model,bones,rest,materials,skeletons};
  },[gltf]);
  useEffect(()=>()=>{rig.materials.forEach(m=>m.dispose());rig.skeletons.forEach(s=>s.dispose());},[rig]);
  useFrame(({scene})=>{
    if(!rig.model.parent)return;
    const seconds=intro?filmTime(scene):performance.now()/1000;
    const age=dealStartedAt===null?null:performance.now()-dealStartedAt;
    const shuffle=reduced?openFan:intro?sampleHandShuffle(Math.max(0,seconds-introShuffleStart/1000)):readHandShuffle(scene);
    const pose=sampleDealerPerformance(seconds,shuffle,age,reduced);
    rig.bones.forEach((bone,name)=>bone.quaternion.copy(rig.rest.get(name)!));
    const body=rig.bones.get('body')!,head=rig.bones.get('head')!;
    body.rotation.set(...pose.body);
    head.rotation.set(...pose.head);
    rig.model.updateWorldMatrix(true,true);
    const station=rig.model.parent;
    const stationInverse=station.matrixWorld.clone().invert();
    const stationRotation=station.getWorldQuaternion(new Quaternion());
    const firstHeld=age===null?0:Math.min(5,Math.max(0,1+Math.floor((age-firstReleaseMs)/releaseIntervalMs)));
    const drawing=Math.min(1,pose.draw.x/(.106/1.44));
    const stock=Array.from({length:5-firstHeld},(_,i)=>cardGripPose(shuffle,i+firstHeld));
    for(const side of ['L','R']){
      const right=side==='R', sign=right?1:-1;
      const upper=rig.bones.get('upper_'+side)!, fore=rig.bones.get('fore_'+side)!, hand=rig.bones.get('hand_'+side)!;
      const wrist=wristGripPose(shuffle,right,firstHeld,drawing);
      wrist.position.x+=sign*.048*pose.relaxed+(right?pose.draw.x:0);
      wrist.position.y-=.025*pose.relaxed;
      wrist.position.z-=.022*pose.relaxed;
      if(right){ wrist.position.y+=pose.draw.y; wrist.position.z+=pose.draw.z; }
      const elbowPole=new Vector3(sign*(.345+.018*shuffle.cut),1.257+.015*shuffle.lift,.09);
      reachArm(upper,fore,hand,station.localToWorld(wrist.position),station.localToWorld(elbowPole));
      // Pin the palm normal as well as its position. A direction-only solve
      // leaves wrist roll unconstrained when the elbow changes its bend plane.
      hand.quaternion.copy(fore.getWorldQuaternion(new Quaternion()).invert())
        .multiply(stationRotation).multiply(wrist.rotation);
      // Four pads stay planted as their packet travels. Allow a small
      // staggered arch at the middle knuckles, counter-rotating the distal
      // joints so their tips continue to meet the paper.
      const normal=new Vector3(0,0,1).applyQuaternion(wrist.rotation);
      for(const [i,digit] of ['index','middle','ring','pinky'].entries()){
        const base=rig.bones.get(digit+'_'+side)!, end=rig.bones.get(digit+'_bend_'+side)!;
        const settle=(right?shuffle.lift:shuffle.cut)*(.008+i*.003);
        base.rotation.y=sign*(settle+.13*pose.relaxed);
        end.rotation.y=-sign*(2.5*settle+.28*pose.relaxed);
        if(stock.length&&end.userData.contactPatch){
          end.updateWorldMatrix(true,false);
          const transform=new Matrix4().multiplyMatrices(stationInverse,end.matrixWorld);
          const pads=(end.userData.contactPatch as number[][]).map(x=>new Vector3().fromArray(x).applyMatrix4(transform));
          const pad=pads[0];
          const joint=station.worldToLocal(base.getWorldPosition(new Vector3()));
          const gap=padClearance(pads,normal,stock);
          if(Number.isFinite(gap)){
            const lever=pad.sub(joint).applyQuaternion(wrist.rotation.clone().invert());
            const correction=Math.atan2(gap-.00018,Math.abs(lever.x));
            // The moving hand lets go at each deal. Keep the support planted.
            base.rotation.y-=sign*Math.max(-.075,Math.min(.075,correction))*(right?1-drawing:1);
          }
        }
      }
      const thumb=rig.bones.get('thumb_'+side)!, tip=rig.bones.get('thumb_bend_'+side)!;
      // On thin packets the opposing thumb closes the gap on the far face.
      const pinch=(fullPacketDepth-wrist.thickness)/.078;
      thumb.rotation.y=sign*(pinch-.10*pose.relaxed);
      tip.rotation.y=-sign*pinch*.22;

    }
  },-2);
  return <group name="Animated dealer — Confident Executive Portrait by XRProfXR" dispose={null}>
    <primitive object={rig.model}/>
  </group>;
}
