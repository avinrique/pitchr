import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import {
  BufferAttribute, BufferGeometry, DoubleSide, Group, Mesh,
  MeshStandardMaterial, SRGBColorSpace, Texture,
} from 'three';
import { clampUnit, smoothUnit, type DealClock } from './cardChoreography';

const width = 2.67, depth = 1.29, centerX = .82, centerZ = .108;
const top = .040, rear = -depth / 2;
const slices = 12, strips = 94;
// The two plates carry the same woven grain and brass tooling, arranged for
// the two physical seat plans. Warm the compressed print during a spin.
const artwork = new Map<boolean,Promise<HTMLImageElement>>();
export function loadMatPrint(compact:boolean):Promise<HTMLImageElement>{
  const cached=artwork.get(compact);
  if(cached)return cached;
  const pending=new Promise<HTMLImageElement>((resolve,reject)=>{
    const image=new Image();
    image.decoding='async';
    image.onload=()=>resolve(image);
    image.onerror=()=>{artwork.delete(compact);reject(new Error('Dealing mat print unavailable'));};
    image.src=import.meta.env.BASE_URL+'assets/casino/dealing-mat-'+(compact?'compact':'wide')+'.webp';
  });
  artwork.set(compact,pending);
  return pending;
}
function rollGeometry(){
  const n=(slices+1)*(strips+1);
  const points=new Float32Array(n*3), normals=new Float32Array(n*3), uv=new Float32Array(n*2);
  const indices:number[]=[];
  const radius=.073;
  for(let row=0;row<=strips;row++){
    const v=row/strips;
    const dz=Math.max(0,radius-Math.min(v,1-v)*depth);
    const half=width/2-radius+Math.sqrt(Math.max(0,radius*radius-dz*dz));
    for(let col=0;col<=slices;col++){
      const i=row*(slices+1)+col;
      points[3*i]=half*(2*col/slices-1);
      normals[3*i+1]=1;
      uv[i*2]=points[3*i]/width+.5;
      uv[i*2+1]=1-v;
      if(row<strips && col<slices){
        const next=i+slices+1;
        indices.push(i,next,i+1,i+1,next,next+1);
      }
    }
  }
  const g=new BufferGeometry();
  g.setAttribute('position',new BufferAttribute(points,3));
  g.setAttribute('normal',new BufferAttribute(normals,3));
  g.setAttribute('uv',new BufferAttribute(uv,2));g.setIndex(indices);
  return g;
}
function unroll(g:BufferGeometry,t:number){
  const points=g.attributes.position,normals=g.attributes.normal;
  const flat=t*depth;
  // Undeployed cloth wraps around a shrinking core. The same UVs pass
  // continuously from its curled nose to the flat underside of the cards.
  const r=.028+.026*Math.sqrt(1-t);
  for(let row=0;row<=strips;row++){
    const s=depth*row/strips, excess=Math.max(0,s-flat);
    const a=excess/r, thickness=excess*.0045;
    const height=top+(r+thickness)*(1-Math.cos(a));
    const z=rear+Math.min(s,flat)+(r+thickness)*Math.sin(a);
    for(let col=0;col<=slices;col++){
      const i=row*(slices+1)+col;
      points.setY(i,height);points.setZ(i,z);
      normals.setY(i,Math.cos(a));normals.setZ(i,-Math.sin(a));
    }
  }
  points.needsUpdate=true;normals.needsUpdate=true;
}
export function DealingMat({clock,reduced,compact}:{clock:DealClock|null;reduced:boolean;compact:boolean}){
  const group=useRef<Group>(null),under=useRef<Mesh>(null);
  const last=useRef(-1);
  const geometry=useMemo(rollGeometry,[]);
  const velvet=useRef<MeshStandardMaterial>(null);
  const invalidate=useThree(s=>s.invalidate);
  useEffect(()=>{
    let mounted=true, map:Texture|null=null;
    const material=velvet.current;
    loadMatPrint(compact).then(image=>{
      if(!mounted||!material)return;
      map=new Texture(image);
      map.colorSpace=SRGBColorSpace;map.anisotropy=4;map.needsUpdate=true;
      material.map=map;material.color.set('#ffffff');material.needsUpdate=true;
      invalidate();
    }).catch(()=>{ /* The unprinted green felt still supports all card choices. */ });
    return ()=>{
      mounted=false;
      if(material){material.map=null;material.color.set('#1e553f');material.needsUpdate=true;}
      map?.dispose();
    };
  },[compact,invalidate]);
  const lining=useMemo(()=>new MeshStandardMaterial({color:'#111c30',roughness:.96,side:DoubleSide}),[]);
  useEffect(()=>()=>{geometry.dispose();lining.dispose();},[geometry,lining]);
  useFrame(({invalidate})=>{
    if(!group.current)return;
    group.current.visible=!!clock;
    if(!clock){last.current=-1;return;}
    const t=reduced||clock.instant?1:smoothUnit(clampUnit((performance.now()-clock.start-60)/615));
    if(last.current!==t){unroll(geometry,t);last.current=t;}
    // Keep the dark binding just beneath the velvet face.
    if(under.current)under.current.position.y=-.004;
    if(t<1)invalidate();
  },-2);
  return <group ref={group} name="Pitch dealing mat" visible={false} position={[centerX,0,centerZ]}>
    <mesh ref={under} name="Mat binding" geometry={geometry} material={lining} frustumCulled={false}/>
    <mesh name="Woven selection cloth" geometry={geometry} frustumCulled={false}>
      <meshStandardMaterial ref={velvet} color="#1e553f" roughness={.98} metalness={.015} side={DoubleSide}/>
    </mesh>
  </group>;
}
