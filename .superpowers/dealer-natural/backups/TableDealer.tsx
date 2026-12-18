import { Suspense, useEffect, useMemo } from 'react';
import { useFrame, useLoader } from '@react-three/fiber';
import { Bone, Box3, Mesh, MeshStandardMaterial, Quaternion, Skeleton, SkinnedMesh, Vector3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { DealerPlaceholder } from './DealerPlaceholder';
import { aimBone, reachArm } from './dealerRig';
import { filmTime } from './filmTime';
import { readHandShuffle, sampleHandShuffle } from './handShuffle';
import { cardPull, eased, firstReleaseMs, releaseIntervalMs } from './dealerGesture';

export interface TableDealerProps {
  dealStartedAt: number | null;
  reduced: boolean;
  shuffle?: boolean;
}
export const introShuffleStart = 1600;

export function TableDealer(props: TableDealerProps & { intro?: boolean }) {
  return <Suspense fallback={<DealerPlaceholder {...props}/>}>
    <ExecutiveDealer {...props}/>
  </Suspense>;
}

function ExecutiveDealer({ dealStartedAt, reduced, intro=false }:TableDealerProps & {intro?:boolean}) {
  const gltf=useLoader(GLTFLoader,import.meta.env.BASE_URL+'assets/dealer/executive-dealer-shuffle.glb');
  const rig=useMemo(()=>{
    const model=clone(gltf.scene);
    const bounds=new Box3().setFromObject(model),center=bounds.getCenter(new Vector3());
    const scale=2.37/(bounds.max.y-bounds.min.y);
    model.scale.multiplyScalar(scale);
    model.position.set(-center.x*scale,-bounds.min.y*scale,-center.z*scale);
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
          material.color.multiplyScalar(.78);
          material.roughness=Math.max(material.roughness,.74);
          material.metalness=Math.min(material.metalness,.08);
          material.envMapIntensity=.55;
          material.normalScale.multiplyScalar(.45);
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
    const shuffle=reduced?{square:0,cut:0,lift:0}:intro?sampleHandShuffle(Math.max(0,seconds-introShuffleStart/1000)):readHandShuffle(scene);
    rig.bones.forEach((bone,name)=>bone.quaternion.copy(rig.rest.get(name)!));
    const body=rig.bones.get('body')!,head=rig.bones.get('head')!;
    body.rotation.x=.018+(reduced?0:Math.sin(seconds*1.55)*.003);
    head.rotation.x=.035+(reduced?0:Math.sin(seconds*.72)*.014);
    rig.model.updateWorldMatrix(true,true);
    const final=firstReleaseMs+4*releaseIntervalMs;
    const relaxed=age===null?0:reduced?1:eased((age-final-120)/650);
    let pull={x:0,y:0,z:0};
    if(age!==null&&!reduced){
      for(let i=0;i<5;i++){
        const t=age-firstReleaseMs-i*releaseIntervalMs;
        if(t>=-130&&t<170){const p=cardPull(age,i),returning=1-eased(t/170);pull={x:p.x*returning/1.44,y:p.y*returning/1.44,z:p.z*returning/1.44};}
      }
    }
    // All targets are in the same dealer space as the cards. The body stays
    // behind the rail while the wrists meet the packet in front of her.
    const world=(x:number,y:number,z:number)=>rig.model.parent!.localToWorld(new Vector3(x,y,z));
    const cut=.130*shuffle.cut/1.44,lift=.045*shuffle.lift/1.44,forward=.040*shuffle.lift/1.44;
    for(const side of ['L','R']){
      const right=side==='R';
      const upper=rig.bones.get('upper_'+side)!,fore=rig.bones.get('fore_'+side)!,hand=rig.bones.get('hand_'+side)!;
      const fingers=rig.bones.get('fingers_'+side)!,tip=rig.bones.get('tip_'+side)!;
      const dx=right?cut+pull.x:.008*shuffle.square,dy=right?lift+pull.y:.004*shuffle.square,dz=right?forward+pull.z:0;
      const x=(right?.12:-.07)+(right?.07:-.06)*relaxed+dx;
      const y=(right?1.46:1.43)-.035*relaxed+dy;
      const z=.335+dz-.025*relaxed;
      reachArm(upper,fore,hand,world(x,y,z),world(right?.48:-.48,1.39,.02));
      aimBone(hand,fingers,world(x+(right?-.065:.060),y+(right?-.008:.025),z+.015));
      // Curl the knuckles around the lower edge rather than leaving flat hands.
      aimBone(fingers,tip,world(x+(right?-.095:.09),y+.004,z+.036+.007*shuffle.square));
    }
  },-2);
  return <group name="Animated dealer — Confident Executive Portrait by XRProfXR" position={[0,0,-1.86]} dispose={null}>
    <primitive object={rig.model}/>
  </group>;
}
