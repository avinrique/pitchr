import { useEffect, useLayoutEffect, useMemo, useRef, type ReactNode } from 'react';
import { useFrame, useLoader, useThree, type ThreeEvent } from '@react-three/fiber';
import {
  CanvasTexture, EquirectangularReflectionMapping, ExtrudeGeometry, Group, LatheGeometry, PerspectiveCamera, Quaternion,
  RepeatWrapping, Shape, SRGBColorSpace, TextureLoader, Vector2, Vector3,
} from 'three';
import { HDRLoader } from 'three/examples/jsm/loaders/HDRLoader.js';
import { CinematicWheel } from './CinematicWheel';
import { Dealer } from './Dealer';
import { DealingMat, loadMatPrint } from './DealingMat';
import { boardColumns, boardRows, cellForNumber, numberAtCell, paintBettingLayout } from './bettingLayout';
import type { PlaySpin } from './wheelSpin';
import { PitchCardLayer, type PitchTableProps } from './PitchCardScene';
import { openFan, sampleHandShuffle, settleHandShuffle, settlingTime, tableDealerPosition, tableDealerScale } from './handShuffle';
import { clampUnit, compactDeck, dealEnd, dealTiming, smoothUnit, type DealClock } from './cardChoreography';

const flat = -Math.PI / 2;
const board = { x: .82, z: .12, w: 2.54, h: 1.10 };
const wheel = { x: -1.30, z: .02, scale: 1.14 };
const media = (file: string) => import.meta.env.BASE_URL + 'assets/casino/' + file;

function roundedSlab(width: number, depth: number, radius: number, thickness: number) {
  const shape = new Shape();
  const x = width / 2;
  const z = depth / 2;
  shape.moveTo(-x + radius, -z);
  shape.lineTo(x - radius, -z);
  shape.quadraticCurveTo(x, -z, x, -z + radius);
  shape.lineTo(x, z - radius);
  shape.quadraticCurveTo(x, z, x - radius, z);
  shape.lineTo(-x + radius, z);
  shape.quadraticCurveTo(-x, z, -x, z - radius);
  shape.lineTo(-x, -z + radius);
  shape.quadraticCurveTo(-x, -z, -x + radius, -z);
  return new ExtrudeGeometry(shape, {
    depth: thickness, bevelEnabled: true, bevelSegments: 3, bevelSize: .017,
    bevelThickness: .014, curveSegments: 10, steps: 1,
  });
}

function fabricAndShadow() {
  const cloth = document.createElement('canvas');
  cloth.width = cloth.height = 192;
  const ctx = cloth.getContext('2d')!;
  ctx.fillStyle = '#1d5543';
  ctx.fillRect(0,0,192,192);
  let seed = 7531;
  const sample = () => ((seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296);
  for (let fiber = 0; fiber < 7400; fiber++) {
    const x = sample() * 192, y = sample() * 192;
    ctx.fillStyle = fiber % 2 ? 'rgba(130,162,129,.12)' : 'rgba(8,16,33,.25)';
    ctx.fillRect(x,y,2.4,.65);
  }
  const nap = new CanvasTexture(cloth);
  nap.wrapS = nap.wrapT = RepeatWrapping;
  nap.repeat.set(1.65,1.65);
  nap.colorSpace = SRGBColorSpace;
  nap.anisotropy = 4;

  const shade = document.createElement('canvas');
  shade.width = shade.height = 128;
  const paint = shade.getContext('2d')!;
  const radial = paint.createRadialGradient(64,64,5,64,64,64);
  radial.addColorStop(0,'rgba(0,0,0,.72)');
  radial.addColorStop(.60,'rgba(0,0,0,.45)');
  radial.addColorStop(1,'rgba(0,0,0,0)');
  paint.fillStyle = radial;
  paint.fillRect(0,0,128,128);
  return { nap, shadow: new CanvasTexture(shade) };
}

function FeltTable() {
  const grain = useLoader(TextureLoader, media('walnut.webp'));
  const wood = useMemo(() => {
    const map = grain.clone();
    map.colorSpace = SRGBColorSpace;
    map.wrapS = map.wrapT = RepeatWrapping;
    map.repeat.set(.85, .72);
    map.needsUpdate = true;
    return map;
  }, [grain]);
  const { nap, shadow } = useMemo(fabricAndShadow, []);
  const pieces = useMemo(() => ({
    pedestal: new LatheGeometry([
      [.40,0],[.40,.04],[.37,.075],[.30,.09],[.25,.13],[.20,.17],[.18,.23],
      [.19,.49],[.23,.54],[.29,.58],[.33,.60],[.33,.67],
    ].map(([radius,height]) => new Vector2(radius,height)), 40),
    apron: roundedSlab(4.44, 1.98, .54, .29),
    cabinet: roundedSlab(4.88, 2.18, .61, .25),
    brass: roundedSlab(4.91, 2.21, .61, .022),
    rail: roundedSlab(4.89, 2.19, .6, .07),
    binding: roundedSlab(4.68, 1.99, .50, .018),
    felt: roundedSlab(4.64, 1.95, .49, .018),
  }), []);
  useEffect(() => () => { Object.values(pieces).forEach(g => g.dispose()); wood.dispose(); nap.dispose(); shadow.dispose(); }, [pieces, wood, nap, shadow]);
  return <group name="Walnut roulette table">
    <mesh position={[0,-.53,0]} rotation={[flat,0,0]} geometry={pieces.apron}>
      <meshStandardMaterial map={wood} color="#95674e" roughness={.4}/>
    </mesh>
    <mesh position={[0,-.29,0]} rotation={[flat,0,0]} geometry={pieces.cabinet}>
      <meshStandardMaterial map={wood} color="#bb8c65" roughness={.34} metalness={.12}/>
    </mesh>
    <mesh position={[0,-.145,0]} rotation={[flat,0,0]} geometry={pieces.brass}>
      <meshStandardMaterial color="#ac8d4c" metalness={.80} roughness={.24}/>
    </mesh>
    <mesh position={[0,-.104,0]} rotation={[flat,0,0]} geometry={pieces.rail}>
      <meshPhysicalMaterial color="#202532" roughness={.46} clearcoat={.17}/>
    </mesh>
    <mesh position={[0,-.037,0]} rotation={[flat,0,0]} geometry={pieces.binding}>
      <meshStandardMaterial color="#b28d50" metalness={.69} roughness={.29}/>
    </mesh>
    <mesh receiveShadow position={[0,-.021,0]} rotation={[flat,0,0]} geometry={pieces.felt}>
      <meshStandardMaterial map={nap} roughness={1}/>
    </mesh>
    {[-1.30,1.30].map(x => <group key={x} position={[x,-1.07,.36]}>
      <mesh geometry={pieces.pedestal}><meshStandardMaterial map={wood} color="#ab805e" roughness={.36}/></mesh>
      {[.064,.55].map((y,index) => <mesh key={y} position={[0,y,0]}><cylinderGeometry args={[index ? .258 : .379,index ? .253 : .382,.012,40]}/>
        <meshStandardMaterial color="#b99759" metalness={.7} roughness={.32}/></mesh>)}
    </group>)}
    <mesh position={[0,-1.075,.30]} rotation={[flat,0,0]}>
      <planeGeometry args={[5.68,2.98]}/><meshBasicMaterial map={shadow} transparent depthWrite={false}/>
    </mesh>
  </group>;
}

function Chip({ selected, reduced, clock }: { selected:number; reduced:boolean; clock:DealClock|null }) {
  const chip = useRef<Group>(null);
  const start = useRef(0);
  const { invalidate } = useThree();
  const { col, row } = cellForNumber(selected);
  const x = (col + .5) * board.w / boardColumns - board.w / 2;
  const z = ((selected === 0 ? 1 : row) + .5) * board.h / boardRows - board.h / 2;
  useLayoutEffect(() => {
    start.current = performance.now();
    if (chip.current) chip.current.position.set(x,.062,z);
    invalidate();
  }, [x,z,invalidate]);
  useFrame(() => {
    if (!chip.current) return;
    const remaining = reduced ? 0 : Math.max(0, 1 - (performance.now() - start.current) / 235);
    // Collect the prediction chip in the rack before the deal reaches the cloth.
    const sweep=clock ? (reduced||clock.instant ? 1:clampUnit((performance.now()-clock.start)/340)) : 0;
    const u=smoothUnit(sweep);
    chip.current.position.set(
      x + (.72-board.x-x)*u,
      .062 + remaining*remaining*.33 + .087*u + .14*Math.sin(Math.PI*u),
      z + (-.70-board.z-z)*u,
    );
    if (remaining > 0) invalidate();
  });
  return <group name="Selected number chip" ref={chip} position={[x,.062,z]}>
    <mesh><cylinderGeometry args={[.083,.085,.038,32]}/><meshStandardMaterial color="#e2c074" roughness={.36} metalness={.45}/></mesh>
    <mesh position={[0,.021,0]} rotation={[flat,0,0]}><ringGeometry args={[.046,.061,32]}/><meshBasicMaterial color="#192a56"/></mesh>
  </group>;
}

function NumberCloth({ selected, onSelect, locked, reduced, clock }: {
  selected: number | null; onSelect: (number: number) => void; locked: boolean; reduced: boolean; clock:DealClock|null;
}) {
  const map = useMemo(() => {
    const result = new CanvasTexture(paintBettingLayout());
    result.colorSpace = SRGBColorSpace;
    result.anisotropy = 4;
    return result;
  }, []);
  useEffect(() => () => map.dispose(), [map]);
  const canvas = useThree(state => state.gl.domElement);
  useEffect(() => () => { canvas.style.removeProperty('cursor'); }, [canvas]);
  function place(event: ThreeEvent<MouseEvent>) {
    if (locked || !event.uv || event.delta > 6) return;
    event.stopPropagation();
    const col = Math.min(boardColumns - 1, Math.floor(event.uv.x * boardColumns));
    const row = Math.min(boardRows - 1, Math.floor((1 - event.uv.y) * boardRows));
    const number = numberAtCell(col, row);
    if (number !== null) onSelect(number);
  }
  return <group position={[board.x,0,board.z]}>
    <mesh name="Number cloth" position={[0,.015,0]} rotation={[flat,0,0]}
      onClick={place} onPointerOver={() => { if (!locked) canvas.style.cursor = 'pointer'; }}
      onPointerOut={() => { canvas.style.removeProperty('cursor'); }}>
      <planeGeometry args={[board.w,board.h]}/><meshBasicMaterial map={map} toneMapped={false}/>
    </mesh>
    {selected !== null && <Chip selected={selected} reduced={reduced} clock={clock}/>}
  </group>;
}

function ChipTray() {
  return <group position={[.72,.015,-.70]}>
    <mesh position={[0,.015,0]}><boxGeometry args={[.92,.035,.22]}/><meshStandardMaterial color="#1b1720" roughness={.6}/></mesh>
    {[.095,-.095].map(z => <mesh key={z} position={[0,.035,z]}><boxGeometry args={[.94,.025,.015]}/><meshStandardMaterial color="#a68c5b" roughness={.36} metalness={.66}/></mesh>)}
    {['#d5c3a2','#263d86','#202537','#af8b50','#263d86','#d5c3a2'].map((color, index) =>
      <group key={index} position={[(index-2.5)*.146,.032,0]}>
        {[0,1,2].map(level=><mesh key={level} position={[0,level*.023,0]}>
          <cylinderGeometry args={[.060,.060,.020,20]}/><meshStandardMaterial color={color} roughness={.56}/>
        </mesh>)}
      </group>)}
  </group>;
}

const framePoints = [
  new Vector3(-2.47,-.31,.75), new Vector3(2.47,-.31,.75),
  new Vector3(-1.65,-1.075,.765), new Vector3(1.65,-1.075,.765),
  new Vector3(-.15,1.60,-1.08), new Vector3(-2.44,0,-.67), new Vector3(2.44,0,-.67),
];
const widePosition = new Vector3(0, 3.75, 5.40);
const wideTarget = new Vector3(0, .34, 0);
const wheelPosition = new Vector3(wheel.x + .09, 2.65, wheel.z + 2.12);
const wheelTarget = new Vector3(wheel.x, .18, wheel.z + .07);

// The top and bottom of the outer rim determine the spin shot's safe frame.
const rimPoints = Array.from({ length: 32 }, (_, i) => {
  const angle = i * Math.PI / 16;
  const x = wheel.x + .76 * wheel.scale * Math.cos(angle);
  const z = wheel.z + .76 * wheel.scale * Math.sin(angle);
  return [new Vector3(x, .009, z), new Vector3(x, .009 + .29 * wheel.scale, z)];
}).flat();

function shotBounds(position: Vector3, target: Vector3, points: Vector3[]) {
  const reference = new PerspectiveCamera();
  reference.position.copy(position);
  reference.lookAt(target);
  reference.updateMatrixWorld();
  const bounds = new Vector2();
  for (const point of points) {
    const p = point.clone().applyMatrix4(reference.matrixWorldInverse);
    bounds.x = Math.max(bounds.x, Math.abs(p.x / p.z));
    bounds.y = Math.max(bounds.y, Math.abs(p.y / p.z));
  }
  return bounds;
}

const wideBounds = shotBounds(widePosition, wideTarget, framePoints);
const wheelBounds = shotBounds(wheelPosition, wheelTarget, rimPoints);

interface CameraShot { position: Vector3; rotation: Quaternion; bounds: Vector2 }
function shot(position: Vector3, target: Vector3, frame: Vector3[]):CameraShot {
  const view = new PerspectiveCamera();
  view.position.copy(position);
  view.lookAt(target);
  return {position,rotation:view.quaternion.clone(),bounds:shotBounds(position,target,frame)};
}
const dealerMedium = shot(new Vector3(-.42,2.47,4.18),new Vector3(-.55,.57,-.1),[
  new Vector3(-2.18,.15,.77),new Vector3(.72,.04,.62),new Vector3(-.22,1.56,-1.10),
]);
const handShot = shot(new Vector3(-.18,1.63,1.75),new Vector3(-.225,.815,-1.07),[
  new Vector3(-.57,.10,-1.055),new Vector3(.16,.71,-1.02),new Vector3(-.23,1.58,-1.08),
]);
// A steeper final lens makes the stock readable at its actual size on the felt.
const closeDeck = shot(new Vector3(.82,2.50,1.22),new Vector3(.82,.043,.076),[
  new Vector3(.366,.045,-.32),new Vector3(1.274,.045,.47),
  new Vector3(.82,.045,-.345),new Vector3(.82,.045,.497),
]);
const wideDeck = shot(new Vector3(.82,2.63,1.27),new Vector3(.82,.043,.13),[
  new Vector3(.035,.045,-.18),new Vector3(1.605,.045,.40),
  new Vector3(.82,.045,-.21),new Vector3(.82,.045,.45),
]);
type StartShot = {position:Vector3;rotation:Quaternion;fov:number};
function readShot(camera:PerspectiveCamera):StartShot {
  return {position:camera.position.clone(),rotation:camera.quaternion.clone(),fov:camera.fov};
}
function lens(s:CameraShot,aspect:number) {
  return 2*Math.atan(1.045*Math.max(s.bounds.x/aspect,s.bounds.y))*180/Math.PI;
}
function moveCamera(camera:PerspectiveCamera, from:StartShot, to:CameraShot, aspect:number, t:number, arc:number) {
  camera.position.lerpVectors(from.position,to.position,t);
  camera.position.y += Math.sin(t*Math.PI)*arc;
  camera.quaternion.slerpQuaternions(from.rotation,to.rotation,t);
  camera.fov=from.fov+(lens(to,aspect)-from.fov)*t;
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld(true);
}

function TableCamera({ spin, reduced, briefing, clock }: {
  spin: PlaySpin|null; reduced:boolean; briefing:boolean; clock:DealClock|null;
}) {
  const target=useMemo(()=>new Vector3(),[]);
  const fromWheel=useRef<StartShot|null>(null);
  const briefStart=useRef<{from:StartShot;time:number}|null>(null);
  const activeClock=useRef<DealClock|null>(null);
  useFrame(({camera,size,invalidate})=>{
    if(!(camera instanceof PerspectiveCamera)||size.width<1||size.height<1)return;
    const now=performance.now();
    const aspect=size.width/size.height;
    if(clock){
      if(activeClock.current!==clock){
        activeClock.current=clock;
        fromWheel.current=readShot(camera);
      }
      const elapsed=reduced||clock.instant?dealEnd:now-clock.start;
      const endShot=compactDeck(size.width,size.height)?closeDeck:wideDeck;
      if(elapsed<395){
        // Let the rolled velvet visibly travel across the numbered layout
        // before the camera follows the dealer's first release.
        moveCamera(camera,fromWheel.current!,dealerMedium,aspect,smoothUnit(clampUnit(elapsed/360)),.025);
      }else if(elapsed<=dealTiming.present){
        const medium={position:dealerMedium.position,rotation:dealerMedium.rotation,fov:lens(dealerMedium,aspect)};
        moveCamera(camera,medium,handShot,aspect,smoothUnit(clampUnit((elapsed-395)/500)),.08);
      }else{
        const fromHand={position:handShot.position,rotation:handShot.rotation,fov:lens(handShot,aspect)};
        const travel=clampUnit((elapsed-dealTiming.present)/(dealEnd-dealTiming.present-90));
        moveCamera(camera,fromHand,endShot,aspect,smoothUnit(travel),.21);
      }
      if(elapsed<dealEnd)invalidate();
      return;
    }
    activeClock.current=null;
    if(briefing){
      if(!briefStart.current)briefStart.current={from:readShot(camera),time:now};
      const t=reduced||spin?.duration===0 ? 1:clampUnit((now-briefStart.current.time)/780);
      moveCamera(camera,briefStart.current.from,dealerMedium,aspect,smoothUnit(t),.08);
      if(t<1)invalidate();
      return;
    }
    briefStart.current=null;
    const progress=spin&&spin.duration>0?clampUnit((now-spin.startedAt)/spin.duration):0;
    const t=reduced?0:clampUnit((progress-.065)/.515);
    const dolly=t*t*t*(t*(t*6-15)+10);
    camera.position.lerpVectors(widePosition,wheelPosition,dolly);
    camera.position.x+=.20*Math.sin(Math.PI*dolly);
    camera.lookAt(target.lerpVectors(wideTarget,wheelTarget,dolly));
    camera.updateMatrixWorld();
    const wideLens=1.055*Math.max(wideBounds.x/aspect,wideBounds.y);
    const wheelLens=1.10*Math.max(wheelBounds.x/aspect,wheelBounds.y);
    const fov=2*Math.atan(wideLens+dolly*(wheelLens-wideLens))*180/Math.PI;
    if(Math.abs(camera.fov-fov)>.002){camera.fov=fov;camera.updateProjectionMatrix();}
    if(spin&&progress<1&&spin.duration>0)invalidate();
  },-2);
  return null;
}

function Reflections() {
  const hdr = useLoader(HDRLoader, media('salon-light.hdr'));
  const { scene, invalidate } = useThree();
  useLayoutEffect(() => {
    hdr.mapping = EquirectangularReflectionMapping;
    scene.environment = hdr;
    invalidate();
    return () => { scene.environment = null; };
  }, [hdr,scene,invalidate]);
  return null;
}

function CasinoTableSet({ reduced, clock, shuffle, children }: {
  reduced:boolean; clock:DealClock|null; shuffle:boolean; children:ReactNode;
}) {
  const { scene, invalidate, gl } = useThree();
  const sinceReady=useRef<number|null>(null);
  const resuming=useRef<{at:number;correction:number}|null>(null);
  const release=useRef<{at:number;seconds:number}|null>(null);
  useFrame(()=>{
    const now=performance.now();
    if(reduced) scene.userData.pitchHandShuffle=openFan;
    else if(shuffle){
      if(sinceReady.current===null) sinceReady.current=now;
      if(release.current){
        const held=release.current;
        const progress=clampUnit((now-held.at)/550);
        const phase=settlingTime(held.seconds,progress);
        const correction=settleHandShuffle(held.seconds,progress).square-sampleHandShuffle(phase).square;
        resuming.current={at:now,correction};
        sinceReady.current=now-phase*1000;
        release.current=null;
      }
      const pose=sampleHandShuffle((now-sinceReady.current)/1000);
      if(resuming.current){
        const blend=smoothUnit(clampUnit((now-resuming.current.at)/260));
        pose.square=clampUnit(pose.square+resuming.current.correction*(1-blend));
        if(blend===1) resuming.current=null;
      }
      scene.userData.pitchHandShuffle=pose;
    } else {
      release.current??={at:now,seconds:sinceReady.current===null?0:(now-sinceReady.current)/1000};
      scene.userData.pitchHandShuffle=settleHandShuffle(release.current.seconds,clampUnit((now-release.current.at)/550));
    }
    if(scene.userData.pitchHandShuffle.square>0) invalidate();
  },-3);
  useEffect(() => {
    scene.userData.filmStart = reduced ? undefined : performance.now();
    if (reduced) return;
    let timer: number | undefined;
    let onScreen = true;
    function resume() {
      window.clearInterval(timer);
      if (onScreen && !document.hidden) timer = window.setInterval(invalidate, 1000 / 21);
    }
    const view = new IntersectionObserver(([entry]) => { onScreen = entry.isIntersecting; resume(); });
    view.observe(gl.domElement);
    document.addEventListener('visibilitychange', resume);
    resume();
    return () => { window.clearInterval(timer); view.disconnect(); document.removeEventListener('visibilitychange',resume); };
  }, [gl,invalidate,reduced,scene]);
  return <>
    <hemisphereLight args={['#fff1d8','#6474aa',1.1]}/>
    <directionalLight position={[-3,4.4,2.6]} color="#ffdcaa" intensity={2.45} castShadow
      shadow-mapSize={[1024,1024]} shadow-camera-left={-3} shadow-camera-right={3}
      shadow-camera-top={3} shadow-camera-bottom={-3} shadow-normalBias={.018} shadow-bias={-.0003}/>
    <directionalLight position={[3,2.5,-1.7]} color="#b9d9ff" intensity={2.15}/>
    <Reflections/><FeltTable/>
    <group name="Table dealer" position={tableDealerPosition} scale={tableDealerScale}>
      <Dealer table={{dealStartedAt:clock?.start ?? null,reduced,shuffle}}/>
    </group>
    {children}
  </>;
}

export function RouletteTableScene({spin,selected,onSelect,onReady,ready,reduced,cards,briefing=false}: {
  spin:PlaySpin|null; selected:number|null; onSelect:(number:number)=>void;
  onReady:()=>void; ready:boolean; reduced:boolean; cards?:PitchTableProps; briefing?:boolean;
}) {
  const invalidate=useThree(state=>state.invalidate);
  const compact=useThree(state=>compactDeck(state.size.width,state.size.height));
  const hasShownWheel=useRef(false);
  const deckKey=cards?.ids.join('|');
  // Freeze timestamps per deal; opening a detail, picking a stake, or rotating
  // the phone must leave every physical card in its existing position.
  const clock=useMemo<DealClock|null>(()=>{
    if(!cards)return null;
    const instant=reduced || (!cards.animateDeal && (!hasShownWheel.current || cards.revealed.length>0 || cards.decisions.length>0));
    return {instant,start:performance.now()-(instant?dealEnd+1:0)};
  // The deck key is the transition. Later reveal/decision changes are state on the same deal.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  },[deckKey]);
  useFrame(()=>{if(!clock)hasShownWheel.current=true;});
  useEffect(()=>{
    if(spin||briefing)loadMatPrint(compact).catch(()=>{ /* The mat has a blue felt underlay. */ });
  },[spin,briefing,compact]);
  useEffect(()=>{invalidate();},[spin,selected,clock,briefing,invalidate]);
  return <CasinoTableSet reduced={reduced} clock={clock} shuffle={ready&&!briefing&&!clock}>
    <TableCamera spin={spin} reduced={reduced} briefing={briefing} clock={clock}/>
    <group position={[wheel.x,.009,wheel.z]} scale={wheel.scale}><CinematicWheel play={{spin,onReady}}/></group>
    <NumberCloth selected={selected} onSelect={onSelect} locked={!ready||!!spin||!!cards||briefing} reduced={reduced} clock={clock}/>
    {clock && <DealingMat clock={clock} reduced={reduced} compact={compact}/>}
    <ChipTray/>
    <PitchCardLayer cards={cards} clock={clock} reduced={reduced}/>
  </CasinoTableSet>;
}
