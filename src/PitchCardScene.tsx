import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { CanvasTexture, Euler, ExtrudeGeometry, Group, Mesh, MeshBasicMaterial, PerspectiveCamera, Quaternion, Shape, ShapeGeometry, SRGBColorSpace, Vector3 } from 'three';
import { pitches } from './data';
import { backCanvas, faceCanvas, engraving } from './pitchCardPrint';
import type { Decision } from './game';
import { pitchArtUrl } from './PitchArt';
import { cardPull } from './dealerGesture';
import { cardThickness, stockWidthAtDealer, atPlayableTable, cardGripPose, openFan, readHandShuffle } from './handShuffle';
import { clampUnit, clockEnd, compactDeck, dealTiming, deckSeats, smoothUnit, stockHeight, stockWidth, surfaceY, type CardSeat, type DealClock } from './cardChoreography';

export interface PitchCardSlot { id: number; x: number; y: number; width: number; height: number }
export interface PitchTableProps {
  animateDeal?: boolean;
  ids: number[];
  revealed: number[];
  decisions: Decision[];
  flipping: number | null;
  highlighted?: number | null;
  onPick: (id: number) => void;
  canPick: (id: number) => boolean;
  onReady?: () => void;
  onDealComplete: () => void;
  unavailable?: () => void;
  onLayout: (slots: PitchCardSlot[]) => void;
  /** Optional card printer for decks that are not the classic fictional pitches. */
  printFace?: (id: number, index: number, status: '' | 'Invested' | 'Passed') => CanvasRenderingContext2D;
  /** Decision stamps for decks that don't use classic Decision records. */
  stamps?: Record<number, 'Invested' | 'Passed'>;
}

function printTexture(ctx: CanvasRenderingContext2D) {
  const texture = new CanvasTexture(ctx.canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

const ratio = 600 / 420;
const faceY = cardThickness/(2*stockWidthAtDealer);
const flipMS = 580;

function cardGeometry() {
  const shape = new Shape();
  const x=.5,y=ratio/2,r=.057;
  shape.moveTo(-x+r,-y);shape.lineTo(x-r,-y);shape.quadraticCurveTo(x,-y,x,-y+r);
  shape.lineTo(x,y-r);shape.quadraticCurveTo(x,y,x-r,y);shape.lineTo(-x+r,y);
  shape.quadraticCurveTo(-x,y,-x,y-r);shape.lineTo(-x,-y+r);shape.quadraticCurveTo(-x,-y,-x+r,-y);
  const edge = new ExtrudeGeometry(shape,{ depth:faceY*1.8,bevelEnabled:false,curveSegments:5 });
  edge.translate(0,0,-faceY*.9);
  const surface = new ShapeGeometry(shape,5);
  const uv=surface.attributes.uv, positions=surface.attributes.position;
  for(let i=0;i<positions.count;i++) uv.setXY(i,positions.getX(i)+.5,positions.getY(i)/ratio+.5);
  return { edge,surface };
}

function contactShadow() {
  const canvas=document.createElement('canvas');
  canvas.width=160;canvas.height=220;
  const pen=canvas.getContext('2d')!;
  pen.fillStyle=pen.shadowColor='#020612';
  pen.shadowBlur=11;
  pen.beginPath();pen.roundRect(21,26,118,168,6);pen.fill();
  const texture=new CanvasTexture(canvas);
  texture.colorSpace=SRGBColorSpace;
  return texture;
}

function PitchCard({ id, index, cards, clock, reduced, geometry, seat, shadowMap }: {
  id: number; index: number; cards?: PitchTableProps; clock: DealClock|null;
  reduced: boolean; geometry: ReturnType<typeof cardGeometry>; seat:CardSeat; shadowMap:CanvasTexture;
}) {
  const {invalidate,gl}=useThree();
  const anchor=useRef<Group>(null), pivot=useRef<Group>(null);
  const flipAt=useRef<number|null>(null);
  const settled=useRef(false);
  const pointer=useRef(false),emphasis=useRef(0);
  const shadow=useRef<Mesh>(null),shade=useRef<MeshBasicMaterial>(null);
  const hand=useMemo(()=>cardGripPose(openFan,index%5),[index]);
  const onFelt=useMemo(()=>new Quaternion().setFromEuler(new Euler(-Math.PI/2,seat.yaw,0,'YXZ')),[seat]);
  const flipping=cards?.flipping===id;
  const decision=cards?.decisions.find(row=>row.pitchId===id);
  const stamp=cards?.stamps?.[id];
  const up=!!cards && (cards.revealed.includes(id)||!!decision||!!stamp);
  const back=useMemo(()=>printTexture(backCanvas(index%5)),[index]);
  const printFace=cards?.printFace;
  const pitch=printFace ? undefined : pitches[id];
  const status=stamp ?? (decision ? (decision.stake ? 'Invested' : 'Passed') : '');
  const face=useMemo(()=>printFace ? (id>=0 ? printTexture(printFace(id,index,status)) : null) : pitch ? printTexture(faceCanvas(pitch,index,status)) : null,[printFace,pitch,id,index,status]);
  useEffect(()=>{
    if((!up&&!flipping)||!face||!pitch)return;
    let alive=true;
    engraving(pitchArtUrl(pitch)).then(img=>{
      if(!alive)return;
      face.image=faceCanvas(pitch,index,status,img).canvas;face.needsUpdate=true;invalidate();
    }).catch(()=>{ /* Keep the printed sector seal when the optional image fails. */ });
    return ()=>{alive=false;};
  },[up,flipping,pitch,index,status,face,invalidate]);
  useEffect(()=>()=>back.dispose(),[back]);
  useEffect(()=>()=>face?.dispose(),[face]);
  useLayoutEffect(()=>{flipAt.current=flipping?performance.now():null;invalidate();},[flipping,invalidate]);

  useFrame(({scene},dt)=>{
    if(!anchor.current||!pivot.current)return;
    const now=performance.now();
    const elapsed=clock ? now-clock.start : 0;
    const release=dealTiming.present+index*dealTiming.interval;
    const t=!clock ? 0 : reduced||clock.instant ? 1 : clampUnit((elapsed-release)/dealTiming.flight);
    const slide=smoothUnit(t);
    const turn=flipping && !reduced && flipAt.current!==null ? clampUnit((now-flipAt.current)/flipMS) : up||flipping?1:0;
    const angle=smoothUnit(turn)*Math.PI;
    settled.current=!!clock && (clock.instant || reduced || elapsed>=clockEnd(clock));
    const lift=settled.current && !flipping && cards?.canPick(id) && (cards.highlighted===id || pointer.current) ? 1:0;
    emphasis.current=reduced ? lift:emphasis.current+(lift-emphasis.current)*(1-Math.exp(-18*Math.min(dt,.12)));
    const hover=emphasis.current;
    const arc=Math.sin(Math.PI*t);
    const pull=cardPull(elapsed,index);
    const heldWeight=1-slide;
    const shuffle=readHandShuffle(scene);
    const grip=cardGripPose(shuffle,index%5);
    const inHand=atPlayableTable(grip.position);
    anchor.current.position.set(
      inHand.x + (seat.x-inHand.x)*slide + (index-2)*.019*arc + pull.x*heldWeight,
      inHand.y + (surfaceY-inHand.y)*slide + .094*arc + Math.sin(angle)*stockWidth*.54 + pull.y*heldWeight + .025*hover,
      inHand.z + (seat.z-inHand.z)*slide + pull.z*heldWeight,
    );
    anchor.current.quaternion.copy(grip.rotation).slerp(onFelt,slide);
    pivot.current.rotation.y=angle;
    pivot.current.rotation.x=-.065*hover*Math.cos(angle);
    if(shadow.current&&shade.current){
      shadow.current.visible=!!clock && t>.54;
      shadow.current.position.set(anchor.current.position.x+.004+.012*hover,.042,anchor.current.position.z+.005+.012*hover);
      shadow.current.rotation.set(-Math.PI/2,seat.yaw,0,'YXZ');
      shadow.current.scale.x=Math.max(.28,Math.abs(Math.cos(angle)));
      shade.current.opacity=smoothUnit(clampUnit((t-.54)/.46))*(.78-.21*hover);
    }
    if((clock&&!settled.current)||(flipping&&turn<1)||Math.abs(lift-hover)>.002)invalidate();
  },-1);
  return <group name={'Card stock '+(index+1)}>
    <mesh ref={shadow} name={'Card shadow '+(index+1)} visible={false}>
      <planeGeometry args={[stockWidth*1.37,stockHeight*1.34]}/>
      <meshBasicMaterial ref={shade} map={shadowMap} transparent opacity={0} depthWrite={false} toneMapped={false}/>
    </mesh>
    <group ref={anchor} name={'Pitch card '+id} position={atPlayableTable(hand.position)} quaternion={hand.rotation}
      onClick={event=>{
        if(!cards||!settled.current||event.delta>6||!cards.canPick(id))return;
        event.stopPropagation();cards.onPick(id);
      }}
      onPointerOver={()=>{if(settled.current&&cards?.canPick(id)){gl.domElement.style.cursor='pointer';pointer.current=true;invalidate();}}}
      onPointerOut={()=>{gl.domElement.style.removeProperty('cursor');pointer.current=false;invalidate();}}>
      <group ref={pivot} name={'Pitch card pivot '+id} scale={stockWidth}>
        <mesh geometry={geometry.edge}><meshStandardMaterial color="#ddcda4" roughness={.75}/></mesh>
        <mesh geometry={geometry.surface} position={[0,0,faceY]} name={'Pitch card back '+id}>
          <meshBasicMaterial map={back} toneMapped={false}/>
        </mesh>
        <mesh geometry={geometry.surface} position={[0,0,-faceY]} rotation={[0,Math.PI,0]} name={'Pitch card face '+id}>
          <meshBasicMaterial map={face ?? back} toneMapped={false}/>
        </mesh>
      </group>
    </group>
  </group>;
}

function layoutSlots(camera: PerspectiveCamera, width:number, height:number, ids:number[]):PitchCardSlot[] {
  const point=new Vector3();
  return deckSeats(compactDeck(width,height),ids.length).map((seat,i)=>{
    let minX=Infinity,maxX=-Infinity,minY=Infinity,maxY=-Infinity;
    const c=Math.cos(seat.yaw),s=Math.sin(seat.yaw);
    for(const dx of [-stockWidth/2,stockWidth/2]){
      for(const dz of [-stockHeight/2,stockHeight/2]){
        point.set(seat.x+c*dx+s*dz,surfaceY+stockWidth*faceY,seat.z-s*dx+c*dz).project(camera);
        const x=(point.x+1)/2,y=(1-point.y)/2;
        minX=Math.min(minX,x);maxX=Math.max(maxX,x);minY=Math.min(minY,y);maxY=Math.max(maxY,y);
      }
    }
    return {id:ids[i],x:(minX+maxX)/2,y:(minY+maxY)/2,width:Math.max(maxX-minX,44/width),height:Math.max(maxY-minY,44/height)};
  });
}

export function PitchCardLayer({cards,clock,reduced}:{cards?:PitchTableProps;clock:DealClock|null;reduced:boolean}) {
  const geometry=useMemo(cardGeometry,[]);
  const shadowMap=useMemo(contactShadow,[]);
  const compact=useThree(state=>compactDeck(state.size.width,state.size.height));
  const reported=useRef<{clock:DealClock|null;width:number;height:number}>({clock:null,width:0,height:0});
  const invalidate=useThree(state=>state.invalidate);
  useLayoutEffect(()=>{invalidate();},[cards,clock,invalidate]);
  useEffect(()=>()=>{geometry.surface.dispose();geometry.edge.dispose();},[geometry]);
  useEffect(()=>()=>shadowMap.dispose(),[shadowMap]);
  useFrame(({camera,size})=>{
    if(!cards||!clock||!(camera instanceof PerspectiveCamera)||size.width<1||size.height<1)return;
    if(!reduced&&!clock.instant&&performance.now()-clock.start<clockEnd(clock))return;
    if(reported.current.clock===clock && reported.current.width===size.width && reported.current.height===size.height)return;
    const first=reported.current.clock!==clock;
    reported.current={clock,width:size.width,height:size.height};
    cards.onLayout(layoutSlots(camera,size.width,size.height,cards.ids));
    if(first){cards.onReady?.();cards.onDealComplete();}
  });
  return <group name="Pitch deck">
    {deckSeats(compact,cards?.ids.length ?? 5).map((seat,index)=><PitchCard key={index} id={cards?.ids[index] ?? -(index+1)} index={index}
      cards={cards} clock={clock} reduced={reduced} geometry={geometry} seat={seat} shadowMap={shadowMap}/>)}
  </group>;
}
