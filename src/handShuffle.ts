import { Euler, Quaternion, Vector3, type Scene } from 'three';

export interface HandShuffle {
  square:number; cut:number; lift:number;
  cycle?:number; pass?:number; transfer?:number;
}
export const openFan:HandShuffle = {square:0,cut:0,lift:0};
const period = 3.85;
const afterFirst = [3,4,0,1,2];
const afterSecond = [3,4,1,2,0];
export const stationZ = -1.86;
export const tableDealerScale = 1.44;
export const tableDealerPosition:[number,number,number] = [-.24,-1.88,1.17];
export const stockWidthAtDealer = .142;
export const cardThickness = .00070;
const layerSpacing = .00086;
export const fullPacketDepth = 4*layerSpacing;
const deckCenter = new Vector3(0,1.489,.352);

function ease(t:number) {
  const u=Math.max(0,Math.min(1,t));
  return u*u*u*(u*(u*6-15)+10);
}

// In an overhand shuffle, the receiving fingers strip the front cards and the
// other hand brings the remainder back across their face. Change stack depth
// only while the two packets are physically clear of each other.
export function sampleHandShuffle(elapsed:number):HandShuffle {
  const seconds=Math.max(0,elapsed);
  const cycle=Math.floor(seconds/period), t=seconds-cycle*period;
  const pass=t<1.40?0:1;
  const u=pass===0?(t-.22)/1.15:(t-1.46)/1.04;
  return {
    cycle,pass,transfer:ease((u-.43)/.15),
    square:ease((t-.04)/.23)*(1-ease((t-2.64)/.49)),
    cut:ease(u/.43)*(1-ease((u-.59)/.39)),
    lift:ease(u/.35)*(1-ease((u-.60)/.40)),
  };
}

function layerAtStart(index:number, cycle:number) {
  // Compose the permutation at loop boundaries, including long-running tables.
  for(let i=0;i<cycle%5;i++) index=afterSecond[index];
  return index;
}

function packetFrame(state:HandShuffle, moving:boolean) {
  const cut=state.cut, lift=state.lift;
  // Strip along the common card plane first. Lifting or rolling the rear
  // packet while its edges overlap would sweep the paper through the fingers.
  const clear=ease((cut-.88)/.12)*lift;
  const rotation=new Quaternion().setFromEuler(new Euler(-.59-.30*state.square,-.14,.10,'YXZ'));
  const travel=new Vector3(moving?.139*cut:-.030*cut,
    moving?.074*cut+.011*Math.sin(Math.PI*cut)*lift:-.009*cut,
    moving?.022*clear:0);
  const position=travel.applyQuaternion(rotation).add(deckCenter);
  rotation.multiply(new Quaternion().setFromEuler(new Euler(
    (moving?.075:-.025)*clear,(moving?.085:-.025)*clear,(moving?-.092:.028)*clear,'YXZ')));
  return {position,rotation};
}

function cardLayer(state:HandShuffle,index:number) {
  const initial=layerAtStart(index,state.cycle??0), second=(state.pass??0)>0;
  const from=second?afterFirst[initial]:initial, to=second?afterSecond[initial]:afterFirst[initial];
  const layer=from+(to-from)*(state.transfer??0);
  const moving=second?initial===4:initial>=2;
  return {layer,moving};
}

export function cardGripPose(state:HandShuffle,index:number) {
  const {layer,moving}=cardLayer(state,index);
  const frame=packetFrame(state,moving);
  const bevel=(2-layer)*(1-state.square);
  const offset=new Vector3(-bevel*.0035,0,(2-layer)*layerSpacing).applyQuaternion(frame.rotation);
  frame.position.add(offset);
  frame.rotation.multiply(new Quaternion().setFromAxisAngle(new Vector3(0,0,1),bevel*.045));
  return {...frame,layer,moving};
}

export function wristGripPose(state:HandShuffle,right:boolean, firstHeld=0, drawing=0) {
  const frame=packetFrame(state,right);
  // Near and far surfaces are different for the whole deck, three cards, and
  // the final singleton. Keep finger pads on the near face as they separate.
  let front=-Infinity, back=Infinity, ownFront=-Infinity, ownBack=Infinity;
  for(let i=firstHeld;i<5;i++){
    const {layer,moving}=cardLayer(state,i);
    const depth=(2-layer)*layerSpacing;
    front=Math.max(front,depth); back=Math.min(back,depth);
    if(moving===right){ownFront=Math.max(ownFront,depth);ownBack=Math.min(ownBack,depth);}
  }
  if(!Number.isFinite(front)) front=back=0;
  if(!Number.isFinite(ownFront)){ownFront=front;ownBack=back;}
  const clear=ease((state.cut-.13)/.30);
  front+=(ownFront-front)*clear;
  back+=(ownBack-back)*clear;
  if(right&&drawing&&firstHeld<5){
    const single=(2-cardLayer(state,firstHeld).layer)*layerSpacing;
    front+=(single-front)*drawing; back+=(single-back)*drawing;
  }
  const wrist=new Vector3(right?.148:-.148,right?.036:-.039,front).applyQuaternion(frame.rotation);
  frame.position.add(wrist);
  frame.rotation.multiply(new Quaternion().setFromAxisAngle(new Vector3(0,0,1),right?-.11:.16));
  return {...frame,thickness:front-back};
}

// Measure along the finger's pressing direction. When packets overlap, the
// exposed face is the first one a fingertip can touch from the player's side.
export function padClearance(pads:Vector3[], normal:Vector3, cards:ReturnType<typeof cardGripPose>[]) {
  let clearance=Infinity;
  for(const card of cards){
    const inverse=card.rotation.clone().invert();
    const press=normal.clone().applyQuaternion(inverse);
    if(press.z<.5)continue;
    const local=new Vector3();
    for(const pad of pads){
      local.copy(pad).sub(card.position).applyQuaternion(inverse);
      const gap=(local.z-cardThickness/2)/press.z;
      const x=local.x-gap*press.x, y=local.y-gap*press.y;
      // Include the small strip between sampled vertices at the edge of a pad.
      if(Math.abs(x)<stockWidthAtDealer/2+.0015 && Math.abs(y)<stockWidthAtDealer*600/420/2+.0015)
        clearance=Math.min(clearance,gap);
    }
  }
  return clearance;
}

export function atPlayableTable(point:Vector3) {
  return point.clone().add(new Vector3(0,0,stationZ)).multiplyScalar(tableDealerScale)
    .add(new Vector3(...tableDealerPosition));
}

export function readHandShuffle(scene:Scene):HandShuffle {
  return scene.userData.pitchHandShuffle ?? openFan;
}

// Complete the stroke already in progress when play takes over. Its last card
// order becomes the next resting order, even when interrupted mid-transfer.
export function settlingTime(startSeconds:number, progress:number) {
  const cycle=Math.floor(startSeconds/period);
  const t=startSeconds-cycle*period;
  const stop=t<.22?t:t<1.38?1.38:t<1.46?t:t<2.56?2.56:t;
  return startSeconds+Math.max(0,stop-t)*ease(progress);
}

export function settleHandShuffle(startSeconds:number, progress:number) {
  const pose=sampleHandShuffle(settlingTime(startSeconds,progress));
  return {...pose,square:pose.square*(1-ease(progress))};
}
