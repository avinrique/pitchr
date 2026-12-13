import { useEffect, useMemo, useRef, type MutableRefObject } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import type { Look, SegmentKind, StartupGame } from '../types.ts';
import type { LiveSpeech, PlayerStatus } from '../usePitchPlayer.ts';
import { Character, type CharacterControl } from './Character.tsx';
import { drawLogo, drawSlide, makeSlideTexture } from './slideTexture.ts';
import { reactionsFor } from './reactions.ts';

export const investorLooks: Look[] = [
  { skin: '#8d5a3b', hair: '#d9d4cc', hairStyle: 'short', outfit: '#1c2033', outfitAccent: '#c9a74a', trousers: '#1c2033', accessory: 'glasses', height: 1 },
  { skin: '#e0b48f', hair: '#6b2f1f', hairStyle: 'bun', outfit: '#9b2f45', outfitAccent: '#f3e3c3', trousers: '#2a2230', accessory: 'earrings', height: 0.97 },
  { skin: '#b07850', hair: '#121010', hairStyle: 'buzz', outfit: '#2f4f3f', outfitAccent: '#e9e3d1', trousers: '#262a26', accessory: 'roundGlasses', height: 1.02 },
  { skin: '#6e4630', hair: '#151010', hairStyle: 'long', outfit: '#2d3d8f', outfitAccent: '#ffd166', trousers: '#232946', accessory: 'none', height: 0.98 },
];

const founderSpot = new THREE.Vector3(1.05, 0, -0.7);
const doorSpot = new THREE.Vector3(-5.0, 0, -2.2);
const seats: [number, number, number][] = [[-3.6, 0, 0.9], [-2.7, 0, 2.2], [3.1, 0, 2.2], [4.0, 0, 0.9]];

export interface SceneProps {
  startup: StartupGame;
  seg: number;
  status: PlayerStatus;
  live: MutableRefObject<LiveSpeech>;
  motion: number;
  /** 'enter' while the founder walks in, 'pitch' during the pitch, 'after' once the player has decided. */
  stage: 'enter' | 'pitch' | 'after';
  mood?: 'happy' | 'earnest';
  onArrived: () => void;
}

function useControl(init: Partial<CharacterControl>) {
  return useRef<CharacterControl>({
    target: new THREE.Vector3(), facing: 0, gesture: 'idle', expression: 'neutral',
    reaction: null, reactionAt: -10, motion: 1, ...init,
  });
}

function Room({ startup }: { startup: StartupGame }) {
  const logo = useMemo(() => { const { canvas, texture } = makeSlideTexture(); drawLogo(canvas); texture.needsUpdate = true; return texture; }, []);
  return <group>
    {/* floor */}
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]}>
      <circleGeometry args={[9, 48]} />
      <meshStandardMaterial color="#141a2e" roughness={0.35} metalness={0.25} />
    </mesh>
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[founderSpot.x, 0.004, founderSpot.z]}>
      <ringGeometry args={[0.7, 0.78, 48]} />
      <meshBasicMaterial color={startup.color} transparent opacity={0.55} />
    </mesh>
    {/* back wall */}
    <mesh position={[0, 3, -3.1]}><planeGeometry args={[18, 6]} /><meshStandardMaterial color="#0b1124" roughness={0.9} /></mesh>
    {[-7, -4.5, 4.5, 7].map(x => <mesh key={x} position={[x, 3, -3.05]}><boxGeometry args={[0.12, 6, 0.05]} /><meshStandardMaterial color="#2a3a6a" emissive="#1e3a8a" emissiveIntensity={0.6} /></mesh>)}
    {/* side walls */}
    <mesh position={[-8, 3, 2]} rotation={[0, Math.PI / 2, 0]}><planeGeometry args={[12, 6]} /><meshStandardMaterial color="#0e152b" /></mesh>
    <mesh position={[8, 3, 2]} rotation={[0, -Math.PI / 2, 0]}><planeGeometry args={[12, 6]} /><meshStandardMaterial color="#0e152b" /></mesh>
    {/* logo */}
    <mesh position={[-0.9, 4.15, -3.0]}><planeGeometry args={[3.2, 0.8]} /><meshBasicMaterial map={logo} transparent toneMapped={false} /></mesh>
    {/* door frame */}
    <mesh position={[-5.6, 1.25, -3.0]}><planeGeometry args={[1.5, 2.6]} /><meshBasicMaterial color="#ffe3a3" toneMapped={false} /></mesh>
    <mesh position={[-5.6, 2.62, -2.98]}><boxGeometry args={[1.7, 0.12, 0.1]} /><meshStandardMaterial color="#3a4a7a" /></mesh>
    {/* investor chairs */}
    {seats.map((p, i) => <Chair key={i} position={p} yaw={Math.atan2(founderSpot.x - p[0], founderSpot.z - p[2])} />)}
    {/* product pedestal */}
    <mesh position={[2.35, 0.45, -1.3]}><cylinderGeometry args={[0.32, 0.38, 0.9, 24]} /><meshStandardMaterial color="#1f2a4d" metalness={0.4} roughness={0.35} /></mesh>
  </group>;
}

function Chair({ position, yaw }: { position: [number, number, number]; yaw: number }) {
  return <group position={position} rotation={[0, yaw, 0]}>
    <mesh position={[0, 0.48, 0.02]}><boxGeometry args={[0.62, 0.1, 0.6]} /><meshStandardMaterial color="#2b1d14" roughness={0.5} /></mesh>
    <mesh position={[0, 0.95, -0.3]}><boxGeometry args={[0.62, 0.9, 0.1]} /><meshStandardMaterial color="#3a2618" roughness={0.5} /></mesh>
    <mesh position={[0, 0.22, 0]}><cylinderGeometry args={[0.05, 0.05, 0.44, 8]} /><meshStandardMaterial color="#888" metalness={0.8} roughness={0.3} /></mesh>
  </group>;
}

function Screen({ startup, seg }: { startup: StartupGame; seg: number }) {
  const { canvas, texture } = useMemo(() => makeSlideTexture(), []);
  useEffect(() => {
    const slide = startup.segments[seg]?.slide;
    if (!slide) return;
    drawSlide(canvas, slide, startup.color, startup.pitchName);
    texture.needsUpdate = true;
    // Redraw once web fonts and emoji have loaded.
    document.fonts?.ready.then(() => { drawSlide(canvas, slide, startup.color, startup.pitchName); texture.needsUpdate = true; });
  }, [canvas, texture, startup, seg]);
  return <group position={[-0.9, 2.15, -2.95]}>
    <mesh position={[0, 0, -0.06]}><boxGeometry args={[3.86, 2.23, 0.06]} /><meshStandardMaterial color="#05070f" metalness={0.5} roughness={0.3} /></mesh>
    <mesh><planeGeometry args={[3.7, 2.08]} /><meshBasicMaterial map={texture} toneMapped={false} /></mesh>
  </group>;
}

function ProductToken({ startup, show, motion }: { startup: StartupGame; show: boolean; motion: number }) {
  const ref = useRef<THREE.Group>(null);
  const tex = useMemo(() => {
    const c = document.createElement('canvas'); c.width = c.height = 256;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = startup.color; ctx.beginPath(); ctx.arc(128, 128, 120, 0, Math.PI * 2); ctx.fill();
    ctx.font = '150px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(startup.emoji, 128, 140);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  }, [startup]);
  useFrame((st, d) => {
    const g = ref.current; if (!g) return;
    const s = THREE.MathUtils.damp(g.scale.x, show ? 1 : 0.001, 6, d);
    g.scale.setScalar(s);
    g.rotation.y += d * 0.8 * motion;
    g.position.y = 1.35 + Math.sin(st.clock.elapsedTime * 1.5) * 0.05 * motion;
  });
  return <group ref={ref} position={[2.35, 1.35, -1.3]} scale={0.001}>
    <mesh><circleGeometry args={[0.32, 32]} /><meshBasicMaterial map={tex} transparent side={THREE.DoubleSide} toneMapped={false} /></mesh>
    <pointLight color={startup.color} intensity={3} distance={2.2} />
  </group>;
}

const shots: Record<SegmentKind | 'enter' | 'after', { pos: [number, number, number]; look: [number, number, number] }> = {
  enter: { pos: [-1.2, 2.3, 6.8], look: [-1.6, 1.4, -1.2] },
  greeting: { pos: [0.4, 1.9, 5.2], look: [0.6, 1.5, -0.9] },
  problem: { pos: [0.9, 1.75, 4.0], look: [0.9, 1.55, -0.8] },
  product: { pos: [0.6, 2.0, 4.6], look: [0.4, 1.7, -1.6] },
  model: { pos: [-0.3, 2.1, 4.8], look: [-0.2, 1.8, -1.8] },
  traction: { pos: [-0.6, 2.2, 4.4], look: [-0.6, 2.0, -2.4] },
  competition: { pos: [1.6, 1.8, 4.2], look: [0.8, 1.6, -0.9] },
  ask: { pos: [1.1, 1.7, 3.2], look: [1.05, 1.6, -0.7] },
  close: { pos: [0, 2.3, 6.4], look: [0, 1.5, -0.8] },
  after: { pos: [0.9, 1.8, 3.8], look: [1.0, 1.6, -0.7] },
};

function CameraRig({ shot, motion }: { shot: keyof typeof shots; motion: number }) {
  const { camera, size } = useThree();
  const look = useRef(new THREE.Vector3(...shots.enter.look));
  const first = useRef(true);
  useFrame((st, d) => {
    const aspect = size.width / size.height;
    const s = motion > 0 ? shots[shot] : shots.close;
    let target: THREE.Vector3;
    let lookAt: THREE.Vector3;
    if (aspect < 1.1) {
      // Tall screens: frame the slide and the founder together, then add a little of each shot's move.
      const halfWidth = 2.35;
      const dist = halfWidth / (Math.tan(THREE.MathUtils.degToRad(21)) * aspect);
      const base = shots.close;
      const mix = 0.25;
      target = new THREE.Vector3(0.1 + (s.pos[0] - base.pos[0]) * mix, 2.0 + (s.pos[1] - base.pos[1]) * mix, -0.9 + dist + (s.pos[2] - base.pos[2]) * mix);
      lookAt = new THREE.Vector3(0.1 + (s.look[0] - base.look[0]) * mix, 1.75, -0.9);
    } else {
      target = new THREE.Vector3(...s.pos);
      lookAt = new THREE.Vector3(...s.look);
    }
    if (first.current || motion === 0) {
      camera.position.copy(target); look.current.copy(lookAt); first.current = false;
    } else {
      const k = 1.4;
      camera.position.x = THREE.MathUtils.damp(camera.position.x, target.x + Math.sin(st.clock.elapsedTime * 0.25) * 0.08, k, d);
      camera.position.y = THREE.MathUtils.damp(camera.position.y, target.y, k, d);
      camera.position.z = THREE.MathUtils.damp(camera.position.z, target.z, k, d);
      look.current.lerp(lookAt, 1 - Math.exp(-k * d));
    }
    camera.lookAt(look.current);
  });
  return null;
}

function Panel({ startup, seg, status, motion }: { startup: StartupGame; seg: number; status: PlayerStatus; motion: number }) {
  const controls = [useControl({}), useControl({}), useControl({}), useControl({})];
  const lastSeg = useRef(-1);
  useFrame(st => {
    for (const c of controls) c.current.motion = motion;
    if (status !== 'playing' || seg === lastSeg.current) return;
    lastSeg.current = seg;
    const segment = startup.segments[seg];
    if (!segment) return;
    for (const r of reactionsFor(startup.id, seg, segment.kind, segment.reaction)) {
      const c = controls[r.investor]!.current;
      c.reaction = r.reaction;
      c.reactionAt = st.clock.elapsedTime + r.delay;
    }
  });
  return <>{seats.map((p, i) => (
    <Character key={i} look={investorLooks[i]!} control={controls[i]!} seated position={p}
      rotationY={Math.atan2(founderSpot.x - p[0], founderSpot.z - p[2])} seed={i * 1.7 + 0.3} />
  ))}</>;
}

function Founder({ startup, seg, status, live, motion, stage, mood, onArrived }: SceneProps) {
  const reduced = motion === 0;
  const control = useControl({ target: (reduced ? founderSpot : doorSpot).clone(), facing: -0.12, motion });
  const arrived = useRef(false);
  const start = useMemo<[number, number, number]>(() => (reduced ? [founderSpot.x, 0, founderSpot.z] : [doorSpot.x, 0, doorSpot.z]), [reduced]);
  useEffect(() => { control.current.target.copy(founderSpot); }, [control]);
  useFrame(() => {
    const c = control.current;
    c.motion = motion;
    c.snap = stage !== 'enter';
    const segment = startup.segments[seg];
    if (stage === 'enter') { c.gesture = 'idle'; c.expression = 'happy'; }
    else if (stage === 'after') { c.gesture = mood === 'happy' ? 'namaste' : 'open'; c.expression = mood === 'happy' ? 'excited' : 'earnest'; }
    else if (status === 'done') { c.gesture = 'open'; c.expression = 'earnest'; }
    else if (segment) { c.gesture = status === 'paused' ? 'idle' : segment.gesture; c.expression = segment.expression; }
  });
  return <group>
    <Character look={startup.character} control={control} speech={live} position={start} rotationY={reduced ? -0.12 : 1.2} seed={3.3}
      onArrive={() => { if (!arrived.current) { arrived.current = true; onArrived(); } }} />
  </group>;
}

export function PitchRoomScene(props: SceneProps) {
  const segment = props.startup.segments[props.seg];
  const shot: keyof typeof shots = props.stage === 'enter' ? 'enter' : props.stage === 'after' ? 'after' : props.status === 'done' ? 'close' : segment?.kind ?? 'greeting';
  return (
    <Canvas dpr={[1, 1.75]} camera={{ fov: 42, near: 0.1, far: 80, position: shots.enter.pos }} gl={{ antialias: true, powerPreference: 'high-performance' }}
      onCreated={({ gl }) => { gl.toneMapping = THREE.ACESFilmicToneMapping; gl.toneMappingExposure = 1.05; }}>
      <color attach="background" args={['#070b18']} />
      <fog attach="fog" args={['#070b18', 14, 34]} />
      <hemisphereLight args={['#c9dbff', '#3a2a1c', 1.6]} />
      <ambientLight intensity={0.35} />
      <directionalLight position={[3, 6, 5]} intensity={2.4} color="#fff3df" />
      <directionalLight position={[-2, 3, 6]} intensity={1.1} color="#cfe0ff" />
      <spotLight position={[1.2, 5.5, 2.5]} angle={0.45} penumbra={0.6} intensity={40} distance={12} color="#ffe9c4" target-position={[founderSpot.x, 1, founderSpot.z]} />
      <pointLight position={[-4, 3, 2]} intensity={6} distance={9} color="#3f7dff" />
      <pointLight position={[4, 3, 2]} intensity={5} distance={9} color="#ff8c42" />
      <Room startup={props.startup} />
      <Screen startup={props.startup} seg={props.seg} />
      <ProductToken startup={props.startup} show={props.stage === 'pitch' && segment?.kind === 'product'} motion={props.motion} />
      <Panel startup={props.startup} seg={props.seg} status={props.status} motion={props.motion} />
      <Founder {...props} />
      <CameraRig shot={shot} motion={props.motion} />
    </Canvas>
  );
}
